package vn.venha.iot;

import jakarta.annotation.PreDestroy;
import jakarta.validation.Validator;
import java.nio.charset.StandardCharsets;
import org.eclipse.paho.client.mqttv3.*;
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence;
import org.slf4j.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/**
 * Nhận số đo từ broker nội bộ. Broker chỉ cho mỗi trạm ghi vào nhánh mang đúng tên đăng nhập của
 * trạm. QoS 1 có thể giao lặp, mã mẫu giúp máy chủ chỉ lưu một lần.
 */
@Component
class MqttBridge implements MqttCallbackExtended {
  private static final Logger LOG = LoggerFactory.getLogger(MqttBridge.class);
  private final String url;
  private final String password;
  private final StationService stations;
  private final StationKeys keys;
  private final ObjectMapper json;
  private final Validator validator;
  private MqttClient client;

  MqttBridge(
      @Value("${MQTT_URL:}") String url,
      @Value("${MQTT_API_PASSWORD:}") String password,
      StationService stations,
      StationKeys keys,
      ObjectMapper json,
      Validator validator) {
    this.url = url;
    this.password = password;
    this.stations = stations;
    this.keys = keys;
    this.json = json;
    this.validator = validator;
  }

  @Scheduled(fixedDelay = 5000)
  synchronized void connect() {
    if (url.isBlank() || password.length() < 32 || (client != null && client.isConnected())) return;
    try {
      if (client == null) {
        client = new MqttClient(url, "ve-nha-api", new MemoryPersistence());
        client.setCallback(this);
      }
      var options = new MqttConnectOptions();
      options.setUserName("api");
      options.setPassword(password.toCharArray());
      // Phiên bền giữ bản tin QoS 1 tại broker khi API khởi động lại.
      options.setCleanSession(false);
      options.setConnectionTimeout(5);
      client.connect(options);
    } catch (MqttException e) {
      LOG.warn("Chưa kết nối được broker IoT, mã {}", e.getReasonCode());
    }
  }

  @Override
  public void connectComplete(boolean reconnect, String uri) {
    try {
      // Chạy trong luồng gọi lại nên dùng bản không chờ.
      client.setTimeToWait(5000);
      new Thread(
              () -> {
                try {
                  client.subscribe(
                      new String[] {"venha/tram/+/so-do", "venha/tram/+/trang-thai"},
                      new int[] {1, 1});
                } catch (MqttException e) {
                  LOG.warn("Chưa đăng ký được kênh IoT, mã {}", e.getReasonCode());
                }
              })
          .start();
    } catch (RuntimeException e) {
      LOG.warn("Chưa đăng ký được kênh IoT");
    }
  }

  @Override
  public void connectionLost(Throwable cause) {
    LOG.warn("Mất kết nối broker IoT");
  }

  @Override
  public void messageArrived(String topic, MqttMessage message) {
    String[] part = topic.split("/");
    if (part.length != 4 || !keys.enabled(part[2]) || message.getPayload().length > 2000) return;
    String body = new String(message.getPayload(), StandardCharsets.UTF_8);
    if (part[3].equals("trang-thai")) {
      stations.linkState(part[2], body.equals("ONLINE"));
      return;
    }
    StationService.Reading reading;
    try {
      reading = json.readValue(body, StationService.Reading.class);
    } catch (RuntimeException e) {
      LOG.warn("Bỏ bản tin sai định dạng của trạm {}", part[2]);
      return;
    }
    if (reading == null || !validator.validate(reading).isEmpty()) {
      LOG.warn("Bỏ số đo ngoài miền của trạm {}", part[2]);
      return;
    }
    try {
      stations.record(part[2], reading);
    } catch (ResponseStatusException e) {
      LOG.warn("Từ chối số đo của trạm {}, mã {}", part[2], e.getStatusCode().value());
    } catch (DataAccessException e) {
      // Ném lại để Paho không xác nhận, broker sẽ giao lại sau khi kết nối.
      LOG.warn("Chưa lưu được số đo của trạm {}", part[2]);
      throw e;
    }
  }

  @Override
  public void deliveryComplete(IMqttDeliveryToken token) {}

  @PreDestroy
  synchronized void close() {
    try {
      if (client != null) {
        if (client.isConnected()) client.disconnect(1000);
        client.close();
      }
    } catch (MqttException ignored) {
      LOG.info("Đã dừng cầu nối IoT");
    }
  }
}
