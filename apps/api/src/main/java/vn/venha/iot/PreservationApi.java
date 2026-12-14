package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.iot.StationRules.Point;

@RestController
@RequestMapping("/api/iot")
public class PreservationApi {
  private final JdbcClient db;
  private final StationKeys keys;

  public PreservationApi(JdbcClient db, StationKeys keys) {
    this.db = db;
    this.keys = keys;
  }

  public record Reading(
      @NotNull UUID sampleId,
      @NotNull Instant measuredAt,
      @NotNull @DecimalMin("0") @DecimalMax("100") Double humidity,
      @NotNull @DecimalMin("-40") @DecimalMax("125") Double temperature) {}

  public record Snapshot(
      boolean enabled,
      boolean simulated,
      int threshold,
      List<Point> readings,
      List<Map<String, Object>> alerts) {}

  private void lock(String station) {
    if (db.sql("select code from preservation_station where code=? for update")
        .param(station)
        .query(String.class)
        .optional()
        .isEmpty()) throw missing();
  }

  private List<Point> recent(String station, int limit) {
    return db.sql(
            "select measured_at, humidity, temperature from preservation_reading where station=? order by measured_at desc limit ?")
        .params(station, limit)
        .query(
            (rs, n) -> new Point(rs.getTimestamp(1).toInstant(), rs.getDouble(2), rs.getDouble(3)))
        .list();
  }

  @PostMapping("/readings")
  @Transactional
  public ResponseEntity<Void> receive(
      @RequestHeader("X-Station-Id") String station,
      @RequestHeader("X-Station-Key") String key,
      @Valid @RequestBody Reading r) {
    require(keys.accepts(station, key));
    lock(station);
    return recordReading(station, r);
  }

  public enum Scenario {
    NORMAL,
    HUMID
  }

  public record Simulation(@NotNull Scenario scenario) {}

  // This action can only write to the lab, even if a client adds a station field.
  @PostMapping("/simulate")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void simulate(@Valid @RequestBody Simulation input, Authentication a) {
    require(role(a, "OFFICER") && keys.enabled("lab-01"));
    lock("lab-01");
    var now = Instant.now();
    double[] values =
        input.scenario() == Scenario.HUMID ? new double[] {68, 71, 75} : new double[] {52};
    for (int i = 0; i < values.length; i++) {
      // Accelerated demonstration. Keep the actual server clock, never advance it into the future.
      var at = now.minusMillis(values.length - 1L - i);
      recordReading(
          "lab-01",
          new Reading(
              UUID.randomUUID(), at, values[i], input.scenario() == Scenario.HUMID ? 26.0 : 23.0));
    }
  }

  private ResponseEntity<Void> recordReading(String station, Reading r) {
    Instant now = Instant.now(), time = r.measuredAt().truncatedTo(ChronoUnit.MILLIS);
    Point point = new Point(time, r.humidity(), r.temperature());
    var duplicate =
        db.sql(
                "select measured_at,humidity,temperature from preservation_reading where station=? and sample_id=?")
            .params(station, r.sampleId())
            .query(
                (rs, n) ->
                    new Point(rs.getTimestamp(1).toInstant(), rs.getDouble(2), rs.getDouble(3)))
            .optional();
    if (duplicate.isPresent()) {
      if (!point.equals(duplicate.get())) conflict("Mã đo đã được dùng.");
      return ResponseEntity.noContent().build();
    }
    if (time.isAfter(now.plusSeconds(30))
        || time.isBefore(now.minusSeconds(900))
        || !Double.isFinite(r.humidity())
        || !Double.isFinite(r.temperature()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    var previous = recent(station, 3);
    if (!previous.isEmpty() && !time.isAfter(previous.getFirst().measuredAt()))
      conflict("Cần số đo mới hơn.");
    db.sql(
            "insert into preservation_reading(station,sample_id,measured_at,humidity,temperature) values(?,?,?,?,?)")
        .params(station, r.sampleId(), Timestamp.from(time), r.humidity(), r.temperature())
        .update();
    updateAlert(station, now);
    return ResponseEntity.status(HttpStatus.CREATED).build();
  }

  // Station row is locked for both the timer and ingest. Preserve acknowledgements across samples.
  private void updateAlert(String station, Instant now) {
    String kind = StationRules.evaluate(recent(station, 3), now);
    var active =
        db.sql("select kind from preservation_alert where station=? and closed_at is null")
            .param(station)
            .query(String.class)
            .optional();
    if (Objects.equals(active.orElse(null), kind)) return;
    if (active.isPresent())
      db.sql("update preservation_alert set closed_at=? where station=? and closed_at is null")
          .params(Timestamp.from(now), station)
          .update();
    if (kind != null)
      db.sql("insert into preservation_alert(id,station,kind,opened_at) values(?,?,?,?)")
          .params(UUID.randomUUID(), station, kind, Timestamp.from(now))
          .update();
  }

  @Scheduled(fixedDelay = 30000)
  @Transactional
  public void checkOffline() {
    for (String station :
        db.sql("select code from preservation_station order by code for update")
            .query(String.class)
            .list()) {
      if (keys.enabled(station)) updateAlert(station, Instant.now());
    }
  }

  @GetMapping("/stations/{station}")
  @Transactional(
      readOnly = true,
      isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public Snapshot snapshot(@PathVariable String station, Authentication a) {
    require(role(a, "OFFICER"));
    var simulated =
        db.sql("select simulated from preservation_station where code=?")
            .param(station)
            .query(Boolean.class)
            .optional()
            .orElseThrow(vn.venha.cases.CaseRules::missing);
    return new Snapshot(
        keys.enabled(station),
        simulated,
        StationRules.THRESHOLD,
        recent(station, 24).reversed(),
        db.sql(
                "select id,kind,opened_at,closed_at,acknowledged_by,acknowledged_at from preservation_alert where station=? order by opened_at desc limit 12")
            .param(station)
            .query()
            .listOfRows());
  }

  @PostMapping("/stations/{station}/alerts/{id}/ack")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void acknowledge(@PathVariable String station, @PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    lock(station);
    if (db.sql(
                "update preservation_alert set acknowledged_at=clock_timestamp(),acknowledged_by=? where station=? and id=? and closed_at is null and acknowledged_at is null")
            .params(a.getName(), station, id)
            .update()
        != 1) conflict("Cảnh báo đã thay đổi.");
  }
}
