package vn.venha.agent;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.*;

/** Trợ lý tra cứu chỉ dành cho cán bộ. Mỗi người chỉ xem được lượt hỏi của mình. */
@RestController
@RequestMapping("/api/tro-ly")
public class AgentApi {
  private final JdbcClient db;
  private final Agent agent;
  private final Sources sources;
  private final CaseRules rules;
  private final CaseApi cases;
  private final int limit;

  AgentApi(
      JdbcClient db,
      Agent agent,
      Sources sources,
      CaseRules rules,
      CaseApi cases,
      @Value("${AGENT_DAILY_LIMIT:30}") int limit) {
    this.db = db;
    this.agent = agent;
    this.sources = sources;
    this.rules = rules;
    this.cases = cases;
    this.limit = limit;
  }

  public record Question(
      @NotBlank @Size(max = 1000) String question,
      UUID caseId,
      boolean allowStory,
      @AssertTrue boolean consent) {}

  public record Use(@NotBlank @Size(max = 2000) String body, Long version) {}

  private long remaining(String user) {
    return Math.max(
        0,
        limit
            - db.sql(
                    "select count(*) from agent_run where username=? and created_at>now()-interval '1 day'")
                .param(user)
                .query(Long.class)
                .single());
  }

  @GetMapping
  Map<String, Object> home(Authentication a) {
    require(role(a, "OFFICER"));
    return Map.of(
        "providers",
        agent.providers(),
        "remaining",
        remaining(a.getName()),
        "runs",
        db.sql(
                "select r.id,r.question,r.state,r.created_at,c.code from agent_run r left join case_file c on c.id=r.case_id where r.username=? order by r.created_at desc limit 20")
            .param(a.getName())
            .query()
            .listOfRows());
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.ACCEPTED)
  public Map<String, UUID> ask(@Valid @RequestBody Question input, Authentication a) {
    require(role(a, "OFFICER"));
    if (agent.providers().isEmpty()) conflict("Trợ lý chưa được cấu hình khóa API.");
    if (input.caseId() != null) rules.access(input.caseId(), a);
    else if (input.allowStory())
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Cần chọn hồ sơ trước khi cho gửi lời kể.");
    if (remaining(a.getName()) == 0) conflict("Đã hết lượt hỏi trong 24 giờ.");
    UUID id = UUID.randomUUID();
    if (db.sql(
                "insert into agent_run(id,username,case_id,question,allow_story,state) values(?,?,?,?,?,'QUEUED') on conflict do nothing")
            .params(
                Arrays.asList(
                    id,
                    a.getName(),
                    input.caseId(),
                    Masking.apply(input.question().strip()),
                    input.allowStory()))
            .update()
        == 0) conflict("Bạn đang có một câu hỏi chưa chạy xong.");
    return Map.of("id", id);
  }

  @GetMapping("/{id}")
  Map<String, Object> detail(@PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    var run =
        new LinkedHashMap<String, Object>(
            db
                .sql(
                    "select r.*,c.code,c.version as case_version,c.status as case_status from agent_run r left join case_file c on c.id=r.case_id where r.id=? and r.username=?")
                .params(id, a.getName())
                .query()
                .listOfRows()
                .stream()
                .findFirst()
                .orElseThrow(CaseRules::missing));
    run.put(
        "steps",
        db.sql(
                "select id,provider,tool,input,output,occurred_at from agent_step where run_id=? order by id")
            .param(id)
            .query()
            .listOfRows());
    run.put(
        "proposals",
        db.sql(
                "select id,kind,body,reason,state,final_body from agent_proposal where run_id=? order by created_at,id")
            .param(id)
            .query()
            .listOfRows());
    run.put("sources", sources.cited((String) run.get("answer")));
    return run;
  }

  private Map<String, Object> proposal(UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    var row =
        db
            .sql(
                "select p.* from agent_proposal p join agent_run r on r.id=p.run_id where p.id=? and r.username=? and r.state='DONE' for update of p")
            .params(id, a.getName())
            .query()
            .listOfRows()
            .stream()
            .findFirst()
            .orElseThrow(CaseRules::missing);
    if (!row.get("state").equals("OPEN")) conflict("Đề xuất đã được xử lý.");
    return row;
  }

  /** Nội dung cán bộ đã sửa đi qua đúng thao tác hồ sơ thông thường, dưới tên và quyền của họ. */
  @PostMapping("/de-xuat/{id}/dung")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void use(@PathVariable UUID id, @Valid @RequestBody Use input, Authentication a) {
    var row = proposal(id, a);
    UUID caseId = (UUID) row.get("case_id");
    String body = input.body().strip();
    if (row.get("kind").equals("NOTE")) cases.addNote(caseId, new CaseApi.Text(body), a);
    else {
      if (input.version() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
      cases.move(caseId, new CaseApi.Move("WAITING", body, input.version()), a);
    }
    db.sql("update agent_proposal set state='USED',final_body=?,decided_at=now() where id=?")
        .params(body, id)
        .update();
  }

  @PostMapping("/de-xuat/{id}/bo")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void dismiss(@PathVariable UUID id, Authentication a) {
    proposal(id, a);
    db.sql("update agent_proposal set state='DISMISSED',decided_at=now() where id=?")
        .param(id)
        .update();
  }
}
