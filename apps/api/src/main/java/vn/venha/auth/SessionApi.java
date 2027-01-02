package vn.venha.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.venha.cases.CaseRules;

@RestController
@RequestMapping("/api")
public class SessionApi {
  private final JdbcClient sql;
  private final BCryptPasswordEncoder encoder;

  public SessionApi(JdbcClient sql, BCryptPasswordEncoder encoder) {
    this.sql = sql;
    this.encoder = encoder;
  }

  public record Password(
      @NotBlank @Size(max = 200) String current, @NotNull @Size(min = 12, max = 72) String next) {}

  /** Đổi xong thì mọi phiên cũ hết hiệu lực, kể cả phiên đang dùng. */
  @PostMapping("/toi/mat-khau")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void password(@Valid @RequestBody Password input, Principal principal) {
    String me = principal.getName();
    String hash =
        sql.sql("select password_hash from account where username=? for update")
            .param(me)
            .query(String.class)
            .single();
    if (!encoder.matches(input.current(), hash)) CaseRules.conflict("Mật khẩu hiện tại chưa đúng.");
    if (input.current().equals(input.next()))
      CaseRules.conflict("Mật khẩu mới phải khác mật khẩu hiện tại.");
    SecurityConfig.checkPassword(input.next());
    sql.sql("update account set password_hash=?,password_changed_at=? where username=?")
        .params(encoder.encode(input.next()), java.sql.Timestamp.from(java.time.Instant.now()), me)
        .update();
    sql.sql(
            "insert into access_log(actor,action,object_type,object_id) values(?,'PASSWORD_CHANGE','ACCOUNT',?)")
        .params(me, me)
        .update();
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("header", token.getHeaderName(), "token", token.getToken());
  }

  @GetMapping("/me")
  Map<String, Object> me(Principal principal) {
    return sql.sql("select username,display_name as name,role from account where username=?")
        .param(principal.getName())
        .query()
        .singleRow();
  }
}
