package vn.venha.desk;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Hộp việc và nhật ký truy cập. Chỉ ghi mã, không chép nội dung hồ sơ. */
@Component
public class Desk {
  private final JdbcClient db;

  public Desk(JdbcClient db) {
    this.db = db;
  }

  public void notify(String username, String title, String link) {
    if (username == null) return;
    db.sql("insert into notification(username,title,link) values(?,?,?)")
        .params(username, title, link)
        .update();
  }

  public void notifyOfficers(String except, String title, String link) {
    List<String> names =
        db.sql("select username from account where role='OFFICER' and active and username<>?")
            .param(except == null ? "" : except)
            .query(String.class)
            .list();
    for (String name : names) notify(name, title, link);
  }

  /** Lượt mở lặp trong mười phút chỉ ghi một lần để nhật ký còn đọc được. */
  public void log(String actor, String action, String type, Object id) {
    db.sql(
            """
            insert into access_log(actor,action,object_type,object_id) select ?,?,?,?
            where not exists(select 1 from access_log where actor=? and action=? and object_type=?
              and object_id=? and occurred_at>now()-interval '10 minutes')
            """)
        .params(actor, action, type, id.toString(), actor, action, type, id.toString())
        .update();
  }
}
