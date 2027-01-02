package vn.venha.iot;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.function.Predicate;

final class StationRules {
  static final int THRESHOLD = 65;
  static final int LOW_BATTERY = 20;
  static final Duration TIMEOUT = Duration.ofMinutes(15);
  static final Duration MAX_GAP = Duration.ofMinutes(6);

  /** visited: đúng lúc đo có người đã đăng ký vào kho. Chỉ có nghĩa với trạm kho. */
  record Limits(
      double humidityMax,
      double temperatureMin,
      double temperatureMax,
      boolean box,
      boolean visited) {}

  record Point(
      Instant measuredAt,
      double humidity,
      double temperature,
      Integer battery,
      Boolean lidOpen,
      Boolean water) {
    Point(Instant measuredAt, double humidity, double temperature) {
      this(measuredAt, humidity, temperature, null, null, null);
    }
  }

  static boolean offline(List<Point> recent, Instant now) {
    return !recent.isEmpty() && !recent.getFirst().measuredAt().plus(TIMEOUT).isAfter(now);
  }

  /** Newest first. A gap breaks the series even after the device reconnects. */
  private static boolean sustained(List<Point> recent, Predicate<Point> bad) {
    if (recent.size() < 3) return false;
    for (int i = 0; i < 3; i++) {
      if (!bad.test(recent.get(i))) return false;
      if (i > 0
          && Duration.between(recent.get(i).measuredAt(), recent.get(i - 1).measuredAt())
                  .compareTo(MAX_GAP)
              > 0) return false;
    }
    return true;
  }

  /** Khí hậu cần ba lần đo liên tiếp. Mở nắp, mở cửa, có nước và pin yếu báo ngay lần đầu. */
  static Set<String> evaluate(List<Point> recent, Limits limits, Instant now) {
    if (recent.isEmpty()) return Set.of();
    if (offline(recent, now)) return Set.of("OFFLINE");
    var kinds = new TreeSet<String>();
    if (sustained(recent, p -> p.humidity() > limits.humidityMax())) kinds.add("HUMID");
    if (sustained(
        recent,
        p ->
            p.temperature() > limits.temperatureMax() || p.temperature() < limits.temperatureMin()))
      kinds.add("TEMPERATURE");
    Point last = recent.getFirst();
    if (Boolean.TRUE.equals(last.lidOpen())) {
      if (limits.box()) kinds.add("LID_OPEN");
      else if (!limits.visited()) kinds.add("DOOR");
    }
    if (Boolean.TRUE.equals(last.water())) kinds.add("WATER");
    if (last.battery() != null && last.battery() < LOW_BATTERY) kinds.add("BATTERY");
    return kinds;
  }
}
