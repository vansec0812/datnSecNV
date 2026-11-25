package vn.venha.cases;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ho-so")
public class CaseApi {
  public record NewCase(
      @NotBlank @Size(max = 140) String title,
      @NotBlank @Size(max = 250) String location,
      @NotBlank @Size(max = 400) String source,
      @NotBlank @Size(max = 6000) String story) {}

  public record Move(
      @NotBlank String status, @NotBlank @Size(max = 2000) String message, @NotNull Long version) {}

  private final JdbcClient db;
  private final CaseRules rules;
  private final CaseRepository records;

  public CaseApi(JdbcClient db, CaseRules rules, CaseRepository records) {
    this.db = db;
    this.rules = rules;
    this.records = records;
  }

  @GetMapping
  List<Map<String, Object>> list(Authentication a) {
    return db.sql(
            """
            select c.id,c.code,c.title,c.location,c.status,c.created_at from case_file c
            where ? or c.owner=? or exists(select 1 from tracking_grant g where g.case_id=c.id and g.username=? and g.state='GRANTED')
            order by c.created_at desc
            """)
        .params(role(a, "OFFICER"), a.getName(), a.getName())
        .query()
        .listOfRows();
  }

  @PostMapping
  @Transactional
  org.springframework.http.ResponseEntity<?> create(
      @Valid @RequestBody NewCase input,
      @RequestHeader("Idempotency-Key") UUID key,
      Authentication a) {
    require(role(a, "REPORTER"));
    UUID id = UUID.randomUUID();
    String code =
        "VN-"
            + id.toString().substring(0, 8).toUpperCase(Locale.ROOT)
            + "-"
            + id.toString().substring(9, 13).toUpperCase(Locale.ROOT);
    int inserted =
        db.sql(
                """
            insert into case_file(id,code,owner,title,location,source_note,story,status,request_key)
            values(?,?,?,?,?,?,?,'SUBMITTED',?) on conflict(owner,request_key) do nothing
            """)
            .params(
                id,
                code,
                a.getName(),
                input.title(),
                input.location(),
                input.source(),
                input.story(),
                key)
            .update();
    if (inserted == 1) event(id, "SUBMITTED", "Đã lưu thông tin và cấp mã hồ sơ.", a);
    var saved =
        db.sql(
                "select id,code,title,location,source_note,story from case_file where owner=? and request_key=?")
            .params(a.getName(), key)
            .query()
            .singleRow();
    if (!input.title().equals(saved.get("title"))
        || !input.story().equals(saved.get("story"))
        || !input.location().equals(saved.get("location"))
        || !input.source().equals(saved.get("source_note")))
      conflict("Khóa gửi đã được dùng cho nội dung khác.");
    return org.springframework.http.ResponseEntity.status(inserted == 1 ? 201 : 200)
        .body(Map.of("id", saved.get("id"), "code", saved.get("code")));
  }

  @GetMapping("/{id}/tien-do")
  @Transactional(readOnly = true)
  Map<String, Object> detail(@PathVariable UUID id, Authentication a) {
    rules.access(id, a);
    boolean family = role(a, "FAMILY");
    var info =
        db.sql("select id,code,title,location,status,version,created_at from case_file where id=?")
            .param(id)
            .query()
            .singleRow();
    var result = new LinkedHashMap<String, Object>(info);
    if (!family)
      result.putAll(
          db.sql("select source_note,story from case_file where id=?")
              .param(id)
              .query()
              .singleRow());
    result.put(
        "events",
        db.sql(
                """
            select status,message,created_at from case_event where case_id=? and (not ? or status <> 'SUPPLEMENT')
            order by id
            """)
            .params(id, family)
            .query()
            .listOfRows());
    result.put(
        "files",
        db.sql(
                "select id,original_name,shared from attachment where case_id=? and (not ? or shared) order by original_name")
            .params(id, family)
            .query()
            .listOfRows());
    return result;
  }

  @PostMapping("/{id}/trang-thai")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void move(@PathVariable UUID id, @Valid @RequestBody Move input, Authentication a) {
    rules.access(id, a);
    CaseFile c = records.lockCase(id).orElseThrow(CaseRules::missing);
    boolean officer = role(a, "OFFICER");
    require(officer || c.owner.equals(a.getName()));
    if (c.version != input.version() || !Workflow.allows(c.status, input.status(), officer))
      conflict("Hồ sơ đã thay đổi hoặc thao tác chưa phù hợp.");
    c.move(input.status());
    if (!officer) event(id, "SUPPLEMENT", input.message(), a);
    event(id, input.status(), officer ? input.message() : "Người gửi đã bổ sung thông tin.", a);
  }

  private void event(UUID id, String status, String message, Authentication a) {
    db.sql("insert into case_event(case_id,status,message,actor) values(?,?,?,?)")
        .params(id, status, message, a.getName())
        .update();
  }
}
