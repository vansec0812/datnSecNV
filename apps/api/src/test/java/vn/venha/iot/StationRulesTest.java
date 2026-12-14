package vn.venha.iot;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.venha.iot.StationRules.Point;

class StationRulesTest {
  private final Instant now = Instant.parse("2026-12-14T01:00:00Z");

  private Point reading(int minutes, double h) {
    return new Point(now.minusSeconds(minutes * 60L), h, 23.4);
  }

  @Test
  void noAlarmBeforeFirstMeasurement() {
    assertNull(StationRules.evaluate(List.of(), now));
  }

  @Test
  void threeHighReadingsMustBeConsecutive() {
    assertNull(StationRules.evaluate(List.of(reading(0, 72), reading(5, 71)), now));
    assertNull(
        StationRules.evaluate(List.of(reading(0, 72), reading(5, 65), reading(10, 74)), now));
    assertNull(
        StationRules.evaluate(List.of(reading(0, 72), reading(8, 71), reading(13, 74)), now));
    assertEquals(
        "HUMID",
        StationRules.evaluate(List.of(reading(0, 72), reading(5, 71), reading(10, 74)), now));
  }

  @Test
  void staleDataOverridesHumidity() {
    assertNull(StationRules.evaluate(List.of(reading(14, 45)), now));
    assertEquals(
        "OFFLINE",
        StationRules.evaluate(List.of(reading(15, 72), reading(20, 71), reading(25, 74)), now));
  }

  @Test
  void separateKeysAndFailClosedWithoutConfiguration() {
    String key = "x".repeat(32);
    var keys = new StationKeys(key, "");
    assertTrue(keys.accepts("lab-01", key));
    assertFalse(keys.accepts("archive-01", key));
    assertFalse(keys.accepts("archive-01", ""));
    assertFalse(new StationKeys(key, key).accepts("archive-01", key));
    assertFalse(keys.accepts(null, null));
  }
}
