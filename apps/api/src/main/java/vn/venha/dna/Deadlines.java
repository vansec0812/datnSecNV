package vn.venha.dna;

import java.time.*;
import java.util.Set;

/** Hạn theo ngày làm việc, trừ thứ Bảy, Chủ nhật và các ngày nghỉ do quản trị khai báo. */
final class Deadlines {
  static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

  record Due(Instant at, int days, String basis) {}

  private Deadlines() {}

  /** Bắt đầu tính từ ngày liền sau, hết hạn vào cuối ngày làm việc cuối cùng. */
  static Instant after(Instant start, int workingDays, Set<LocalDate> holidays) {
    LocalDate day = start.atZone(ZONE).toLocalDate();
    for (int left = workingDays; left > 0; ) {
      day = day.plusDays(1);
      if (day.getDayOfWeek() != DayOfWeek.SATURDAY
          && day.getDayOfWeek() != DayOfWeek.SUNDAY
          && !holidays.contains(day)) left--;
    }
    return day.plusDays(1).atStartOfDay(ZONE).toInstant().minusSeconds(1);
  }

  /**
   * MATCHED: đơn vị giám định kết luận. ROUTING: Sở Nội vụ nơi quản lý mộ đối chiếu. PROCESSING:
   * chỉ có hạn khi đã có kết quả hài cốt mà chưa gửi sang đơn vị quản lý dữ liệu thân nhân.
   */
  static Due of(
      String state, Instant entered, Instant remains, boolean sent, Set<LocalDate> holidays) {
    return switch (state) {
      case "MATCHED" ->
          entered == null
              ? null
              : new Due(after(entered, 5, holidays), 5, "Thông tư 205/2026/TT-BQP, Điều 23");
      case "ROUTING" ->
          entered == null
              ? null
              : new Due(after(entered, 5, holidays), 5, "Quyết định 51/QĐ-BCĐQG");
      case "PROCESSING" ->
          remains == null || sent
              ? null
              : new Due(after(remains, 3, holidays), 3, "Thông tư 205/2026/TT-BQP, Điều 23");
      default -> null;
    };
  }
}
