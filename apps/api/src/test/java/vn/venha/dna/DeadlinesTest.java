package vn.venha.dna;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.Set;
import org.junit.jupiter.api.Test;

class DeadlinesTest {
  private static final Set<LocalDate> NONE = Set.of();

  @Test
  void skipsWeekendsInVietnamTime() {
    // Thứ Năm 07/01/2027, 23:30 giờ Việt Nam.
    var start = Instant.parse("2027-01-07T16:30:00Z");
    assertEquals(Instant.parse("2027-01-14T16:59:59Z"), Deadlines.after(start, 5, NONE));
    assertEquals(Instant.parse("2027-01-08T16:59:59Z"), Deadlines.after(start, 1, NONE));
  }

  @Test
  void weekendStartCountsFromMonday() {
    assertEquals(
        Instant.parse("2027-01-11T16:59:59Z"),
        Deadlines.after(Instant.parse("2027-01-09T03:00:00Z"), 1, NONE));
  }

  @Test
  void skipsTheTetHoliday() {
    // Thứ Ba 02/02/2027. Nghỉ Tết từ 04/02 đến 10/02, ngày làm việc thứ ba là 12/02.
    var tet =
        Set.of(
            LocalDate.of(2027, 2, 4),
            LocalDate.of(2027, 2, 5),
            LocalDate.of(2027, 2, 8),
            LocalDate.of(2027, 2, 9),
            LocalDate.of(2027, 2, 10));
    var start = Instant.parse("2027-02-02T02:00:00Z");
    assertEquals(Instant.parse("2027-02-12T16:59:59Z"), Deadlines.after(start, 3, tet));
    assertEquals(Instant.parse("2027-02-05T16:59:59Z"), Deadlines.after(start, 3, NONE));
  }

  @Test
  void onlyTimedStatesHaveDeadline() {
    var now = Instant.now();
    assertNull(Deadlines.of("PROCESSING", now, null, false, NONE));
    assertEquals(3, Deadlines.of("PROCESSING", now, now, false, NONE).days());
    assertNull(Deadlines.of("PROCESSING", now, now, true, NONE));
    assertEquals(5, Deadlines.of("ROUTING", now, null, false, NONE).days());
    assertNull(Deadlines.of("VERIFIED", now, now, false, NONE));
  }
}
