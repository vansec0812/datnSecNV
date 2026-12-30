package vn.venha.auth;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class DemoAccounts implements CommandLineRunner {
  private final Environment env;
  private final JdbcClient db;
  private final BCryptPasswordEncoder encoder;

  DemoAccounts(Environment env, JdbcClient db, BCryptPasswordEncoder encoder) {
    this.env = env;
    this.db = db;
    this.encoder = encoder;
  }

  public void run(String... args) {
    register("nguoidan", "Người cung cấp tin", "REPORTER", "REPORTER_PASSWORD");
    register("canbo", "Cán bộ tiếp nhận", "OFFICER", "OFFICER_PASSWORD");
    register("thannhan", "Đại diện gia đình", "FAMILY", "FAMILY_PASSWORD");
    register("giadinh2", "Đại diện gia đình thứ hai", "FAMILY", "SECOND_FAMILY_PASSWORD");
    register("nguoiduyet", "Cán bộ duyệt", "OFFICER", "REVIEWER_PASSWORD");
    register("tinhnguyen", "Tình nguyện viên", "VOLUNTEER", "VOLUNTEER_PASSWORD");
    register("phucdung", "Cộng tác viên phục dựng", "RESTORER", "RESTORER_PASSWORD");
    register("quantri", "Quản trị kỹ thuật", "ADMIN", "ADMIN_PASSWORD");
  }

  private void register(String username, String name, String role, String key) {
    String password = env.getRequiredProperty(key);
    if (password.length() < 12) throw new IllegalStateException("Mật khẩu demo quá ngắn: " + key);
    db.sql(
            "insert into account(username,display_name,role,password_hash) values(?,?,?,?) on conflict do nothing")
        .params(username, name, role, encoder.encode(password))
        .update();
  }
}
