package vn.venha.desk;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Trả lý do do ứng dụng viết sẵn. Lỗi hệ thống vẫn không lộ chi tiết. */
@RestControllerAdvice
class ErrorBody {
  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<Map<String, String>> explain(ResponseStatusException e) {
    String reason = e.getReason();
    return ResponseEntity.status(e.getStatusCode())
        .body(reason == null ? Map.of() : Map.of("message", reason));
  }
}
