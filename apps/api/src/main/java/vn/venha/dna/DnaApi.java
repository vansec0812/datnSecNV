package vn.venha.dna;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;
import vn.venha.desk.Desk;

@RestController
@RequestMapping("/api/ho-so/{caseId}/luot-adn")
public class DnaApi {
  private final JdbcClient db;
  private final CaseRules cases;
  private final Desk desk;
  private final DeadlineDesk deadlines;

  public DnaApi(JdbcClient db, CaseRules cases, Desk desk, DeadlineDesk deadlines) {
    this.db = db;
    this.cases = cases;
    this.desk = desk;
    this.deadlines = deadlines;
  }

  public record Draft(@NotBlank @Size(max = 180) String destination, @NotBlank String recipient) {}

  public record Event(
      @NotBlank String action,
      @Size(max = 240) String reference,
      @Size(max = 2000) String note,
      @Size(max = 180) String issuer,
      @PastOrPresent java.time.LocalDate issuedOn,
      @NotNull Integer version) {}

  @GetMapping("/dai-dien")
  List<String> recipients(@PathVariable UUID caseId, Authentication a) {
    require(role(a, "OFFICER"));
    cases.access(caseId, a);
    return db.sql(
            "select username from tracking_grant where case_id=? and state='GRANTED' order by username")
        .param(caseId)
        .query(String.class)
        .list();
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, UUID> create(
      @PathVariable UUID caseId, @Valid @RequestBody Draft draft, Authentication a) {
    require(role(a, "OFFICER"));
    cases.access(caseId, a);
    require(
        db.sql(
                "select exists(select 1 from tracking_grant where case_id=? and username=? and state='GRANTED')")
            .params(caseId, draft.recipient())
            .query(Boolean.class)
            .single());
    if (!db.sql("select exists(select 1 from case_file where id=? and status='REVIEW')")
        .param(caseId)
        .query(Boolean.class)
        .single()) conflict("Chỉ lập phiếu khi đang rà soát.");
    var id = UUID.randomUUID();
    db.sql(
            "insert into dna_referral(id,case_id,recipient,destination,state) values(?,?,?,?,'DRAFT')")
        .params(id, caseId, draft.recipient(), draft.destination())
        .update();
    return Map.of("id", id);
  }

  @GetMapping
  List<Map<String, Object>> list(@PathVariable UUID caseId, Authentication a) {
    boolean officer = role(a, "OFFICER");
    require(officer || role(a, "FAMILY"));
    cases.access(caseId, a);
    if (officer) {
      var rows =
          db.sql(
                  "select r.*,"
                      + DeadlineDesk.TIMES
                      + " from dna_referral r where case_id=? order by created_at desc")
              .param(caseId)
              .query()
              .listOfRows();
      var holidays = deadlines.holidays();
      for (var row : rows) {
        var due = deadlines.due(row, holidays);
        if (due == null) continue;
        row.put("due_at", due.at());
        row.put("due_days", due.days());
        row.put("due_basis", due.basis());
      }
      return rows;
    }
    return db.sql(
            """
     select r.id,r.destination,r.version,e.public_note as progress,e.action as last_action from dna_referral r
     join lateral(select public_note,action from dna_event where referral_id=r.id and public_note is not null order by id desc limit 1)e on true
     where r.case_id=? and r.recipient=? order by r.created_at desc
     """)
        .params(caseId, a.getName())
        .query()
        .listOfRows();
  }

  private Map<String, Object> find(UUID id, UUID caseId, boolean lock) {
    return db
        .sql("select * from dna_referral where id=? and case_id=?" + (lock ? " for update" : ""))
        .params(id, caseId)
        .query()
        .listOfRows()
        .stream()
        .findFirst()
        .orElseThrow(CaseRules::missing);
  }

  @GetMapping("/{id}/su-kien")
  List<Map<String, Object>> history(
      @PathVariable UUID caseId, @PathVariable UUID id, Authentication a) {
    cases.access(caseId, a);
    var row = find(id, caseId, false);
    if (role(a, "OFFICER"))
      return db.sql(
              "select action,state,document_ref,issuer,issued_on,note,actor,occurred_at from dna_event where referral_id=? order by id")
          .param(id)
          .query()
          .listOfRows();
    require(role(a, "FAMILY") && a.getName().equals(row.get("recipient")));
    return db.sql(
            "select public_note as note,occurred_at from dna_event where referral_id=? and public_note is not null order by id")
        .param(id)
        .query()
        .listOfRows();
  }

  @PostMapping("/{id}/su-kien")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void update(
      @PathVariable UUID caseId,
      @PathVariable UUID id,
      @Valid @RequestBody Event event,
      Authentication a) {
    cases.access(caseId, a);
    var row = find(id, caseId, true);
    String action = event.action(), state = (String) row.get("state"), next = null, shared = null;
    boolean release = action.equals("NOTIFY");
    boolean receipt = action.equals("ACK");
    require(
        receipt
            ? role(a, "FAMILY") && a.getName().equals(row.get("recipient"))
            : role(a, "OFFICER"));
    if (receipt || release)
      require(
          db.sql(
                  "select 1 from tracking_grant where case_id=? and username=? and state='GRANTED' for share")
              .params(caseId, row.get("recipient"))
              .query(Integer.class)
              .optional()
              .isPresent());
    if (!event.version().equals(row.get("version"))) conflict("Lượt chuyển đã thay đổi.");
    if (!receipt
        && db.sql("select status='CLOSED' from case_file where id=? for share")
            .param(caseId)
            .query(Boolean.class)
            .single()) conflict("Hồ sơ đã đóng. Mở lại trước khi cập nhật lượt giám định.");
    boolean document = Set.of("DECISION", "CORRECT").contains(action);
    String note = receipt ? "Đã nhận thông báo" : release ? "Đã gửi bản duyệt" : event.note();
    String ref = receipt || release ? (String) row.get("decision_ref") : event.reference();
    if (ref == null
        || ref.isBlank()
        || note == null
        || note.isBlank()
        || (document
            && (event.issuer() == null || event.issuer().isBlank() || event.issuedOn() == null)))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    ref = ref.strip();
    if (document
        && db.sql(
                "select exists(select 1 from dna_event where referral_id=? and action in ('DECISION','CORRECT') and document_ref=?)")
            .params(id, ref)
            .query(Boolean.class)
            .single()) conflict("Số văn bản đã được dùng trong lượt này.");
    switch (action) {
      case "SEND" -> {
        if (state.equals("DRAFT")) {
          next = "SENT";
          shared = "Đã chuyển hồ sơ giám định.";
        }
      }
      case "ACCEPT" -> {
        if (state.equals("SENT")) {
          if (db.sql(
                  "select exists(select 1 from shipment where referral_id=? and state in ('PREPARED','IN_TRANSIT','QUARANTINED'))")
              .param(id)
              .query(Boolean.class)
              .single()) conflict("Kiện bàn giao chưa được nhận hoặc đang cách ly.");
          next = "PROCESSING";
          shared = "Đơn vị giám định đã tiếp nhận.";
        }
      }
      case "NEED_INFO" -> {
        if (state.equals("PROCESSING")) {
          next = "WAITING";
          shared = "Cần bổ sung thông tin. Liên hệ cán bộ phụ trách.";
        }
      }
      case "RESUME" -> {
        if (Set.of("WAITING", "INCONCLUSIVE").contains(state)) {
          next =
              db.sql(
                      "select state from dna_event where referral_id=? and state in ('PROCESSING','MATCHED','ROUTING','VERIFYING') order by id desc limit 1")
                  .param(id)
                  .query(String.class)
                  .single();
          shared = "Đã tiếp tục rà soát.";
        }
      }
      case "REMAINS", "RELATIVE" -> {
        String field = action.equals("REMAINS") ? "remains_ref" : "relative_ref";
        if (state.equals("PROCESSING") && row.get(field) == null) {
          db.sql("update dna_referral set " + field + "=? where id=?").params(ref, id).update();
          next = state;
        }
      }
      case "RESULT_SENT" -> {
        if (state.equals("PROCESSING")
            && row.get("remains_ref") != null
            && row.get("result_sent_at") == null) {
          db.sql("update dna_referral set result_sent_at=now() where id=?").param(id).update();
          next = state;
        }
      }
      case "INCONCLUSIVE" -> {
        if (Set.of("PROCESSING", "MATCHED", "ROUTING", "VERIFYING").contains(state)) {
          next = "INCONCLUSIVE";
          shared = "Chưa đủ căn cứ. Hồ sơ có thể được xem lại.";
        }
      }
      case "MATCH" -> {
        if (state.equals("PROCESSING")
            && row.get("remains_ref") != null
            && row.get("relative_ref") != null) {
          next = "MATCHED";
          db.sql("update dna_referral set match_ref=? where id=?").params(ref, id).update();
        }
      }
      case "CONCLUSION" -> {
        if (state.equals("MATCHED")) {
          next = "ROUTING";
          shared = "Đang xác minh thông tin.";
          db.sql("update dna_referral set conclusion_ref=? where id=?").params(ref, id).update();
        }
      }
      case "GRAVE_SAME", "GRAVE_FORWARD" -> {
        if (state.equals("ROUTING")) next = "VERIFYING";
      }
      case "VERIFY" -> {
        if (state.equals("VERIFYING")) {
          next = "VERIFIED";
          db.sql("update dna_referral set verification_ref=? where id=?").params(ref, id).update();
        }
      }
      case "DECISION", "CORRECT" -> {
        if (action.equals("DECISION")
            ? state.equals("VERIFIED")
            : Set.of("APPROVED", "RECORDED", "NOTIFIED", "COMPLETE", "REVISION").contains(state)) {
          next = "PENDING_APPROVAL";
          if (action.equals("CORRECT")) shared = "Đang kiểm tra văn bản đính chính.";
          db.sql("update dna_referral set decision_ref=?, entered_by=?, notice_text=? where id=?")
              .params(ref, a.getName(), note, id)
              .update();
        }
      }
      case "APPROVE", "REVISE" -> {
        if (state.equals("PENDING_APPROVAL")) {
          require(!a.getName().equals(row.get("entered_by")));
          next = action.equals("APPROVE") ? "APPROVED" : "REVISION";
        }
      }
      case "NOTICE" -> {
        if (state.equals("APPROVED")) next = "RECORDED";
      }
      case "NOTIFY" -> {
        if (state.equals("RECORDED")) {
          next = "NOTIFIED";
          shared = (String) row.get("notice_text");
          if (shared == null) conflict("Cần soát lại nội dung.");
        }
      }
      case "ACK" -> {
        if (state.equals("NOTIFIED")) {
          next = "COMPLETE";
          shared = "Đại diện đã xác nhận nhận thông báo.";
        }
      }
      case "RETURN" -> {
        if (state.equals("SENT")) {
          next = "RETURNED";
          shared = "Đã trả lại lượt chuyển để rà soát nơi nhận.";
        }
      }
      default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    if (next == null) conflict("Chưa đủ căn cứ chuyển bước.");
    db.sql("update dna_referral set state=?,version=version+1 where id=?")
        .params(next, id)
        .update();
    db.sql(
            "insert into dna_event(referral_id,action,state,document_ref,note,actor,public_note,issuer,issued_on) values(?,?,?,?,?,?,?,?,?)")
        .params(
            id,
            action,
            next,
            ref,
            note,
            a.getName(),
            shared,
            document ? event.issuer() : null,
            document ? event.issuedOn() : null)
        .update();
    String link = "/ho-so/" + caseId;
    String suffix =
        " · hồ sơ "
            + db.sql("select code from case_file where id=?")
                .param(caseId)
                .query(String.class)
                .single();
    if (shared != null && !receipt)
      desk.notify(
          (String) row.get("recipient"), "Có cập nhật về lượt chuyển giám định" + suffix, link);
    if (next.equals("PENDING_APPROVAL"))
      desk.notifyOfficers(a.getName(), "Có văn bản chờ duyệt độc lập" + suffix, link);
    if (Set.of("APPROVED", "REVISION").contains(next))
      desk.notify(
          (String) row.get("entered_by"), "Văn bản đã được người duyệt xử lý" + suffix, link);
    if (receipt)
      desk.notify(
          (String) row.get("entered_by"), "Đại diện đã xác nhận nhận thông báo" + suffix, link);
  }
}
