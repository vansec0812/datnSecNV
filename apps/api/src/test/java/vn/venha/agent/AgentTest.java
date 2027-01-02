package vn.venha.agent;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class AgentTest {
  @Test
  void masksContactsButKeepsCaseCodes() {
    assertEquals(
        "Gọi [số điện thoại đã che] hoặc [email đã che]",
        Masking.apply("Gọi 0912 345 678 hoặc a.b@example.com"));
    assertEquals("CCCD [số giấy tờ đã che].", Masking.apply("CCCD 123456789012."));
    String code = "Hồ sơ VN-01234567-8901 năm 1968, tiểu đoàn 7";
    assertEquals(code, Masking.apply(code));
  }

  @Test
  void checklistFollowsTheCircular() {
    assertEquals(
        List.of(),
        AgentTools.gaps(
            "Quê quán Nam Định, tiểu đoàn 7, hy sinh tại mặt trận phía Nam năm 1972, an táng ở nghĩa trang xã"));
    assertTrue(AgentTools.gaps("Có người kể lại một câu chuyện").contains("đơn vị, phiên hiệu"));
  }

  @Test
  void onlyKnownSourcesAreCited() throws Exception {
    var sources = new Sources(JsonMapper.builder().build());
    assertEquals("TT205-D15", sources.search("mẫu thân nhân 72 giờ").getFirst().id());
    assertEquals(List.of(), sources.search("zzzz"));
    assertEquals(1, sources.cited("Theo [TT205-D23] và [LUAT-BIA]").size());
    assertEquals(2, sources.cited("Theo [TT205-D5, QD51], không phải NQ26").size());
  }
}
