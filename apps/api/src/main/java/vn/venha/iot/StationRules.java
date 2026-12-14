package vn.venha.iot;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

final class StationRules {
  static final int THRESHOLD = 65;
  static final Duration TIMEOUT = Duration.ofMinutes(15);
  static final Duration MAX_GAP = Duration.ofMinutes(6);

  record Point(Instant measuredAt, double humidity, double temperature) {}

  // Newest first. A gap breaks the series even after the device reconnects.
  static String evaluate(List<Point> recent, Instant now) {
    if (recent.isEmpty()) return null;
    if (!recent.getFirst().measuredAt().plus(TIMEOUT).isAfter(now)) return "OFFLINE";
    if (recent.size() < 3) return null;
    for (int i = 0; i < 3; i++) {
      if (recent.get(i).humidity() <= THRESHOLD) return null;
      if (i > 0
          && Duration.between(recent.get(i).measuredAt(), recent.get(i - 1).measuredAt())
                  .compareTo(MAX_GAP)
              > 0) return null;
    }
    return "HUMID";
  }
}
