package vn.venha.iot;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import vn.venha.iot.StationRules.Point;

class StationRulesTest {
  private final Instant now = Instant.parse("2026-12-14T01:00:00Z");

  private final StationRules.Limits box = new StationRules.Limits(65, 2, 25, true, false);

  private Set<String> check(List<Point> points) {
    return StationRules.evaluate(points, box, now);
  }

  @Test
  void severalAlertsCanBeOpenTogether() {
    var hot = new java.util.ArrayList<Point>();
    hot.add(new Point(now, 72, 28, 12, true, true));
    hot.add(new Point(now.minusSeconds(300), 71, 27, 13, false, false));
    hot.add(new Point(now.minusSeconds(600), 70, 26, 14, false, false));
    assertEquals(Set.of("HUMID", "TEMPERATURE", "LID_OPEN", "WATER", "BATTERY"), check(hot));
    var store = new StationRules.Limits(65, 10, 30, false, false);
    assertFalse(StationRules.evaluate(hot, store, now).contains("LID_OPEN"));
  }

  @Test
  void storeDoorNeedsARegisteredVisit() {
    var open = List.of(new Point(now, 50, -50, 90, true, false));
    var cold = new StationRules.Limits(95, -80, -20, false, false);
    assertEquals(Set.of("DOOR"), StationRules.evaluate(open, cold, now));
    var visited = new StationRules.Limits(95, -80, -20, false, true);
    assertEquals(Set.of(), StationRules.evaluate(open, visited, now));
  }

  @Test
  void relativeSampleMustBeStoredWithin72Hours() {
    assertFalse(ShipmentApi.expired(now, now.plusSeconds(72 * 3600)));
    assertTrue(ShipmentApi.expired(now, now.plusSeconds(72 * 3600 + 1)));
    assertFalse(ShipmentApi.expired(null, now));
  }

  private Point reading(int minutes, double h) {
    return new Point(now.minusSeconds(minutes * 60L), h, 23.4);
  }

  @Test
  void noAlarmBeforeFirstMeasurement() {
    assertEquals(Set.of(), check(List.of()));
  }

  @Test
  void threeHighReadingsMustBeConsecutive() {
    assertEquals(Set.of(), check(List.of(reading(0, 72), reading(5, 71))));
    assertEquals(Set.of(), check(List.of(reading(0, 72), reading(5, 65), reading(10, 74))));
    assertEquals(Set.of(), check(List.of(reading(0, 72), reading(8, 71), reading(13, 74))));
    assertEquals(Set.of("HUMID"), check(List.of(reading(0, 72), reading(5, 71), reading(10, 74))));
  }

  @Test
  void staleDataOverridesHumidity() {
    assertEquals(Set.of(), check(List.of(reading(14, 45))));
    assertEquals(
        Set.of("OFFLINE"), check(List.of(reading(15, 72), reading(20, 71), reading(25, 74))));
  }

  @Test
  void separateKeysAndFailClosedWithoutConfiguration() {
    String key = "x".repeat(32);
    var keys = new StationKeys(key, "", "", "");
    assertTrue(keys.accepts("lab-01", key));
    assertFalse(keys.accepts("archive-01", key));
    assertFalse(keys.accepts("archive-01", ""));
    assertFalse(new StationKeys(key, key, "", "").accepts("archive-01", key));
    assertFalse(keys.accepts(null, null));
  }
}
