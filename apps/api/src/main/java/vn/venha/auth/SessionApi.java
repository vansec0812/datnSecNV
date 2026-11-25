package vn.venha.auth;

import java.security.Principal;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class SessionApi {
  private final JdbcClient sql;

  public SessionApi(JdbcClient sql) {
    this.sql = sql;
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
