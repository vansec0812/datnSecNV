package vn.venha.support;

import static vn.venha.cases.CaseRules.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;
import vn.venha.desk.Desk;

@RestController
@RequestMapping("/api/cong-viec")
public class SupportApi {
  private final JdbcClient db;
  private final CaseRules cases;
  private final Path directory;
  private final Desk desk;

  public SupportApi(
      JdbcClient db, CaseRules cases, Desk desk, @Value("${FILE_ROOT:/data/files}") String root) {
    this.db = db;
    this.cases = cases;
    this.desk = desk;
    this.directory = Path.of(root, "cong-viec");
  }

  public record Create(
      @NotBlank String kind,
      UUID caseId,
      @NotBlank @Size(max = 140) String title,
      @NotBlank @Size(max = 2000) String instructions,
      @NotBlank String assignee) {}

  private Map<String, Object> job(UUID id, boolean lock) {
    return db
        .sql("select * from support_job where id=?" + (lock ? " for update" : ""))
        .param(id)
        .query()
        .listOfRows()
        .stream()
        .findFirst()
        .orElseThrow(CaseRules::missing);
  }

  private void access(Map<String, Object> job, Authentication a) {
    if (a.getName().equals(job.get("assignee")) && "DRAFT".equals(job.get("state")))
      throw missing();
    if (!a.getName().equals(job.get("owner_name"))
        && !a.getName().equals(job.get("assignee"))
        && !(role(a, "OFFICER") && "VOLUNTEER".equals(job.get("kind")))) throw missing();
  }

  @GetMapping("/nhan-su")
  List<Map<String, Object>> staff(@RequestParam String kind, Authentication a) {
    require(
        ("PHOTO".equals(kind) && role(a, "FAMILY"))
            || ("VOLUNTEER".equals(kind) && role(a, "OFFICER")));
    return db.sql(
            "select username,display_name from account where role=? and active order by username")
        .param("PHOTO".equals(kind) ? "RESTORER" : "VOLUNTEER")
        .query()
        .listOfRows();
  }

  @GetMapping
  List<Map<String, Object>> list(Authentication a) {
    return db.sql(
            """
     select id,title,kind,state,version,assignee from support_job
     where owner_name=? or (assignee=? and state<>'DRAFT') or (? and kind='VOLUNTEER') order by created_at desc
     """)
        .params(a.getName(), a.getName(), role(a, "OFFICER"))
        .query()
        .listOfRows();
  }

