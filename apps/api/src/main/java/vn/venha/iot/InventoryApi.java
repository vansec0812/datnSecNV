package vn.venha.iot;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.ByteArrayInputStream;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.desk.Desk;

@RestController
@RequestMapping("/api/kiem-ke")
public class InventoryApi {
  private final JdbcClient db;
  private final Desk desk;

  public InventoryApi(JdbcClient db, Desk desk) {
    this.db = db;
    this.desk = desk;
  }

  public record Assignment(boolean volunteer, String area, String assignee) {}

  public record Scan(
      @NotNull UUID id,
      @NotNull @Pattern(regexp = "[A-Z][0-9]{2}") String position,
      @NotNull @Pattern(regexp = "DEMO|EXTRA|CAMERA|FILE") String source,
      @NotNull @Min(0) @Max(1000000) Integer sharpness,
      @NotBlank @Size(max = 60000) String jpeg,
      @Pattern(regexp = "QR|HOG_MLP_V1") String detection,
      Double score) {
    boolean visual() {
      return "HOG_MLP_V1".equals(detection);
    }
  }

  public record Decision(
      @NotNull UUID event, @NotNull Boolean approve, @Size(max = 1200) String inscription) {}

  private boolean officer(Authentication a) {
    boolean staff = role(a, "OFFICER");
    require(staff || role(a, "VOLUNTEER"));
    return staff;
  }

  @PostMapping
  public Map<String, UUID> create(Authentication a, @RequestBody Assignment input) {
    require(officer(a));
    String area = input.area() == null ? "A" : input.area();
    if (positions(area).isEmpty())
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa có sơ đồ của khu này.");
    String assignee = a.getName();
    if (input.volunteer()) {
      assignee = input.assignee() == null ? "tinhnguyen" : input.assignee();
      require(
          db.sql(
                  "select exists(select 1 from account where username=? and role='VOLUNTEER' and active)")
              .param(assignee)
              .query(Boolean.class)
              .single());
    }
    UUID run = UUID.randomUUID();
    db.sql("insert into inventory_run(id,owner,assignee,area) values(?,?,?,?)")
        .params(run, a.getName(), assignee, area)
        .update();
    if (input.volunteer()) desk.notify(assignee, "Bạn được giao kiểm kê khu " + area, "/kiem-ke");
    return Map.of("id", run);
  }

  private List<String> positions(String area) {
    return db.sql("select code from cemetery_position where area=? order by code")
        .param(area)
        .query(String.class)
        .list();
  }

  @GetMapping("/khu")
  public List<Map<String, Object>> areas(Authentication a) {
    officer(a);
    return db.sql(
            """
            select t.code,t.name,m.name as cemetery,m.province,
              (select count(*) from cemetery_position p where p.area=t.code) as positions
            from cemetery_area t join cemetery m on m.code=t.cemetery order by t.code
            """)
        .query()
        .listOfRows();
  }

  @GetMapping
  public List<Map<String, Object>> list(Authentication a) {
    officer(a);
    return db.sql(
            "select * from inventory_run where owner=? or assignee=? order by created_at desc")
        .params(a.getName(), a.getName())
        .query()
        .listOfRows();
  }

  private Map<String, Object> access(Authentication a, UUID id, boolean edit) {
    officer(a);
    var run =
        db.sql(
                "select *,coalesce(heartbeat>now()-interval '12 seconds',false) as online from inventory_run where id=? and (owner=? or assignee=?)"
                    + (edit ? " for update" : ""))
            .params(id, a.getName(), a.getName())
            .query()
            .listOfRows();
    if (run.isEmpty()) throw missing();
    var row = run.getFirst();
    if (edit && row.get("closed_at") != null) conflict("Phiên đã đóng");
    return row;
  }

  @GetMapping("/{id}")
  public Map<String, Object> get(Authentication a, @PathVariable UUID id) {
    var run = access(a, id, false);
    var slots =
        db.sql("select * from inventory_slot where run_id=? order by position")
            .param(id)
            .query()
            .listOfRows();
    var events =
        db.sql("select * from inventory_event where run_id=? order by received_at desc")
            .param(id)
            .query()
            .listOfRows();
    return Map.of(
        "run",
        run,
        "slots",
        slots,
        "events",
        events,
        "positions",
        positions((String) run.get("area")));
  }

  private Map<String, Object> operator(Authentication a, UUID id) {
    var run = access(a, id, true);
    require(a.getName().equals(run.get("assignee")));
    db.sql("update inventory_run set heartbeat=now() where id=?").param(id).update();
    return run;
  }

