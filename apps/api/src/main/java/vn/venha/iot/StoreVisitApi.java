package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Sổ ra vào khu vực lưu trữ. Cửa mở khi không ai đăng ký thì trạm phát cảnh báo. */
@RestController
@RequestMapping("/api/iot/stations/{station}/ra-vao")
public class StoreVisitApi {
  private final JdbcClient db;

  public StoreVisitApi(JdbcClient db) {
    this.db = db;
  }

  public record Visit(@NotBlank @Size(max = 400) String purpose) {}

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  public void enter(
      @PathVariable String station, @Valid @RequestBody Visit input, Authentication a) {
    require(role(a, "OFFICER"));
    String kind =
        db.sql("select kind from preservation_station where code=?")
            .param(station)
            .query(String.class)
            .optional()
            .orElseThrow(vn.venha.cases.CaseRules::missing);
    if (!kind.equals("STORAGE"))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sổ ra vào chỉ dùng cho kho lưu.");
    if (db.sql(
                "insert into store_visit(id,station,actor,purpose) values(?,?,?,?) on conflict do nothing")
            .params(UUID.randomUUID(), station, a.getName(), input.purpose().strip())
            .update()
        == 0) conflict("Bạn đang có một lượt vào kho chưa kết thúc.");
  }

  @PostMapping("/ket-thuc")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void leave(@PathVariable String station, Authentication a) {
    require(role(a, "OFFICER"));
    if (db.sql(
                "update store_visit set ended_at=now() where station=? and actor=? and ended_at is null")
            .params(station, a.getName())
            .update()
        == 0) conflict("Bạn không có lượt vào kho nào đang mở.");
  }
}
