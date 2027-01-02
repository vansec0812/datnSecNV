package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.constraints.*;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.desk.Desk;
import vn.venha.iot.StationRules.*;

/** Một đường ghi duy nhất cho HTTP, MQTT và nút mô phỏng. */
@Service
public class StationService {
  /** Thiết bị mất mạng được gửi bù tối đa một ngày, đúng thứ tự thời gian. */
  static final int BACKLOG_SECONDS = 86_400;

  static final Map<String, String> NAMES =
      Map.of(
          "OFFLINE", "mất tín hiệu",
          "HUMID", "độ ẩm cao",
          "TEMPERATURE", "nhiệt độ ngoài ngưỡng",
          "LID_OPEN", "nắp hộp đang mở",
          "WATER", "phát hiện nước",
          "BATTERY", "pin yếu",
          "DOOR", "cửa kho mở khi chưa đăng ký vào");

  private final JdbcClient db;
  private final StationKeys keys;
  private final Desk desk;

  public StationService(JdbcClient db, StationKeys keys, Desk desk) {
    this.db = db;
    this.keys = keys;
    this.desk = desk;
  }

  public record Reading(
      @NotNull UUID sampleId,
      @NotNull Instant measuredAt,
      @NotNull @DecimalMin("0") @DecimalMax("100") Double humidity,
      @NotNull @DecimalMin("-90") @DecimalMax("125") Double temperature,
      @Min(0) @Max(100) Integer battery,
      Boolean lidOpen,
      Boolean water) {}

  /** Khóa dòng trạm. Sau khi ra, người vào kho có hai phút để đóng cửa. */
  private Limits lock(String station, Instant at) {
    return db.sql(
            """
            select humidity_max,temperature_min,temperature_max,kind,
              exists(select 1 from store_visit v where v.station=code and v.started_at<=?
                and coalesce(v.ended_at,'infinity')>=?) as visited
            from preservation_station where code=? for update
            """)
        .params(Timestamp.from(at), Timestamp.from(at.minusSeconds(120)), station)
        .query(
            (rs, n) ->
                new Limits(
                    rs.getDouble(1),
                    rs.getDouble(2),
                    rs.getDouble(3),
                    "TRANSPORT".equals(rs.getString(4)),
                    rs.getBoolean(5)))
        .optional()
        .orElseThrow(vn.venha.cases.CaseRules::missing);
  }

  private static Point point(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
    return new Point(
        rs.getTimestamp("measured_at").toInstant(),
        rs.getDouble("humidity"),
        rs.getDouble("temperature"),
        (Integer) rs.getObject("battery"),
        (Boolean) rs.getObject("lid_open"),
        (Boolean) rs.getObject("water"));
  }

  List<Point> recent(String station, int limit) {
    return db.sql(
            "select * from preservation_reading where station=? order by measured_at desc limit ?")
        .params(station, limit)
        .query(StationService::point)
        .list();
  }

  /** Trả true khi có số đo mới, false khi thiết bị gửi lại đúng mẫu đã nhận. */
  @Transactional
  public boolean record(String station, Reading r) {
    Instant now = Instant.now(), time = r.measuredAt().truncatedTo(ChronoUnit.MILLIS);
    Limits limits = lock(station, time.isAfter(now) ? now : time);
    var point = new Point(time, r.humidity(), r.temperature(), r.battery(), r.lidOpen(), r.water());
    var duplicate =
        db.sql("select * from preservation_reading where station=? and sample_id=?")
            .params(station, r.sampleId())
            .query(StationService::point)
            .optional();
    if (duplicate.isPresent()) {
      if (!point.equals(duplicate.get())) conflict("Mã đo đã được dùng.");
      return false;
    }
    if (time.isAfter(now.plusSeconds(30))
        || time.isBefore(now.minusSeconds(BACKLOG_SECONDS))
        || !Double.isFinite(r.humidity())
        || !Double.isFinite(r.temperature()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thời điểm đo không hợp lệ.");
    var previous = recent(station, 1);
    if (!previous.isEmpty() && !time.isAfter(previous.getFirst().measuredAt()))
      conflict("Cần số đo mới hơn.");
    db.sql(
            "insert into preservation_reading(station,sample_id,measured_at,humidity,temperature,battery,lid_open,water) values(?,?,?,?,?,?,?,?)")
        .params(
            Arrays.asList(
                station,
                r.sampleId(),
                Timestamp.from(time),
                r.humidity(),
                r.temperature(),
                r.battery(),
                r.lidOpen(),
                r.water()))
        .update();
    updateAlerts(station, limits, time.isAfter(now) ? now : time, now);
    return true;
  }

  /**
   * Dòng trạm đã khóa. Số đo gửi bù được xét tại đúng lúc đo, để việc mở nắp trong khi mất mạng vẫn
   * thành cảnh báo. Khi trạm im lặng, giữ các cảnh báo cũ vì chưa biết tình trạng tại chỗ.
   */
  private void updateAlerts(String station, Limits limits, Instant at, Instant now) {
    var recent = recent(station, 3);
    Set<String> kinds = new TreeSet<>(StationRules.evaluate(recent, limits, at));
    boolean known = !kinds.remove("OFFLINE");
    if (StationRules.offline(recent, now)) kinds.add("OFFLINE");
    Set<String> active =
        new HashSet<>(
            db.sql("select kind from preservation_alert where station=? and closed_at is null")
                .param(station)
                .query(String.class)
                .list());
    for (String kind : active)
      if (!kinds.contains(kind) && (known || kind.equals("OFFLINE")))
        db.sql(
                "update preservation_alert set closed_at=greatest(opened_at,?) where station=? and kind=? and closed_at is null")
            .params(Timestamp.from(kind.equals("OFFLINE") ? now : at), station, kind)
            .update();
    for (String kind : kinds) {
      if (active.contains(kind)) continue;
      Instant opened = kind.equals("OFFLINE") ? now : at;
      db.sql("insert into preservation_alert(id,station,kind,opened_at) values(?,?,?,?)")
          .params(UUID.randomUUID(), station, kind, Timestamp.from(opened))
          .update();
      desk.notifyOfficers(
          null, "Cảnh báo trạm " + station + ": " + NAMES.get(kind), "/bao-quan?tram=" + station);
      reportLate(station, kind, opened);
    }
  }

  /**
   * Kiện đã nhận nhưng số đo trên đường đến muộn. Cán bộ phải xem lại, hệ thống không tự đổi kết
   * quả.
   */
  private void reportLate(String station, String kind, Instant at) {
    for (var row :
        db.sql("select id,code from shipment where station=? and departed_at<=? and received_at>=?")
            .params(station, Timestamp.from(at), Timestamp.from(at))
            .query()
            .listOfRows())
      desk.notifyOfficers(
          null,
          "Kiện " + row.get("code") + " có cảnh báo gửi bù sau khi nhận: " + NAMES.get(kind),
          "/bao-quan?kien=" + row.get("id"));
  }

  @Transactional
  public void linkState(String station, boolean online) {
    db.sql(
            "update preservation_station set link_state=?,link_changed_at=now() where code=? and link_state is distinct from ?")
        .params(online ? "ONLINE" : "OFFLINE", station, online ? "ONLINE" : "OFFLINE")
        .update();
  }

  @Scheduled(fixedDelay = 30000)
  @Transactional
  public void checkOffline() {
    for (String station :
        db.sql("select code from preservation_station order by code for update")
            .query(String.class)
            .list()) {
      Instant now = Instant.now();
      if (keys.enabled(station)) updateAlerts(station, lock(station, now), now, now);
    }
  }
}
