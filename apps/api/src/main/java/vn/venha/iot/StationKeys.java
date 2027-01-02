package vn.venha.iot;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Mỗi trạm một khóa. Khóa trùng nhau thì trạm khai báo sau bị tắt. */
@Component
public class StationKeys {
  private final Map<String, String> keys = new LinkedHashMap<>();

  public StationKeys(
      @Value("${IOT_LAB_KEY:}") String lab,
      @Value("${IOT_DEVICE_KEY:}") String device,
      @Value("${IOT_BOX_KEY:}") String box,
      @Value("${IOT_COLD_KEY:}") String cold) {
    add("lab-01", lab);
    add("archive-01", device);
    add("box-01", box);
    add("tu-01", cold);
  }

  private void add(String station, String key) {
    if (key.length() >= 32 && !keys.containsValue(key)) keys.put(station, key);
  }

  public boolean enabled(String station) {
    return keys.containsKey(station);
  }

  public boolean accepts(String station, String key) {
    if (station == null || key == null || !enabled(station)) return false;
    return MessageDigest.isEqual(
        keys.get(station).getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8));
  }
}
