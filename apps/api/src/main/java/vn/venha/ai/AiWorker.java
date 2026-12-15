package vn.venha.ai;

import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@EnableScheduling
public class AiWorker {
  private final JdbcClient db;
  private final RestClient client;
  private final Path root;

  public AiWorker(
      JdbcClient db,
      @Value("${AI_BASE_URL:http://ai:8000}") String url,
      @Value("${AI_SERVICE_TOKEN}") String token,
      @Value("${FILE_ROOT:/data/files}") String root) {
    this.db = db;
    this.root = Path.of(root);
    var network = new SimpleClientHttpRequestFactory();
    network.setConnectTimeout(Duration.ofSeconds(5));
    network.setReadTimeout(Duration.ofMinutes(5));
    client =
        RestClient.builder()
            .baseUrl(url)
            .requestFactory(network)
            .defaultHeader("X-Service-Token", token)
            .build();
  }

  @Scheduled(fixedDelay = 3000)
  void process() {
    db.sql(
            "update ai_job set state=case when attempts<3 then 'QUEUED' else 'FAILED' end where state='RUNNING' and started_at<now()-interval '7 minutes'")
        .update();
    var claimed =
        db.sql(
                """
     update ai_job set state='RUNNING',attempts=attempts+1,started_at=now() where id=(
       select id from ai_job where state='QUEUED' order by created_at for update skip locked limit 1)
     returning id,case_id,kind,source_file,input_text,attempts
     """)
            .query()
            .listOfRows();
    if (claimed.isEmpty()) return;
    var task = claimed.getFirst();
    Object id = task.get("id");
    int attempt = (int) task.get("attempts");
    try {
      boolean ocr = task.get("kind").equals("OCR");
      Map<String, ?> input;
      if (ocr) {
        byte[] bytes = Files.readAllBytes(root.resolve(task.get("source_file").toString()));
        input = Map.of("image", Base64.getEncoder().encodeToString(bytes));
      } else {
        var candidates =
            db.sql(
                    "select case_id as id,excerpt as text from ai_excerpt where case_id<>? order by case_id limit 100")
                .param(task.get("case_id"))
                .query()
                .listOfRows();
        input = Map.of("text", task.get("input_text"), "candidates", candidates);
      }
      String result =
          client
              .post()
              .uri(ocr ? "/ocr" : "/rank")
              .contentType(MediaType.APPLICATION_JSON)
              .body(input)
              .retrieve()
              .body(String.class);
      if (result == null || result.length() > 500000)
        throw new IllegalStateException("Invalid inference result");
      db.sql(
              "update ai_job set state='DRAFT',result_json=? where id=? and state='RUNNING' and attempts=?")
          .params(result, id, attempt)
          .update();
    } catch (Exception failure) {
      db.sql("update ai_job set state=? where id=? and state='RUNNING' and attempts=?")
          .params(attempt < 3 ? "QUEUED" : "FAILED", id, attempt)
          .update();
    }
  }

  public record Reading(String text, String model) {}

  @Scheduled(fixedDelay = 750)
  void readInventory() {
    var rows =
        db.sql(
                """
        select run_id,event_id,jpeg from inventory_slot
        where state='PENDING' order by run_id,position limit 1
        """)
            .query()
            .listOfRows();
    if (rows.isEmpty()) return;
    var row = rows.getFirst();
    Reading reading;
    try {
      reading =
          client
              .post()
              .uri("/ocr")
              .contentType(MediaType.APPLICATION_JSON)
              .body(Map.of("image", row.get("jpeg")))
              .retrieve()
              .body(Reading.class);
    } catch (org.springframework.web.client.RestClientException error) {
      reading = null;
    }
    // Only complete the exact capture we read. An unavailable model permits manual review.
    db.sql(
            """
        update inventory_slot set state='REVIEW',ocr=?,model=?
        where run_id=? and event_id=? and state='PENDING'
        """)
        .params(
            reading == null ? "" : reading.text(),
            reading == null ? "" : reading.model(),
            row.get("run_id"),
            row.get("event_id"))
        .update();
  }
}
