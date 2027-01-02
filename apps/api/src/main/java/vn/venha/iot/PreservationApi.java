package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;
import vn.venha.iot.StationRules.Point;
import vn.venha.iot.StationService.Reading;

@RestController
@RequestMapping("/api/iot")
public class PreservationApi {
  private final JdbcClient db;
  private final StationKeys keys;
  private final StationService stations;

  public PreservationApi(JdbcClient db, StationKeys keys, StationService stations) {
    this.db = db;
    this.keys = keys;
    this.stations = stations;
  }

  public record Snapshot(
      boolean enabled,
      boolean simulated,
      double threshold,
      Map<String, Object> station,
      List<Point> readings,
      List<Map<String, Object>> alerts,
      List<Map<String, Object>> visits) {}

  @PostMapping("/readings")
  public ResponseEntity<Void> receive(
      @RequestHeader("X-Station-Id") String station,
      @RequestHeader("X-Station-Key") String key,
      @Valid @RequestBody Reading r) {
    require(keys.accepts(station, key));
    return ResponseEntity.status(
            stations.record(station, r) ? HttpStatus.CREATED : HttpStatus.NO_CONTENT)
        .build();
  }

  public enum Scenario {
    NORMAL,
    HUMID,
    HOT,
    LID_OPEN,
    WATER
  }

  public record Simulation(@NotNull Scenario scenario, String station) {}

  /** Chỉ ghi được trạm có cờ mô phỏng, kể cả khi trình duyệt gửi mã trạm khác. */
  @PostMapping("/simulate")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void simulate(@Valid @RequestBody Simulation input, Authentication a) {
    require(role(a, "OFFICER"));
    String station = input.station() == null ? "lab-01" : input.station();
    require(keys.enabled(station));
    // Số đo giả lập dựa trên ngưỡng của chính trạm, để dùng được cho cả kho, hộp và tủ lạnh.
    double[] limit =
        db.sql(
                "select humidity_max,temperature_min,temperature_max from preservation_station where code=? and simulated")
            .param(station)
            .query((rs, n) -> new double[] {rs.getDouble(1), rs.getDouble(2), rs.getDouble(3)})
            .optional()
            .orElseThrow(
                () ->
                    new org.springframework.web.server.ResponseStatusException(
                        HttpStatus.FORBIDDEN));
    var kind = input.scenario();
    double middle = (limit[1] + limit[2]) / 2, normal = Math.min(52, limit[0]);
    double[] humidity = {normal, normal, normal}, heat = {middle, middle, middle};
    if (kind == Scenario.HUMID)
      humidity =
          new double[] {
            Math.min(100, limit[0] + 3), Math.min(100, limit[0] + 6), Math.min(100, limit[0] + 10)
          };
    if (kind == Scenario.HOT) heat = new double[] {limit[2] + 3, limit[2] + 4, limit[2] + 5};
    int count = kind == Scenario.HUMID || kind == Scenario.HOT ? 3 : 1;
    var now = Instant.now();
    for (int i = 0; i < count; i++)
      stations.record(
          station,
          new Reading(
              UUID.randomUUID(),
              now.minusMillis(count - 1L - i),
              humidity[i],
              heat[i],
              90,
              kind == Scenario.LID_OPEN,
              kind == Scenario.WATER));
  }

  @GetMapping("/stations")
  public List<Map<String, Object>> list(Authentication a) {
    require(role(a, "OFFICER"));
    var rows =
        db.sql(
                """
                select s.code,s.name,s.kind,s.simulated,s.link_state,
                  (select max(measured_at) from preservation_reading r where r.station=s.code) as last_reading,
                  (select count(*) from preservation_alert p where p.station=s.code and p.closed_at is null) as open_alerts
                from preservation_station s order by s.simulated desc,s.kind,s.code
                """)
            .query()
            .listOfRows();
    for (var row : rows) row.put("enabled", keys.enabled((String) row.get("code")));
    return rows;
  }

  @GetMapping("/stations/{station}")
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Snapshot snapshot(@PathVariable String station, Authentication a) {
    require(role(a, "OFFICER"));
    var info =
        db
            .sql(
                """
                select s.*,(select h.code from shipment h where h.station=s.code and h.state in ('PREPARED','IN_TRANSIT')) as shipment
                from preservation_station s where code=?
                """)
            .param(station)
            .query()
            .listOfRows()
            .stream()
            .findFirst()
            .orElseThrow(vn.venha.cases.CaseRules::missing);
    return new Snapshot(
        keys.enabled(station),
        (Boolean) info.get("simulated"),
        (Double) info.get("humidity_max"),
        info,
        stations.recent(station, 24).reversed(),
        db.sql(
                "select id,kind,opened_at,closed_at,acknowledged_by,acknowledged_at from preservation_alert where station=? order by opened_at desc limit 12")
            .param(station)
            .query()
            .listOfRows(),
        db.sql(
                "select v.id,v.actor,a.display_name as name,v.purpose,v.started_at,v.ended_at,v.actor=? as mine from store_visit v join account a on a.username=v.actor where v.station=? order by v.started_at desc limit 12")
            .params(a.getName(), station)
            .query()
            .listOfRows());
  }

  public record LimitsInput(
      @NotNull @DecimalMin("30") @DecimalMax("95") Double humidityMax,
      @NotNull @DecimalMin("-85") @DecimalMax("60") Double temperatureMin,
      @NotNull @DecimalMin("-85") @DecimalMax("60") Double temperatureMax) {}

  @PutMapping("/stations/{station}/nguong")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void limits(
      @PathVariable String station, @Valid @RequestBody LimitsInput input, Authentication a) {
    require(role(a, "OFFICER"));
    if (input.temperatureMin() >= input.temperatureMax())
      throw new org.springframework.web.server.ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Nhiệt độ thấp nhất phải nhỏ hơn cao nhất.");
    if (db.sql(
                "update preservation_station set humidity_max=?,temperature_min=?,temperature_max=? where code=?")
            .params(input.humidityMax(), input.temperatureMin(), input.temperatureMax(), station)
            .update()
        == 0) throw missing();
    db.sql(
            "insert into access_log(actor,action,object_type,object_id) values(?,'LIMITS','STATION',?)")
        .params(a.getName(), station)
        .update();
  }

  @PostMapping("/stations/{station}/alerts/{id}/ack")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void acknowledge(@PathVariable String station, @PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    if (db.sql(
                "update preservation_alert set acknowledged_at=clock_timestamp(),acknowledged_by=? where station=? and id=? and closed_at is null and acknowledged_at is null")
            .params(a.getName(), station, id)
            .update()
        != 1) conflict("Cảnh báo đã thay đổi.");
  }
}
