package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;

/** Gắn ảnh bia đã duyệt vào hồ sơ như đầu mối cần xác minh, chỉ cán bộ nhìn thấy. */
@RestController
@RequestMapping("/api/ho-so/{caseId}/dau-moi")
public class EvidenceApi {
  private final JdbcClient db;
  private final CaseRules cases;

  public EvidenceApi(JdbcClient db, CaseRules cases) {
    this.db = db;
    this.cases = cases;
  }

  public record Link(
      @NotNull UUID run, @NotNull UUID event, @NotBlank @Size(max = 1000) String note) {}

  @GetMapping
  List<Map<String, Object>> list(@PathVariable UUID caseId, Authentication a) {
    require(role(a, "OFFICER"));
    cases.access(caseId, a);
    return db.sql(
            """
            select x.id,x.note,x.linked_by,x.linked_at,x.removed_by,x.removed_at,x.remove_reason,
              e.position,e.inscription,e.reviewed_by,e.reviewed_at,r.area,m.name as cemetery,s.jpeg
            from case_evidence x join inventory_event e on e.run_id=x.run_id and e.id=x.event_id
              join inventory_run r on r.id=x.run_id join cemetery_area t on t.code=r.area
              join cemetery m on m.code=t.cemetery
              left join inventory_slot s on s.run_id=x.run_id and s.event_id=x.event_id
            where x.case_id=? order by x.linked_at desc
            """)
        .param(caseId)
        .query()
        .listOfRows();
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  void link(@PathVariable UUID caseId, @Valid @RequestBody Link input, Authentication a) {
    require(role(a, "OFFICER"));
    cases.access(caseId, a);
    if (db.sql("select status='CLOSED' from case_file where id=?")
        .param(caseId)
        .query(Boolean.class)
        .single()) conflict("Hồ sơ đã đóng. Mở lại trước khi gắn đầu mối.");
    if (!db.sql(
            """
            select exists(select 1 from inventory_event e join inventory_run r on r.id=e.run_id
              where e.run_id=? and e.id=? and e.decision='APPROVED' and r.owner=?)
            """)
        .params(input.run(), input.event(), a.getName())
        .query(Boolean.class)
        .single())
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Chỉ gắn ảnh đã duyệt trong phiên do bạn tạo.");
    if (db.sql(
                "insert into case_evidence(id,case_id,run_id,event_id,note,linked_by) values(?,?,?,?,?,?) on conflict do nothing")
            .params(
                UUID.randomUUID(),
                caseId,
                input.run(),
                input.event(),
                input.note().strip(),
                a.getName())
            .update()
        == 0) conflict("Ảnh này đã gắn với hồ sơ.");
  }

  public record Removal(@NotBlank @Size(max = 1000) String reason) {}

  @PostMapping("/{id}/go")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void remove(
      @PathVariable UUID caseId,
      @PathVariable UUID id,
      @Valid @RequestBody Removal input,
      Authentication a) {
    require(role(a, "OFFICER"));
    cases.access(caseId, a);
    if (db.sql(
                "update case_evidence set removed_by=?,removed_at=now(),remove_reason=? where id=? and case_id=? and removed_at is null")
            .params(a.getName(), input.reason().strip(), id, caseId)
            .update()
        == 0) conflict("Đầu mối đã được gỡ.");
  }
}
