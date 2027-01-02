package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;
import vn.venha.desk.Desk;

/** Bàn giao kiện có niêm phong. Người nhận phải khác người gửi. */
@RestController
@RequestMapping("/api/kien")
public class ShipmentApi {
  private final JdbcClient db;
  private final StationService stations;
  private final Desk desk;

  public ShipmentApi(JdbcClient db, StationService stations, Desk desk) {
    this.db = db;
    this.stations = stations;
    this.desk = desk;
  }

  public record NewShipment(
      @NotNull UUID referralId,
      @NotBlank String station,
      @NotBlank @Size(max = 60) String sealCode,
      @NotNull @Min(1) @Max(200) Integer itemCount,
      @Pattern(regexp = "REMAINS|RELATIVE") String content,
      Instant collectedAt) {
    boolean relative() {
      return "RELATIVE".equals(content);
    }
  }

  /** Thông tư 205/2026/TT-BQP, Điều 15: từ lúc thu đến lúc bảo quản dài hạn không quá 72 giờ. */
  static final Duration RELATIVE_LIMIT = Duration.ofHours(72);

  static boolean expired(Instant collected, Instant now) {
    return collected != null && now.isAfter(collected.plus(RELATIVE_LIMIT));
  }

  private static Instant collected(Map<String, Object> row) {
    return row.get("collected_at") instanceof Timestamp t ? t.toInstant() : null;
  }

  private static void withLimit(Map<String, Object> row) {
    Instant at = collected(row);
    if (at != null) row.put("store_before", at.plus(RELATIVE_LIMIT));
  }

  public record Step(
      @NotNull @Pattern(regexp = "DEPART|RECEIVE|RELEASE|CANCEL") String action,
      @NotNull Integer version,
      @NotBlank @Size(max = 1000) String note,
      @Size(max = 60) String sealCode,
      Integer itemCount) {}

  @GetMapping
  List<Map<String, Object>> list(@RequestParam(required = false) UUID referral, Authentication a) {
    require(role(a, "OFFICER"));
    var rows =
        db.sql(
                """
            select h.id,h.code,h.station,h.state,h.version,h.sender,h.receiver,h.item_count,h.created_at,h.departed_at,
              h.received_at,h.content,h.collected_at,r.case_id,c.code as case_code,r.destination
            from shipment h join dna_referral r on r.id=h.referral_id join case_file c on c.id=r.case_id
            where cast(? as uuid) is null or h.referral_id=? order by h.created_at desc limit 100
            """)
            .params(Arrays.asList(referral, referral))
            .query()
            .listOfRows();
    for (var row : rows) {
      concealed(row, a);
      withLimit(row);
    }
    return rows;
  }

