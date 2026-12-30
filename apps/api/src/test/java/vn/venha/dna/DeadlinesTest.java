package vn.venha.dna;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class DeadlinesTest {
  @Test
  void skipsWeekendsInVietnamTime() {
    // Thứ Năm 07/01/2027, 23:30 giờ Việt Nam.
    var start = Instant.parse("2027-01-07T16:30:00Z");
    assertEquals(Instant.parse("2027-01-14T16:59:59Z"), Deadlines.after(start, 5));
    assertEquals(Instant.parse("2027-01-08T16:59:59Z"), Deadlines.after(start, 1));
  }

  @Test
  void weekendStartCountsFromMonday() {
    assertEquals(
        Instant.parse("2027-01-11T16:59:59Z"),
        Deadlines.after(Instant.parse("2027-01-09T03:00:00Z"), 1));
  }

  @Test
  void onlyTimedStatesHaveDeadline() {
    assertNull(Deadlines.of("PROCESSING", Instant.now()));
    assertNotNull(Deadlines.of("ROUTING", Instant.now()));
  }
}
