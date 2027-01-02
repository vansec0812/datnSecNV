package vn.venha.files;

import static vn.venha.cases.CaseRules.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;
import vn.venha.desk.Desk;

@RestController
@RequestMapping("/api")
public class FileApi {
  private final JdbcClient db;
  private final CaseRules rules;
  private final Path root;
  private final Desk desk;

  public FileApi(
      JdbcClient db,
      CaseRules rules,
      Desk desk,
      @org.springframework.beans.factory.annotation.Value("${FILE_ROOT:/data/files}") String root) {
    this.db = db;
    this.rules = rules;
    this.desk = desk;
    this.root = Path.of(root);
  }

  @PostMapping("/ho-so/{id}/tep")
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, UUID> upload(
      @PathVariable UUID id, @RequestParam MultipartFile file, Authentication a)
      throws IOException {
    rules.access(id, a);
    require(role(a, "OFFICER") || role(a, "REPORTER"));
    if (db.sql("select status='CLOSED' from case_file where id=?")
        .param(id)
        .query(Boolean.class)
        .single()) conflict("Hồ sơ đã đóng. Mở lại trước khi thêm tư liệu.");
    byte[] bytes = file.getBytes();
    String type;
    if (Arrays.equals(Arrays.copyOf(bytes, 8), new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10}))
      type = "image/png";
    else if (bytes.length > 3
        && bytes[0] == (byte) 255
        && bytes[1] == (byte) 216
        && bytes[2] == (byte) 255) type = "image/jpeg";
    else if (new String(bytes, 0, Math.min(bytes.length, 5), StandardCharsets.US_ASCII)
        .equals("%PDF-")) type = "application/pdf";
    else throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    String name =
        org.springframework.util.StringUtils.getFilename(
            Objects.toString(file.getOriginalFilename(), "tu-lieu").replace('\\', '/'));
    if (name == null
        || name.isBlank()
        || name.length() > 180
        || name.chars().anyMatch(Character::isISOControl))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    UUID key = UUID.randomUUID();
    Path destination = root.resolve(key.toString());
    Files.write(destination, bytes, StandardOpenOption.CREATE_NEW);
    try {
      db.sql(
              "insert into attachment(id,case_id,original_name,content_type,size_bytes,uploaded_by,sha256) values(?,?,?,?,?,?,?)")
          .params(key, id, name, type, bytes.length, a.getName(), sha256(bytes))
          .update();
    } catch (RuntimeException e) {
      Files.deleteIfExists(destination);
      throw e;
    }
    return Map.of("id", key);
  }

  private static String sha256(byte[] bytes) {
    try {
      return HexFormat.of()
          .formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  @PutMapping("/tep/{id}/chia-se")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void share(@PathVariable UUID id, @RequestParam boolean shared, Authentication a) {
    require(role(a, "OFFICER"));
    if (db.sql("update attachment set shared=? where id=?").params(shared, id).update() == 0)
      throw missing();
    db.sql("insert into access_log(actor,action,object_type,object_id) values(?,?,'FILE',?)")
        .params(a.getName(), shared ? "FILE_SHARE" : "FILE_UNSHARE", id.toString())
        .update();
  }

  @GetMapping("/tep/{id}")
  ResponseEntity<byte[]> download(@PathVariable UUID id, Authentication a) {
    var row =
        db
            .sql(
                "select case_id,original_name,content_type,shared,sha256 from attachment where id=?")
            .param(id)
            .query()
            .listOfRows()
            .stream()
            .findFirst()
            .orElseThrow(CaseRules::missing);
    rules.access((UUID) row.get("case_id"), a);
    if (role(a, "FAMILY") && !Boolean.TRUE.equals(row.get("shared"))) throw missing();
    byte[] bytes = read(id);
    String state = check(bytes, (String) row.get("sha256"));
    if (state.equals("MISSING") || state.equals("CHANGED")) {
      report(id, (UUID) row.get("case_id"), a);
      conflict("Tệp không còn khớp bản đã nhận nên không được tải. Cán bộ đã được báo.");
    }
    desk.log(a.getName(), "FILE_DOWNLOAD", "FILE", id);
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename((String) row.get("original_name"), StandardCharsets.UTF_8)
                .build()
                .toString())
        .contentType(MediaType.parseMediaType((String) row.get("content_type")))
        .body(bytes);
  }

  private byte[] read(UUID id) {
    try {
      return Files.readAllBytes(root.resolve(id.toString()));
    } catch (IOException e) {
      return null;
    }
  }

  /** UNKNOWN: tệp nhận trước khi hệ thống lưu mã SHA-256. */
  static String check(byte[] bytes, String expected) {
    if (bytes == null) return "MISSING";
    if (expected == null) return "UNKNOWN";
    return sha256(bytes).equals(expected.strip()) ? "OK" : "CHANGED";
  }

  private void report(UUID file, UUID caseId, Authentication a) {
    desk.log(a.getName(), "FILE_MISMATCH", "FILE", file);
    if (!desk.once("file:" + file)) return;
    var row =
        db.sql("select code,assigned_to from case_file where id=?")
            .param(caseId)
            .query()
            .singleRow();
    desk.notifyAssigned(
        (String) row.get("assigned_to"),
        "Hồ sơ " + row.get("code") + " có tệp không còn khớp bản đã nhận",
        "/ho-so/" + caseId);
  }

  /** So từng tệp gốc với mã SHA-256 ghi lúc nhận. */
  @GetMapping("/ho-so/{id}/toan-ven")
  List<Map<String, Object>> integrity(@PathVariable UUID id, Authentication a) {
    require(role(a, "OFFICER"));
    rules.access(id, a);
    var result = new ArrayList<Map<String, Object>>();
    for (var row :
        db.sql(
                "select id,original_name,sha256 from attachment where case_id=? order by original_name")
            .param(id)
            .query()
            .listOfRows()) {
      UUID file = (UUID) row.get("id");
      String state = check(read(file), (String) row.get("sha256"));
      if (state.equals("MISSING") || state.equals("CHANGED")) report(file, id, a);
      result.add(Map.of("id", file, "name", row.get("original_name"), "state", state));
    }
    return result;
  }
}
