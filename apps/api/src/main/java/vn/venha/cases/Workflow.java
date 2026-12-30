package vn.venha.cases;

import java.util.Set;

public final class Workflow {
  private Workflow() {}

  public static boolean allows(String from, String to, boolean officer) {
    if (!officer) return from.equals("WAITING") && to.equals("REVIEW");
    return switch (from) {
      case "SUBMITTED" -> to.equals("RECEIVED");
      case "RECEIVED" -> to.equals("REVIEW");
      case "REVIEW" -> Set.of("WAITING", "ANSWERED").contains(to);
      case "ANSWERED" -> Set.of("CLOSED", "REVIEW").contains(to);
      case "CLOSED" -> to.equals("REVIEW");
      default -> false;
    };
  }
}
