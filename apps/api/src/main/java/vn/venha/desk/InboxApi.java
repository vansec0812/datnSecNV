package vn.venha.desk;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/hop-viec")
public class InboxApi {
  private final JdbcClient db;

  public InboxApi(JdbcClient db) {
    this.db = db;
  }

  @GetMapping
  Map<String, Object> list(Authentication a) {
    var items =
        db.sql(
                "select id,title,link,created_at,read_at from notification where username=? order by id desc limit 50")
            .param(a.getName())
            .query()
            .listOfRows();
    int unread =
        db.sql("select count(*) from notification where username=? and read_at is null")
            .param(a.getName())
            .query(Integer.class)
            .single();
    return Map.of("unread", unread, "items", items);
  }

  @PostMapping("/da-xem")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void read(@RequestParam(required = false) Long id, Authentication a) {
    db.sql(
            "update notification set read_at=now() where username=? and read_at is null and (cast(? as bigint) is null or id=?)")
        .params(Arrays.asList(a.getName(), id, id))
        .update();
  }
}