  @PostMapping
  @Transactional
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, UUID> create(@Valid @RequestBody Create input, Authentication a) {
    boolean photo = input.kind().equals("PHOTO");
    require(photo ? role(a, "FAMILY") : input.kind().equals("VOLUNTEER") && role(a, "OFFICER"));
    if (photo && input.caseId() != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    if (input.caseId() != null) cases.access(input.caseId(), a);
    if (!photo && input.caseId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    if (!photo
        && db.sql("select status='CLOSED' from case_file where id=? for share")
            .param(input.caseId())
            .query(Boolean.class)
            .single()) conflict("Hồ sơ đã đóng. Mở lại trước khi giao việc.");
    require(
        db.sql("select exists(select 1 from account where username=? and role=? and active)")
            .params(input.assignee(), photo ? "RESTORER" : "VOLUNTEER")
            .query(Boolean.class)
            .single());
    UUID id = UUID.randomUUID();
    db.sql(
            "insert into support_job(id,kind,case_id,owner_name,assignee,title,instructions,state) values(?,?,?,?,?,?,?,?)")
        .params(
            id,
            input.kind(),
            input.caseId(),
            a.getName(),
            input.assignee(),
            input.title(),
            input.instructions(),
            photo ? "DRAFT" : "ASSIGNED")
        .update();
    if (!photo) desk.notify(input.assignee(), "Bạn có nhiệm vụ mới", "/cong-viec?id=" + id);
    return Map.of("id", id);
  }

  @GetMapping("/{id}")
  Map<String, Object> detail(@PathVariable UUID id, Authentication a) {
    var row = new LinkedHashMap<>(job(id, false));
    access(row, a);
    if (a.getName().equals(row.get("assignee"))) {
      row.remove("case_id");
      row.remove("owner_name");
    }
    row.put(
        "events",
        db.sql(
                "select state,note,actor,occurred_at,file_id from support_event where job_id=? order by id")
            .param(id)
            .query()
            .listOfRows());
    if (a.getName().equals(row.get("assignee"))
        && Set.of("ASSIGNED", "DECLINED", "DELIVERED").contains(row.get("state")))
      row.put("files", List.of());
    else
      row.put(
          "files",
          db.sql(
                  "select id,original_name,version from support_file where job_id=? order by version")
              .param(id)
              .query()
              .listOfRows());
    return row;
  }

  @PostMapping("/{id}/actions")
  @Transactional
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void action(
      @PathVariable UUID id,
      @RequestParam String action,
      @RequestParam int version,
      @RequestParam @Size(max = 2000) String note,
      @RequestParam(defaultValue = "false") boolean consent,
      @RequestParam(required = false) MultipartFile file,
      @RequestParam(required = false) UUID selected,
      Authentication a)
      throws IOException {
    var row = job(id, true);
    access(row, a);
    if (!row.get("version").equals(version)) conflict("Đã có bản mới.");
    boolean photo = "PHOTO".equals(row.get("kind")),
        worker = a.getName().equals(row.get("assignee"));
    String from = (String) row.get("state");
    String next =
        switch (action) {
          case "SEND" -> !worker && photo && from.equals("DRAFT") ? "ASSIGNED" : null;
          case "ACCEPT" -> worker && from.equals("ASSIGNED") ? "ACTIVE" : null;
          case "DECLINE" -> worker && from.equals("ASSIGNED") ? "DECLINED" : null;
          case "SUBMIT" ->
              worker && Set.of("ACTIVE", "REVISION").contains(from) ? "SUBMITTED" : null;
          case "REVISE" -> !worker && from.equals("SUBMITTED") ? "REVISION" : null;
          case "APPROVE" -> !worker && from.equals("SUBMITTED") ? "APPROVED" : null;
          case "RECEIVE" -> !worker && photo && from.equals("APPROVED") ? "DELIVERED" : null;
          default -> null;
        };
    if (next == null) conflict("Thao tác không phù hợp.");
    if (action.equals("SEND")) {
      require(consent);
      note = "Đã xác nhận quyền chia sẻ ảnh mô phỏng. " + note;
    }
    if (note.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    UUID fileId = null;
    if (action.equals("SEND") || (photo && action.equals("SUBMIT"))) {
      if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    if (file != null && !file.isEmpty()) {
      require(action.equals("SEND") || action.equals("SUBMIT"));
      fileId = saveFile(id, file, version + 1);
    }
    if (photo && action.equals("APPROVE")) {
      if (selected == null
          || !db.sql(
                  "select exists(select 1 from support_event where job_id=? and file_id=? and state='SUBMITTED')")
              .params(id, selected)
              .query(Boolean.class)
              .single()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
      db.sql("update support_job set approved_file=? where id=?").params(selected, id).update();
      fileId = selected;
    }
    db.sql("update support_job set state=?,version=version+1 where id=?").params(next, id).update();
    db.sql("insert into support_event(job_id,actor,state,note,file_id) values(?,?,?,?,?)")
        .params(Arrays.asList(id, a.getName(), next, note, fileId))
        .update();
    desk.notify(
        (String) row.get(worker ? "owner_name" : "assignee"),
        "Công việc hỗ trợ có cập nhật mới",
        "/cong-viec?id=" + id);
  }

  private UUID saveFile(UUID jobId, MultipartFile file, int version) throws IOException {
    byte[] bytes = file.getBytes();
    String type;
    if (Arrays.equals(Arrays.copyOf(bytes, 8), new byte[] {-119, 80, 78, 71, 13, 10, 26, 10}))
      type = "image/png";
    else if (bytes.length > 3 && bytes[0] == -1 && bytes[1] == -40 && bytes[2] == -1)
      type = "image/jpeg";
    else throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    String name = Objects.toString(file.getOriginalFilename(), "anh").replace('\\', '/');
    name = name.substring(name.lastIndexOf('/') + 1);
    if (name.isBlank() || name.length() > 180 || name.chars().anyMatch(Character::isISOControl))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    var key = UUID.randomUUID();
    Files.createDirectories(directory);
    Path path = directory.resolve(key.toString());
    Files.write(path, bytes, StandardOpenOption.CREATE_NEW);
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            if (status == STATUS_ROLLED_BACK) {
              try {
                Files.deleteIfExists(path);
              } catch (IOException e) {
                throw new java.io.UncheckedIOException(e);
              }
            }
          }
        });
    db.sql(
            "insert into support_file(id,job_id,original_name,content_type,size_bytes,version) values(?,?,?,?,?,?)")
        .params(key, jobId, name, type, bytes.length, version)
        .update();
    return key;
  }

  @GetMapping("/{id}/tep/{key}")
  ResponseEntity<FileSystemResource> download(
      @PathVariable UUID id, @PathVariable UUID key, Authentication a) {
    var job = job(id, false);
    access(job, a);
    if (a.getName().equals(job.get("assignee"))
        && Set.of("ASSIGNED", "DECLINED", "DELIVERED").contains(job.get("state"))) throw missing();
    var row =
        db
            .sql("select original_name,content_type from support_file where id=? and job_id=?")
            .params(key, id)
            .query()
            .listOfRows()
            .stream()
            .findFirst()
            .orElseThrow(CaseRules::missing);
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename((String) row.get("original_name"), StandardCharsets.UTF_8)
                .build()
                .toString())
        .contentType(MediaType.parseMediaType((String) row.get("content_type")))
        .body(new FileSystemResource(directory.resolve(key.toString())));
  }
}
