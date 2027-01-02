package vn.venha.agent;

import java.io.IOException;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

/** Căn cứ đã được người làm đồ án đọc và tóm tắt. Trợ lý chỉ được dẫn các mã có ở đây. */
@Component
class Sources {
  record Source(String id, String title, String topic, String text, String url) {}

  private final List<Source> all;

  Sources(ObjectMapper json) throws IOException {
    try (var in = new ClassPathResource("can-cu.json").getInputStream()) {
      all = List.of(json.readValue(in, Source[].class));
    }
  }

  static String plain(String s) {
    return Normalizer.normalize(s.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "");
  }

  /** Đếm số từ khóa xuất hiện, từ trong chủ đề được tính nặng hơn. */
  List<Source> search(String query) {
    var words =
        Arrays.stream(plain(query).split("[^a-z0-9]+")).filter(w -> w.length() > 1).distinct();
    var list = words.toList();
    var scores = new LinkedHashMap<Source, Integer>();
    for (Source s : all) {
      String topic = " " + plain(s.topic() + " " + s.title() + " " + s.id()) + " ",
          text = plain(s.text());
      int score = 0;
      for (String w : list) score += (topic.contains(w) ? 3 : 0) + (text.contains(w) ? 1 : 0);
      if (score > 0) scores.put(s, score);
    }
    return scores.entrySet().stream()
        .sorted(Map.Entry.<Source, Integer>comparingByValue().reversed())
        .limit(5)
        .map(Map.Entry::getKey)
        .toList();
  }

  List<Source> cited(String answer) {
    return answer == null
        ? List.of()
        : all.stream()
            .filter(
                s ->
                    Pattern.compile("\\[[^\\]]*(?<![\\w-])" + Pattern.quote(s.id()) + "(?![\\w-])")
                        .matcher(answer)
                        .find())
            .toList();
  }
}
