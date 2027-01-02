package vn.venha.admin;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.venha.desk.Desk;

/** Quản trị kỹ thuật chỉ quản lý tài khoản và xem nhật ký, không đọc nội dung hồ sơ. */
@RestController
@RequestMapping("/api/quan-tri")
public class AdminApi {
  private final JdbcClient db;
  private final BCryptPasswordEncoder encoder;
  private final Desk desk;

  public AdminApi(JdbcClient db, BCryptPasswordEncoder encoder, Desk desk) {
    this.db = db;
    this.encoder = encoder;
    this.desk = desk;
  }

  public record NewAccount(
      @NotNull @Pattern(regexp = "[a-z0-9]{4,30}") String username,
      @NotBlank @Size(max = 80) String name,
      @NotNull @Pattern(regexp = "REPORTER|OFFICER|FAMILY|VOLUNTEER|RESTORER") String role,
      @NotNull @Size(min = 12, max = 72) String password) {}

  public record State(@NotNull Boolean active) {}

  @GetMapping("/tai-khoan")
  List<Map<String, Object>> accounts(Authentication a) {
    require(role(a, "ADMIN"));
    return db.sql(
            """
            select username,display_name,role,active,
              (select count(*) from case_file c where c.assigned_to=account.username and c.status<>'CLOSED') as open_cases
            from account order by role,username
            """)
        .query()
        .listOfRows();
  }

  @PostMapping("/tai-khoan")
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  void create(@Valid @RequestBody NewAccount input, Authentication a) {
    require(role(a, "ADMIN"));
    vn.venha.auth.SecurityConfig.checkPassword(input.password());
    int added =
        db.sql(
                "insert into account(username,display_name,role,password_hash) values(?,?,?,?) on conflict do nothing")
            .params(
                input.username(),
                input.name().strip(),
                input.role(),
                encoder.encode(input.password()))
            .update();
    if (added == 0) conflict("Tên đăng nhập đã được dùng.");
    desk.log(a.getName(), "ACCOUNT_CREATE", "ACCOUNT", input.username());
  }

  @PostMapping("/tai-khoan/{username}")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void state(@PathVariable String username, @Valid @RequestBody State input, Authentication a) {
    require(role(a, "ADMIN"));
    if (username.equals(a.getName())) conflict("Không thể tự khóa tài khoản đang dùng.");
    if (db.sql("update account set active=? where username=? and role<>'ADMIN'")
            .params(input.active(), username)
            .update()
        == 0) throw missing();
    db.sql("insert into access_log(actor,action,object_type,object_id) values(?,?,'ACCOUNT',?)")
        .params(a.getName(), input.active() ? "ACCOUNT_UNLOCK" : "ACCOUNT_LOCK", username)
        .update();
  }

  public record Holiday(
      @NotNull LocalDate day,
      @NotBlank @Size(max = 140) String name,
      @NotBlank @Size(max = 300) String source) {}

  /** Ngày nghỉ dùng khi tính hạn theo ngày làm việc. */
  @GetMapping("/ngay-nghi")
  List<Map<String, Object>> holidays(Authentication a) {
    require(role(a, "ADMIN"));
    return db.sql("select day::text as day,name,source from holiday order by day")
        .query()
        .listOfRows();
  }

  @PostMapping("/ngay-nghi")
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  void addHoliday(@Valid @RequestBody Holiday input, Authentication a) {
    require(role(a, "ADMIN"));
    if (db.sql(
                "insert into holiday(day,name,source,created_by) values(?,?,?,?) on conflict do nothing")
            .params(input.day(), input.name().strip(), input.source().strip(), a.getName())
            .update()
        == 0) conflict("Ngày này đã có trong lịch nghỉ.");
    logHoliday(a, "HOLIDAY_ADD", input.day());
  }

  @DeleteMapping("/ngay-nghi/{day}")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void removeHoliday(@PathVariable LocalDate day, Authentication a) {
    require(role(a, "ADMIN"));
    if (db.sql("delete from holiday where day=?").param(day).update() == 0) throw missing();
    logHoliday(a, "HOLIDAY_REMOVE", day);
  }

  private void logHoliday(Authentication a, String action, LocalDate day) {
    db.sql("insert into access_log(actor,action,object_type,object_id) values(?,?,'HOLIDAY',?)")
        .params(a.getName(), action, day.toString())
        .update();
  }

  @GetMapping("/nhat-ky")
  List<Map<String, Object>> log(Authentication a) {
    require(role(a, "ADMIN"));
    return db.sql(
            "select id,actor,action,object_type,object_id,occurred_at from access_log order by id desc limit 200")
        .query()
        .listOfRows();
  }
}
