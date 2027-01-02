package vn.venha.dna;

import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.venha.desk.Desk;

/** Tính hạn cho lượt giám định và nhắc cán bộ, mỗi mốc một lần. */
@Component
public class DeadlineDesk {
  static final String TIMES =
      """
      (select max(occurred_at) from dna_event e where e.referral_id=r.id and e.state=r.state) as entered_at,
      (select max(occurred_at) from dna_event e where e.referral_id=r.id and e.action='REMAINS') as remains_at
      """;
  private final JdbcClient db;
  private final Desk desk;

  public DeadlineDesk(JdbcClient db, Desk desk) {
    this.db = db;
    this.desk = desk;
  }

  Set<LocalDate> holidays() {
    return db.sql("select day from holiday").query(LocalDate.class).set();
  }

  private static Instant time(Object value) {
    return value instanceof Timestamp t ? t.toInstant() : null;
  }

  Deadlines.Due due(Map<String, Object> row, Set<LocalDate> holidays) {
    return Deadlines.of(
        (String) row.get("state"),
        time(row.get("entered_at")),
        time(row.get("remains_at")),
        row.get("result_sent_at") != null,
        holidays);
  }

  /** Các lượt đang có hạn, gần hạn nhất trước. Không kèm nội dung hồ sơ. */
  public List<Map<String, Object>> pending() {
    var holidays = holidays();
    var result = new ArrayList<Map<String, Object>>();
    for (var row :
        db.sql(
                "select r.id,r.state,r.result_sent_at,r.case_id,c.code,c.assigned_to,"
                    + TIMES
                    + " from dna_referral r join case_file c on c.id=r.case_id where r.state in ('PROCESSING','MATCHED','ROUTING') and c.status<>'CLOSED'")
            .query()
            .listOfRows()) {
      var due = due(row, holidays);
      if (due == null) continue;
      var item = new LinkedHashMap<String, Object>();
      for (String key : List.of("id", "case_id", "code", "state")) item.put(key, row.get(key));
      item.put("assigned_to", row.get("assigned_to"));
      item.put("due_at", due.at());
      item.put("basis", due.basis());
      result.add(item);
    }
    result.sort(Comparator.comparing(i -> (Instant) i.get("due_at")));
    return result;
  }

  @Scheduled(initialDelay = 20000, fixedDelay = 300000)
  @Transactional
  public void remind() {
    Instant now = Instant.now();
    for (var item : pending()) {
      Instant due = (Instant) item.get("due_at");
      boolean late = now.isAfter(due);
      if (!late && now.plus(Duration.ofDays(1)).isBefore(due)) continue;
      String key = "dna:" + item.get("id") + ":" + due.getEpochSecond() + (late ? ":late" : "");
      if (!desk.once(key)) continue;
      desk.notifyAssigned(
          (String) item.get("assigned_to"),
          "Lượt giám định của hồ sơ "
              + item.get("code")
              + (late ? " đã quá hạn xử lý" : " sắp đến hạn xử lý"),
          "/ho-so/" + item.get("case_id"));
    }
  }
}
