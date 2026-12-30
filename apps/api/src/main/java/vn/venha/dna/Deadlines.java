package vn.venha.dna;

import java.time.*;

/** Hạn theo ngày làm việc, chỉ trừ thứ Bảy và Chủ nhật. Chưa trừ ngày lễ và ngày nghỉ bù. */
final class Deadlines {
  static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

  private Deadlines() {}

  /** Bắt đầu tính từ ngày liền sau, hết hạn vào cuối ngày làm việc cuối cùng. */
  static Instant after(Instant start, int workingDays) {
    LocalDate day = start.atZone(ZONE).toLocalDate();
    for (int left = workingDays; left > 0; ) {
      day = day.plusDays(1);
      if (day.getDayOfWeek() != DayOfWeek.SATURDAY && day.getDayOfWeek() != DayOfWeek.SUNDAY)
        left--;
    }
    return day.plusDays(1).atStartOfDay(ZONE).toInstant().minusSeconds(1);
  }

  /** MATCHED: đơn vị giám định kết luận. ROUTING: Sở Nội vụ nơi quản lý mộ đối chiếu. */
  static Instant of(String state, Instant entered) {
    return state.equals("MATCHED") || state.equals("ROUTING") ? after(entered, 5) : null;
  }
}
