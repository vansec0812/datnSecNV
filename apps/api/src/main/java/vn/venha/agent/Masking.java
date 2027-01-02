package vn.venha.agent;

import java.util.regex.Pattern;

/** Che thông tin liên hệ và số giấy tờ trước khi gửi ra ngoài. Không nhận ra được tên người. */
final class Masking {
  private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+");
  // Không bắt phần số nằm trong mã hồ sơ như VN-01234567-8901.
  private static final Pattern PHONE =
      Pattern.compile("(?<![\\p{L}\\d-])(?:\\+?84|0)(?:[ .-]?\\d){8,10}(?!\\d)");
  private static final Pattern PAPER = Pattern.compile("(?<![\\p{L}\\d-])\\d{9}(?:\\d{3})?(?!\\d)");

  private Masking() {}

  static String apply(String text) {
    if (text == null) return "";
    String s = EMAIL.matcher(text).replaceAll("[email đã che]");
    s = PHONE.matcher(s).replaceAll("[số điện thoại đã che]");
    return PAPER.matcher(s).replaceAll("[số giấy tờ đã che]");
  }
}