  @Transactional
  @PostMapping("/{id}/ping")
  public void ping(Authentication a, @PathVariable UUID id) {
    operator(a, id);
  }

  private void validateCrop(Scan input) {
    boolean visual = input.visual();
    Double score = input.score();
    if (visual != (score != null)
        || (score != null && (!Double.isFinite(score) || score < 0 || score > 1))) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    try {
      byte[] bytes = Base64.getDecoder().decode(input.jpeg());
      try (var data = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
        var reader = ImageIO.getImageReadersByFormatName("JPEG").next();
        try {
          reader.setInput(data);
          if (reader.getWidth(0) == (visual ? 320 : 288)
              && reader.getHeight(0) == (visual ? 400 : 136)
              && reader.read(0) != null) return;
        } finally {
          reader.dispose();
        }
      }
    } catch (Exception invalid) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  }

  @Transactional
  @PostMapping("/{id}/scan")
  public void scan(Authentication a, @PathVariable UUID id, @Valid @RequestBody Scan input) {
    var run = operator(a, id);
    if (!positions((String) run.get("area")).contains(input.position()))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Vị trí không thuộc khu của phiên.");
    var previous =
        db.sql("select position from inventory_event where run_id=? and id=?")
            .params(id, input.id())
            .query(String.class)
            .optional();
    if (previous.isPresent()) {
      if (!previous.get().equals(input.position())) conflict("Mã lượt đã dùng");
      return;
    }
    validateCrop(input);
    var state =
        db.sql("select state from inventory_slot where run_id=? and position=?")
            .params(id, input.position())
            .query(String.class)
            .optional()
            .orElse("EMPTY");
    boolean duplicate = !Set.of("EMPTY", "BLUR", "RETAKE").contains(state);
    boolean blur = input.sharpness() < 80;
    String outcome = duplicate ? "DUPLICATE" : blur ? "BLUR" : "CLEAR";
    db.sql(
            "insert into inventory_event(run_id,id,position,actor,source,sharpness,outcome,detection,detector_score) values(?,?,?,?,?,?,?,?,?)")
        .params(
            id,
            input.id(),
            input.position(),
            a.getName(),
            input.source(),
            input.sharpness(),
            outcome,
            input.visual() ? "HOG_MLP_V1" : "QR",
            input.score())
        .update();
    if (!duplicate)
      db.sql(
              """
      insert into inventory_slot(run_id,position,event_id,jpeg,state) values(?,?,?,?,?)
      on conflict(run_id,position) do update set event_id=excluded.event_id,jpeg=excluded.jpeg,
        state=excluded.state,ocr=null,model=null
      """)
          .params(id, input.position(), input.id(), input.jpeg(), blur ? "BLUR" : "PENDING")
          .update();
  }

  private Map<String, Object> owner(Authentication a, UUID id) {
    var run = access(a, id, true);
    require(officer(a) && a.getName().equals(run.get("owner")));
    return run;
  }

  @Transactional
  @PostMapping("/{id}/review")
  public void review(Authentication a, @PathVariable UUID id, @Valid @RequestBody Decision input) {
    var run = owner(a, id);
    String state = input.approve() ? "APPROVED" : "RETAKE";
    int changed =
        db.sql("update inventory_slot set state=? where run_id=? and event_id=? and state='REVIEW'")
            .params(state, id, input.event())
            .update();
    if (changed != 1) conflict("Cần kiểm tra lại ảnh hiện hành");
    String text = input.inscription() == null ? "" : input.inscription().strip();
    if (text.indexOf(0) >= 0 || !input.approve() && !text.isEmpty()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    int reviewed =
        db.sql(
                "update inventory_event set decision=?,reviewed_by=?,reviewed_at=now(),inscription=nullif(?, '') where run_id=? and id=? and (detection='HOG_MLP_V1' or ?='')")
            .params(state, a.getName(), text, id, input.event(), text)
            .update();
    if (reviewed != 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    if (!input.approve() && !run.get("assignee").equals(a.getName()))
      desk.notify((String) run.get("assignee"), "Có ảnh kiểm kê cần quét lại", "/kiem-ke");
  }

  @Transactional
  @PostMapping("/{id}/close")
  public void close(Authentication a, @PathVariable UUID id) {
    var run = owner(a, id);
    if (db.sql("select count(*) from inventory_slot where run_id=? and state='APPROVED'")
            .param(id)
            .query(Integer.class)
            .single()
        != positions((String) run.get("area")).size())
      conflict("Chưa duyệt đủ các vị trí của khu.");
    db.sql("update inventory_run set closed_at=now() where id=?").param(id).update();
  }
}
