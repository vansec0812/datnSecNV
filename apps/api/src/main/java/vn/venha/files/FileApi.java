package vn.venha.files;

import static vn.venha.cases.CaseRules.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import vn.venha.cases.CaseRules;

@RestController
@RequestMapping("/api")
public class FileApi {
  private final JdbcClient db;
  private final CaseRules rules;
  private final Path root;

  public FileApi(
      JdbcClient db,
      CaseRules rules,
      @org.springframework.beans.factory.annotation.Value("${FILE_ROOT:/data/files}") String root) {
    this.db = db;
    this.rules = rules;
    this.root = Path.of(root);
  }

  @PostMapping("/ho-so/{id}/tep")
  @ResponseStatus(HttpStatus.CREATED)
  Map<String, UUID> upload(
      @PathVariable UUID id, @RequestParam MultipartFile file, Authentication a)
      throws IOException {
    rules.access(id, a);
    require(role(a, "OFFICER") || role(a, "REPORTER"));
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
              "insert into attachment(id,case_id,original_name,content_type,size_bytes,uploaded_by) values(?,?,?,?,?,?)")
          .params(key, id, name, type, bytes.length, a.getName())
          .update();
    } catch (RuntimeException e) {
      Files.deleteIfExists(destination);
      throw e;
    }
    return Map.of("id", key);
  }

  @PutMapping("/tep/{id}/chia-se")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void share(@PathVariable UUID id, @RequestParam boolean shared, Authentication a) {
    require(role(a, "OFFICER"));
    if (db.sql("update attachment set shared=? where id=?").params(shared, id).update() == 0)
      throw missing();
  }

  @GetMapping("/tep/{id}")
  ResponseEntity<FileSystemResource> download(@PathVariable UUID id, Authentication a) {
    var row =
        db
            .sql("select case_id,original_name,content_type,shared from attachment where id=?")
            .param(id)
            .query()
            .listOfRows()
            .stream()
            .findFirst()
            .orElseThrow(CaseRules::missing);
    rules.access((UUID) row.get("case_id"), a);
    if (role(a, "FAMILY") && !Boolean.TRUE.equals(row.get("shared"))) throw missing();
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename((String) row.get("original_name"), StandardCharsets.UTF_8)
                .build()
                .toString())
        .contentType(MediaType.parseMediaType((String) row.get("content_type")))
        .body(new FileSystemResource(root.resolve(id.toString())));
  }
}