  /** Người nhận tự đọc niêm phong trên kiện, màn hình không gợi ý đáp án. */
  private static void concealed(Map<String, Object> row, Authentication a) {
    if (!"IN_TRANSIT".equals(row.get("state")) || a.getName().equals(row.get("sender"))) return;
    row.remove("seal_code");
    row.remove("item_count");
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, UUID> create(@Valid @RequestBody NewShipment input, Authentication a) {
    require(role(a, "OFFICER"));
    String state =
        db.sql("select state from dna_referral where id=? for update")
            .param(input.referralId())
            .query(String.class)
            .optional()
            .orElseThrow(CaseRules::missing);
    if (!Set.of("DRAFT", "SENT").contains(state))
      conflict("Chỉ lập kiện trước khi đơn vị nhận xác nhận hồ sơ.");
    if (!db.sql(
            "select exists(select 1 from preservation_station where code=? and kind='TRANSPORT')")
        .param(input.station())
        .query(Boolean.class)
        .single())
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần chọn hộp vận chuyển.");
    if (input.relative() == (input.collectedAt() == null))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Mẫu thân nhân cần thời điểm thu mẫu, mẫu hài cốt thì không.");
    if (input.relative() && input.collectedAt().isAfter(Instant.now()))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Thời điểm thu mẫu không thể ở tương lai.");
    UUID id = UUID.randomUUID();
    String code = "K-" + id.toString().substring(0, 8).toUpperCase(Locale.ROOT);
    if (db.sql(
                "insert into shipment(id,code,referral_id,station,seal_code,item_count,state,sender,content,collected_at) values(?,?,?,?,?,?,'PREPARED',?,?,?) on conflict do nothing")
            .params(
                Arrays.asList(
                    id,
                    code,
                    input.referralId(),
                    input.station(),
                    input.sealCode().strip(),
                    input.itemCount(),
                    a.getName(),
                    input.relative() ? "RELATIVE" : "REMAINS",
                    input.relative() ? Timestamp.from(input.collectedAt()) : null))
            .update()
        == 0) conflict("Hộp hoặc lượt chuyển này đang có kiện chưa kết thúc.");
    event(id, "CREATE", "Lập kiện " + code, a);
    return Map.of("id", id);
  }

  private Map<String, Object> find(UUID id, boolean lock) {
    return db
        .sql("select * from shipment where id=?" + (lock ? " for update" : ""))
        .param(id)
        .query()
        .listOfRows()
        .stream()
        .findFirst()
        .orElseThrow(CaseRules::missing);
  }

  @GetMapping("/{id}")
  Map<String, Object> detail(@PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    var row = new LinkedHashMap<>(find(id, false));
    concealed(row, a);
    withLimit(row);
    row.put(
        "events",
        db.sql(
                "select action,note,actor,occurred_at from shipment_event where shipment_id=? order by id")
            .param(id)
            .query()
            .listOfRows());
    row.put("journey", journey(row));
    return row;
  }

  /** Tóm tắt điều kiện đo được trong đúng khoảng từ lúc rời đi đến lúc nhận. */
  private Map<String, Object> journey(Map<String, Object> row) {
    if (row.get("departed_at") == null) return Map.of("samples", 0, "alerts", List.of());
    var summary =
        new LinkedHashMap<>(
            db.sql(
                    """
                    select count(*) as samples,min(temperature) as t_min,max(temperature) as t_max,
                      min(humidity) as h_min,max(humidity) as h_max from preservation_reading
                    where station=? and measured_at>=? and measured_at<=coalesce(?,now())
                    """)
                .params(
                    Arrays.asList(
                        row.get("station"), row.get("departed_at"), row.get("received_at")))
                .query()
                .singleRow());
    summary.put(
        "alerts",
        db.sql(
                """
                select kind,opened_at,closed_at from preservation_alert where station=?
                  and opened_at<=coalesce(?,now()) and coalesce(closed_at,'infinity')>=? order by opened_at
                """)
            .params(
                Arrays.asList(row.get("station"), row.get("received_at"), row.get("departed_at")))
            .query()
            .listOfRows());
    return summary;
  }

  @PostMapping("/{id}/buoc")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void step(@PathVariable UUID id, @Valid @RequestBody Step input, Authentication a) {
    require(role(a, "OFFICER"));
    var row = find(id, true);
    String state = (String) row.get("state"), station = (String) row.get("station");
    boolean sender = a.getName().equals(row.get("sender"));
    if (!input.version().equals(row.get("version"))) conflict("Kiện đã thay đổi. Hãy tải lại.");
    String link = "/bao-quan?kien=" + id, code = (String) row.get("code"), note = input.note();
    switch (input.action()) {
      case "DEPART" -> {
        require(sender);
        if (!state.equals("PREPARED")) conflict("Kiện không ở bước chuẩn bị.");
        var latest = stations.recent(station, 1);
        if (latest.isEmpty() || StationRules.offline(latest, Instant.now()))
          conflict("Hộp chưa gửi số đo trong 15 phút qua.");
        if (openAlerts(station)) conflict("Hộp đang có cảnh báo. Xử lý trước khi rời kho.");
        db.sql(
                "update shipment set state='IN_TRANSIT',departed_at=now(),version=version+1 where id=?")
            .param(id)
            .update();
        desk.notifyOfficers(a.getName(), "Kiện " + code + " đang được chuyển đến", link);
      }
      case "RECEIVE" -> {
        if (!state.equals("IN_TRANSIT")) conflict("Kiện chưa rời nơi gửi.");
        if (sender) conflict("Người nhận phải khác người gửi.");
        if (input.sealCode() == null || input.itemCount() == null)
          throw new ResponseStatusException(
              HttpStatus.BAD_REQUEST, "Nhập mã niêm phong và số lượng đọc trên kiện.");
        row.put("received_at", null);
        var faults = new ArrayList<String>();
        if (!input.sealCode().strip().equals(row.get("seal_code"))) faults.add("niêm phong khác");
        if (!input.itemCount().equals(row.get("item_count"))) faults.add("sai số lượng");
        var journey = journey(row);
        if (!((List<?>) journey.get("alerts")).isEmpty())
          faults.add("có cảnh báo điều kiện trên đường");
        if (((Number) journey.get("samples")).longValue() == 0)
          faults.add("không có số đo trên đường");
        if (expired(collected(row), Instant.now())) faults.add("quá 72 giờ từ lúc thu mẫu");
        boolean fine = faults.isEmpty();
        db.sql(
                "update shipment set state=?,receiver=?,received_at=now(),version=version+1 where id=?")
            .params(fine ? "RECEIVED" : "QUARANTINED", a.getName(), id)
            .update();
        if (!fine) note = "Cách ly để kiểm tra: " + String.join(", ", faults) + ". " + note;
        desk.notify(
            (String) row.get("sender"),
            "Kiện " + code + (fine ? " đã được nhận" : " cần lập biên bản sai lệch"),
            link);
      }
      case "RELEASE" -> {
        if (!state.equals("QUARANTINED")) conflict("Kiện không trong diện cách ly.");
        if (a.getName().equals(row.get("receiver")))
          conflict("Người đã nhận kiện không tự kết thúc cách ly.");
        db.sql("update shipment set state='RECEIVED',version=version+1 where id=?")
            .param(id)
            .update();
        desk.notify((String) row.get("receiver"), "Kiện " + code + " đã xử lý sai lệch", link);
      }
      default -> {
        require(sender);
        if (!state.equals("PREPARED")) conflict("Chỉ hủy kiện chưa rời đi.");
        db.sql("update shipment set state='CANCELLED',version=version+1 where id=?")
            .param(id)
            .update();
      }
    }
    event(id, input.action(), note, a);
  }

  /** Nhắc khi mẫu thân nhân còn dưới 12 giờ và khi đã quá 72 giờ mà chưa được nhận. */
  @Scheduled(initialDelay = 25000, fixedDelay = 300000)
  @Transactional
  public void remind() {
    Instant now = Instant.now();
    for (var row :
        db.sql(
                "select id,code,sender,collected_at from shipment where content='RELATIVE' and state in ('PREPARED','IN_TRANSIT')")
            .query()
            .listOfRows()) {
      Instant at = collected(row);
      boolean late = expired(at, now);
      if (!late && !expired(at, now.plus(Duration.ofHours(12)))) continue;
      if (!desk.once("kien:" + row.get("id") + (late ? ":late" : ":soon"))) continue;
      desk.notifyOfficers(
          null,
          "Kiện "
              + row.get("code")
              + (late
                  ? " đã quá 72 giờ từ lúc thu mẫu"
                  : " còn dưới 12 giờ để đưa vào nơi bảo quản"),
          "/bao-quan?kien=" + row.get("id"));
    }
  }

  private boolean openAlerts(String station) {
    return db.sql(
            "select exists(select 1 from preservation_alert where station=? and closed_at is null)")
        .param(station)
        .query(Boolean.class)
        .single();
  }

  private void event(UUID id, String action, String note, Authentication a) {
    db.sql("insert into shipment_event(shipment_id,action,note,actor) values(?,?,?,?)")
        .params(id, action, note, a.getName())
        .update();
  }
}
