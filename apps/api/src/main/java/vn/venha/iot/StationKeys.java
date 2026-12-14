package vn.venha.iot;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class StationKeys {
  private final String lab;
  private final String device;

  public StationKeys(
      @Value("${IOT_LAB_KEY:}") String lab, @Value("${IOT_DEVICE_KEY:}") String device) {
    this.lab = lab;
    this.device = device;
  }

  public boolean enabled(String station) {
    return switch (station) {
      case "lab-01" -> lab.length() >= 32;
      case "archive-01" -> device.length() >= 32 && !device.equals(lab);
      default -> false;
    };
  }

  public boolean accepts(String station, String key) {
    if (station == null || key == null || !enabled(station)) return false;
    String expected = station.equals("lab-01") ? lab : device;
    return MessageDigest.isEqual(
        expected.getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8));
  }
}
