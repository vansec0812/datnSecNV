package vn.venha.tracking;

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
@RequestMapping("/api/theo-doi")
public class TrackingApi {
  private final JdbcClient db;
  private final Desk desk;

  public TrackingApi(JdbcClient db, Desk desk) {
    this.db = db;
    this.desk = desk;
  }

  public record Request(
      @NotBlank @Size(max = 24) String code, @NotBlank @Size(max = 400) String reason) {}

  public record Decision(@NotBlank String state, @Size(max = 400) String note) {}

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.ACCEPTED)
  void request(@Valid @RequestBody Request input, Authentication a) {
    require(role(a, "FAMILY"));
    db.sql("select id from case_file where code=?")
        .param(input.code().trim().toUpperCase(Locale.ROOT))
        .query(UUID.class)
        .optional()
        .ifPresent(
            id -> {
              int changed =
                  db.sql(
                          """
                    insert into tracking_grant(case_id,username,state,reason) values(?,?,'REQUESTED',?)
                    on conflict(case_id,username) do update set state='REQUESTED',reason=excluded.reason
                    where tracking_grant.state in ('DENIED','REVOKED')
                    """)
                      .params(id, a.getName(), input.reason())
                      .update();
              if (changed == 1) {
                log(id, a.getName(), "REQUESTED", a.getName(), input.reason());
                desk.notifyOfficers(null, "Có đề nghị quyền theo dõi hồ sơ", "/theo-doi");
              }
            });
  }

  @GetMapping
  List<Map<String, Object>> list(Authentication a) {
    require(role(a, "OFFICER") || role(a, "FAMILY"));
    return db.sql(
            """
            select g.case_id,c.code,g.username,g.reason,g.state,
              (select display_name from account where username=g.username) as name,
              (select h.note from grant_history h where h.case_id=g.case_id and h.username=g.username
                order by h.id desc limit 1) as note
            from tracking_grant g
            join case_file c on c.id=g.case_id where ? or g.username=?
            order by (g.state='REQUESTED') desc,c.created_at desc,g.username
            """)
        .params(role(a, "OFFICER"), a.getName())
        .query()
        .listOfRows();
  }

  @PostMapping("/{id}/{username}")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void decide(
      @PathVariable UUID id,
      @PathVariable String username,
      @Valid @RequestBody Decision input,
      Authentication a) {
    require(role(a, "OFFICER"));
    String expected =
        switch (input.state()) {
          case "GRANTED", "DENIED" -> "REQUESTED";
          case "REVOKED" -> "GRANTED";
          default ->
              throw new org.springframework.web.server.ResponseStatusException(
                  HttpStatus.BAD_REQUEST);
        };
    int count =
        db.sql("update tracking_grant set state=? where case_id=? and username=? and state=?")
            .params(input.state(), id, username, expected)
            .update();
    if (count == 0) conflict("Yêu cầu đã thay đổi.");
    log(id, username, input.state(), a.getName(), input.note());
    desk.notify(username, "Đề nghị theo dõi hồ sơ đã được xử lý", "/theo-doi");
  }

  private void log(UUID id, String username, String state, String actor, String note) {
    db.sql("insert into grant_history(case_id,username,state,actor,note) values(?,?,?,?,?)")
        .params(Arrays.asList(id, username, state, actor, note))
        .update();
  }
}
