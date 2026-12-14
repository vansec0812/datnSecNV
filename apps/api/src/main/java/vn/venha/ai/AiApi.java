package vn.venha.ai;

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

@RestController
@RequestMapping("/api/ho-so/{caseId}/ai")
public class AiApi {
  private final JdbcClient db;
  private final CaseRules rules;

  public AiApi(JdbcClient db, CaseRules rules) {
    this.db = db;
    this.rules = rules;
  }

  public record Input(
      @NotBlank String kind, @Size(max = 2000) String excerpt, UUID file, boolean permitted) {}

  public record Review(@NotBlank @Size(max = 6000) String note) {}

  @GetMapping
  List<Map<String, Object>> list(@PathVariable UUID caseId, Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(caseId, a);
    return db.sql(
            "select id,kind,state,result_json,review_note,created_at from ai_job where case_id=? order by created_at desc")
        .param(caseId)
        .query()
        .listOfRows();
  }

  @PostMapping
  @ResponseStatus(HttpStatus.ACCEPTED)
  @Transactional
  Map<String, UUID> start(
      @PathVariable UUID caseId, @Valid @RequestBody Input input, Authentication a) {
    require(role(a, "OFFICER") && input.permitted());
    rules.access(caseId, a);
    if (input.kind().equals("OCR")) {
      if (input.file() == null
          || !db.sql(
                  "select exists(select 1 from attachment where id=? and case_id=? and content_type in ('image/jpeg','image/png'))")
              .params(input.file(), caseId)
              .query(Boolean.class)
              .single()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    } else if (input.kind().equals("RANK")
        && input.excerpt() != null
        && !input.excerpt().isBlank()) {
      db.sql(
              "insert into ai_excerpt(case_id,excerpt,updated_by) values(?,?,?) on conflict(case_id) do update set excerpt=excluded.excerpt,updated_by=excluded.updated_by")
          .params(caseId, input.excerpt(), a.getName())
          .update();
    } else throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    var id = UUID.randomUUID();
    db.sql(
            "insert into ai_job(id,case_id,requested_by,kind,source_file,input_text,state) values(?,?,?,?,?,?,'QUEUED')")
        .params(
            id,
            caseId,
            a.getName(),
            input.kind(),
            input.kind().equals("OCR") ? input.file() : null,
            input.kind().equals("RANK") ? input.excerpt() : null)
        .update();
    return Map.of("id", id);
  }

  @PostMapping("/{id}/duyet")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void review(
      @PathVariable UUID caseId,
      @PathVariable UUID id,
      @Valid @RequestBody Review input,
      Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(caseId, a);
    if (db.sql(
                "update ai_job set state='REVIEWED',review_note=?,reviewed_by=? where id=? and case_id=? and state='DRAFT'")
            .params(input.note(), a.getName(), id, caseId)
            .update()
        != 1) conflict("Chỉ duyệt bản nháp đã xử lý.");
  }
}
