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
import vn.venha.desk.Desk;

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

  public record Text(@NotBlank @Size(max = 2000) String body) {}

  public record Assignee(@NotBlank String username) {}

  private final JdbcClient db;
  private final CaseRules rules;
  private final CaseRepository records;
  private final Desk desk;

  public CaseApi(JdbcClient db, CaseRules rules, CaseRepository records, Desk desk) {
    this.db = db;
    this.rules = rules;
    this.records = records;
    this.desk = desk;
  }

  @GetMapping
  List<Map<String, Object>> list(Authentication a) {
    return db.sql(
            """
            select c.id,c.code,c.title,c.location,c.status,c.created_at,
              (select display_name from account where username=c.assigned_to) as assigned_name,
              ? and c.assigned_to is not distinct from ? as mine,
              (select max(e.created_at) from case_event e where e.case_id=c.id) as updated_at
            from case_file c
            where ? or c.owner=? or exists(select 1 from tracking_grant g where g.case_id=c.id and g.username=? and g.state='GRANTED')
            order by c.created_at desc limit 500
            """)
        .params(role(a, "OFFICER"), a.getName(), role(a, "OFFICER"), a.getName(), a.getName())
        .query()
        .listOfRows();
  }

  static final int PAGE = 20;

  /** Tìm không dấu ở máy chủ và chia trang, để danh sách dài vẫn mở nhanh. */
  @GetMapping("/hang-doi")
  Map<String, Object> queue(
      @RequestParam(defaultValue = "") @Size(max = 100) String q,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "false") boolean mine,
      @RequestParam(defaultValue = "1") @Min(1) @Max(100000) int page,
      Authentication a) {
    boolean officer = role(a, "OFFICER");
    String visible =
        " from case_file c where (:officer or c.owner=:me or exists(select 1 from tracking_grant g where g.case_id=c.id and g.username=:me and g.state='GRANTED'))"
            + " and (not :mine or (:officer and c.assigned_to=:me))"
            + " and (:q='' or unaccent(lower(c.title||' '||c.code||' '||c.location)) like '%'||replace(replace(replace(unaccent(lower(:q)),'\\','\\\\'),'%','\\%'),'_','\\_')||'%')";
    var params =
        Map.of(
            "officer", officer, "me", a.getName(), "mine", mine, "q", q.strip(), "status", status);
    var counts = new TreeMap<String, Long>();
    for (var row :
        db.sql("select c.status,count(*) as n" + visible + " group by c.status")
            .params(params)
            .query()
            .listOfRows()) counts.put((String) row.get("status"), (Long) row.get("n"));
    var items =
        db.sql(
                """
                select p.*,(select display_name from account where username=p.assigned_to) as assigned_name,
                  :officer and p.assigned_to is not distinct from :me as mine,
                  (select max(e.created_at) from case_event e where e.case_id=p.id) as updated_at
                from (select c.id,c.code,c.title,c.location,c.status,c.created_at,c.assigned_to
                """
                    + visible
                    + " and (:status='' or c.status=:status) order by c.created_at desc,c.id limit "
                    + PAGE
                    + " offset :skip) p order by p.created_at desc,p.id")
            .params(params)
            .param("skip", (page - 1) * PAGE)
            .query()
            .listOfRows();
    long all = counts.values().stream().mapToLong(Long::longValue).sum();
    return Map.of(
        "items",
        items,
        "counts",
        counts,
        "all",
        all,
        "total",
        status.isEmpty() ? all : counts.getOrDefault(status, 0L),
        "size",
        PAGE);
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
    if (inserted == 1) {
      event(id, "SUBMITTED", "Đã lưu thông tin và cấp mã hồ sơ.", a);
      desk.notifyOfficers(null, "Hồ sơ mới " + code + " chờ tiếp nhận", "/ho-so/" + id);
    }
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
  @Transactional
  Map<String, Object> detail(@PathVariable UUID id, Authentication a) {
    rules.access(id, a);
    boolean family = role(a, "FAMILY"), officer = role(a, "OFFICER");
    if (officer) desk.log(a.getName(), "CASE_VIEW", "CASE", id);
    var info =
        db.sql(
                "select id,code,title,location,status,version,created_at,assigned_to,(select display_name from account where username=assigned_to) as assigned_name from case_file where id=?")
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
                "select id,original_name,shared,size_bytes,created_at from attachment where case_id=? and (not ? or shared) order by original_name")
            .params(id, family)
            .query()
            .listOfRows());
    result.put(
        "requests",
        db.sql(
                "select id,username,body,created_at,reply,replied_at from case_request where case_id=? and (? or username=?) order by created_at desc")
            .params(id, officer, a.getName())
            .query()
            .listOfRows());
    if (officer)
      result.put(
          "notes",
          db.sql("select id,body,actor,created_at from case_note where case_id=? order by id desc")
              .param(id)
              .query()
              .listOfRows());
    return result;
  }

  @PostMapping("/{id}/trang-thai")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void move(@PathVariable UUID id, @Valid @RequestBody Move input, Authentication a) {
    rules.access(id, a);
    CaseFile c = records.lockCase(id).orElseThrow(CaseRules::missing);
    boolean officer = role(a, "OFFICER");
    require(officer || c.owner.equals(a.getName()));
    if (c.version != input.version() || !Workflow.allows(c.status, input.status(), officer))
      conflict("Hồ sơ đã thay đổi hoặc thao tác chưa phù hợp. Hãy tải lại.");
    var info =
        db.sql("select code,assigned_to from case_file where id=?").param(id).query().singleRow();
    String code = (String) info.get("code"), assigned = (String) info.get("assigned_to");
    if (officer && assigned != null && !assigned.equals(a.getName()))
      conflict("Hồ sơ do cán bộ khác phụ trách. Nhận phụ trách trước khi cập nhật.");
    if (input.status().equals("CLOSED")) requireFinished(id);
    c.move(input.status());
    if (officer && assigned == null)
      db.sql("update case_file set assigned_to=? where id=?").params(a.getName(), id).update();
    if (!officer) event(id, "SUPPLEMENT", input.message(), a);
    event(id, input.status(), officer ? input.message() : "Người gửi đã bổ sung thông tin.", a);
    String link = "/ho-so/" + id;
    if (!officer) {
      if (assigned == null) desk.notifyOfficers(null, "Hồ sơ " + code + " đã được bổ sung", link);
      else desk.notify(assigned, "Hồ sơ " + code + " đã được bổ sung", link);
      return;
    }
    desk.notify(
        c.owner,
        input.status().equals("WAITING")
            ? "Hồ sơ " + code + " cần bạn bổ sung thông tin"
            : "Hồ sơ " + code + " có cập nhật mới",
        link);
    for (String family : followers(id))
      desk.notify(family, "Hồ sơ " + code + " có cập nhật mới", link);
  }

  private List<String> followers(UUID id) {
    return db.sql("select username from tracking_grant where case_id=? and state='GRANTED'")
        .param(id)
        .query(String.class)
        .list();
  }

  /** Không đóng hồ sơ khi còn lượt giám định, kiện, nhiệm vụ hoặc đề nghị chưa xử lý. */
  private void requireFinished(UUID id) {
    if (exists(
        "select exists(select 1 from dna_referral where case_id=? and state not in ('RETURNED','COMPLETE','INCONCLUSIVE'))",
        id)) conflict("Còn lượt chuyển giám định đang xử lý.");
    if (exists(
        "select exists(select 1 from shipment h join dna_referral r on r.id=h.referral_id where r.case_id=? and h.state in ('PREPARED','IN_TRANSIT','QUARANTINED'))",
        id)) conflict("Còn kiện bàn giao chưa kết thúc.");
    if (exists(
        "select exists(select 1 from support_job where case_id=? and state in ('ASSIGNED','ACTIVE','SUBMITTED','REVISION'))",
        id)) conflict("Còn nhiệm vụ tình nguyện chưa hoàn tất.");
    if (exists(
        "select exists(select 1 from case_request where case_id=? and replied_at is null)", id))
      conflict("Còn đề nghị xem lại chưa trả lời.");
  }

  private boolean exists(String sql, UUID id) {
    return db.sql(sql).param(id).query(Boolean.class).single();
  }

  @GetMapping("/can-bo")
  List<Map<String, Object>> officers(Authentication a) {
    require(role(a, "OFFICER"));
    return db.sql(
            "select username,display_name from account where role='OFFICER' and active order by username")
        .query()
        .listOfRows();
  }

  @PostMapping("/{id}/phu-trach")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void assign(@PathVariable UUID id, @Valid @RequestBody Assignee input, Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(id, a);
    records.lockCase(id).orElseThrow(CaseRules::missing);
    String name =
        db.sql("select display_name from account where username=? and role='OFFICER' and active")
            .param(input.username())
            .query(String.class)
            .optional()
            .orElseThrow(CaseRules::missing);
    if (db.sql("update case_file set assigned_to=? where id=? and assigned_to is distinct from ?")
            .params(input.username(), id, input.username())
            .update()
        == 0) conflict("Cán bộ này đang phụ trách hồ sơ.");
    note(id, "Chuyển phụ trách cho " + name, a);
    if (!input.username().equals(a.getName()))
      desk.notify(input.username(), "Bạn được giao hồ sơ " + code(id), "/ho-so/" + id);
  }

  @PostMapping("/{id}/ghi-chu")
  @ResponseStatus(HttpStatus.CREATED)
  public void addNote(@PathVariable UUID id, @Valid @RequestBody Text input, Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(id, a);
    note(id, input.body().strip(), a);
  }

  @PostMapping("/{id}/de-nghi")
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  void request(@PathVariable UUID id, @Valid @RequestBody Text input, Authentication a) {
    require(role(a, "FAMILY") || role(a, "REPORTER"));
    rules.access(id, a);
    CaseFile c = records.lockCase(id).orElseThrow(CaseRules::missing);
    if (!Set.of("ANSWERED", "CLOSED").contains(c.status))
      conflict("Chỉ đề nghị xem lại sau khi hồ sơ đã có phản hồi.");
    if (db.sql(
                "insert into case_request(id,case_id,username,body) values(?,?,?,?) on conflict do nothing")
            .params(UUID.randomUUID(), id, a.getName(), input.body().strip())
            .update()
        == 0) conflict("Bạn đã có một đề nghị đang chờ trả lời.");
    String assigned =
        db.sql("select coalesce(assigned_to,'') from case_file where id=?")
            .param(id)
            .query(String.class)
            .single();
    String title = "Đề nghị xem lại hồ sơ " + code(id);
    if (assigned.isEmpty()) desk.notifyOfficers(null, title, "/ho-so/" + id);
    else desk.notify(assigned, title, "/ho-so/" + id);
  }

  @PostMapping("/{id}/de-nghi/{request}")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void reply(
      @PathVariable UUID id,
      @PathVariable UUID request,
      @Valid @RequestBody Text input,
      Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(id, a);
    var user =
        db.sql(
                "update case_request set reply=?,replied_by=?,replied_at=now() where id=? and case_id=? and replied_at is null returning username")
            .params(input.body().strip(), a.getName(), request, id)
            .query(String.class)
            .optional();
    if (user.isEmpty()) conflict("Đề nghị đã được trả lời.");
    desk.notify(user.get(), "Đề nghị về hồ sơ " + code(id) + " đã được trả lời", "/ho-so/" + id);
  }

  @GetMapping("/{id}/nhat-ky")
  List<Map<String, Object>> accessLog(@PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(id, a);
    return db.sql(
            """
            select actor,action,occurred_at from access_log where (object_type='CASE' and object_id=?)
              or (object_type='FILE' and object_id in (select id::text from attachment where case_id=?))
            order by id desc limit 100
            """)
        .params(id.toString(), id)
        .query()
        .listOfRows();
  }

  private String code(UUID id) {
    return db.sql("select code from case_file where id=?").param(id).query(String.class).single();
  }

  private void note(UUID id, String body, Authentication a) {
    db.sql("insert into case_note(case_id,body,actor) values(?,?,?)")
        .params(id, body, a.getName())
        .update();
  }

  private void event(UUID id, String status, String message, Authentication a) {
    db.sql("insert into case_event(case_id,status,message,actor) values(?,?,?,?)")
        .params(id, status, message, a.getName())
        .update();
  }
}
