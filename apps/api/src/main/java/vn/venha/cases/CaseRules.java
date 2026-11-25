package vn.venha.cases;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class CaseRules {
  private final JdbcClient db;

  public CaseRules(JdbcClient db) {
    this.db = db;
  }

  public static boolean role(Authentication a, String role) {
    return a.getAuthorities().stream().anyMatch(r -> r.getAuthority().equals("ROLE_" + role));
  }

  public static void require(boolean condition) {
    if (!condition) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  }

  public static ResponseStatusException missing() {
    return new ResponseStatusException(HttpStatus.NOT_FOUND);
  }

  public static void conflict(String message) {
    throw new ResponseStatusException(HttpStatus.CONFLICT, message);
  }

  public void access(UUID id, Authentication a) {
    boolean found =
        db.sql(
                """
            select exists(select 1 from case_file c where c.id=? and
              (? or c.owner=? or exists(select 1 from tracking_grant g where g.case_id=c.id
              and g.username=? and g.state='GRANTED')))
            """)
            .params(id, role(a, "OFFICER"), a.getName(), a.getName())
            .query(Boolean.class)
            .single();
    if (!found) throw missing();
  }
}
