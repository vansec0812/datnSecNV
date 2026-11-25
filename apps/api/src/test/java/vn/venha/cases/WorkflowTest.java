package vn.venha.cases;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class WorkflowTest {
  @Test
  void senderMayOnlyRespondToAnOpenRequest() {
    assertTrue(Workflow.allows("WAITING", "REVIEW", false));
    assertFalse(Workflow.allows("SUBMITTED", "RECEIVED", false));
  }

  @Test
  void officerMustRespondBeforeClosingAndCanReopen() {
    assertFalse(Workflow.allows("REVIEW", "CLOSED", true));
    assertTrue(Workflow.allows("ANSWERED", "CLOSED", true));
    assertTrue(Workflow.allows("CLOSED", "REVIEW", true));
  }
}
