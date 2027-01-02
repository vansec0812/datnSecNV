package vn.venha.agent;

import java.util.*;

/** Phần chung cho mọi nhà cung cấp mô hình. Mỗi bộ nối tự giữ lịch sử theo đúng định dạng gốc. */
interface Chat {
  record Tool(
      String name, String description, Map<String, Object> properties, List<String> required) {}

  record Call(String id, String name, Map<String, Object> input) {}

  record Result(Call call, String output, boolean error) {}

  /** Không còn lời gọi công cụ nghĩa là câu trả lời đã xong. */
  record Reply(String text, List<Call> calls, long input, long output) {}

  interface Session {
    Reply ask(String question);

    Reply give(List<Result> results);
  }

  String provider();

  String model();

  Session open(String system, List<Tool> tools);

  /** Lý do viết sẵn, không kèm nội dung phản hồi của nhà cung cấp. */
  final class Failure extends RuntimeException {
    Failure(String message) {
      super(message);
    }

    static Failure of(int status) {
      return new Failure(
          switch (status) {
            case 400 -> "Nhà cung cấp từ chối yêu cầu. Kiểm tra khóa và tên mô hình.";
            case 401, 403 -> "Khóa API không được chấp nhận.";
            case 404 -> "Không tìm thấy mô hình đã cấu hình.";
            case 429 -> "Nhà cung cấp đang giới hạn lượt gọi. Thử lại sau.";
            default -> "Nhà cung cấp đang lỗi. Thử lại sau.";
          });
    }
  }
}
