package vn.venha.agent;

import java.time.Duration;
import java.util.*;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.*;

/** Gọi generateContent. Nội dung mô hình trả về được gửi lại nguyên vẹn, kể cả thoughtSignature. */
final class GeminiChat implements Chat {
  private final RestClient client;
  private final String model;

  GeminiChat(String url, String key, String model) {
    this.model = model;
    var network = new SimpleClientHttpRequestFactory();
    network.setConnectTimeout(Duration.ofSeconds(10));
    network.setReadTimeout(Duration.ofMinutes(2));
    client =
        RestClient.builder()
            .baseUrl(url)
            .requestFactory(network)
            .defaultHeader("x-goog-api-key", key)
            .build();
  }

  @Override
  public String provider() {
    return "Gemini";
  }

  @Override
  public String model() {
    return model;
  }

  @Override
  public Session open(String system, List<Tool> tools) {
    var declarations = new ArrayList<Map<String, Object>>();
    for (Tool tool : tools) {
      var item = new LinkedHashMap<String, Object>();
      item.put("name", tool.name());
      item.put("description", tool.description());
      if (!tool.properties().isEmpty())
        item.put(
            "parameters",
            Map.of("type", "object", "properties", tool.properties(), "required", tool.required()));
      declarations.add(item);
    }
    var contents = new ArrayList<Object>();
    return new Session() {
      @Override
      public Reply ask(String question) {
        contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", question))));
        return send();
      }

      @Override
      public Reply give(List<Result> results) {
        var parts = new ArrayList<Object>();
        for (Result r : results) {
          var response = new LinkedHashMap<String, Object>();
          if (!r.call().id().isEmpty()) response.put("id", r.call().id());
          response.put("name", r.call().name());
          response.put("response", Map.of(r.error() ? "error" : "result", r.output()));
          parts.add(Map.of("functionResponse", response));
        }
        contents.add(Map.of("role", "user", "parts", parts));
        return send();
      }

      private Reply send() {
        Map<?, ?> body;
        try {
          body =
              client
                  .post()
                  .uri("/v1beta/models/{model}:generateContent", model)
                  .contentType(MediaType.APPLICATION_JSON)
                  .body(
                      Map.of(
                          "system_instruction", Map.of("parts", List.of(Map.of("text", system))),
                          "contents", contents,
                          "tools", List.of(Map.of("functionDeclarations", declarations)),
                          "generationConfig", Map.of("maxOutputTokens", 8192)))
                  .retrieve()
                  .body(Map.class);
        } catch (RestClientResponseException e) {
          throw Failure.of(e.getStatusCode().value());
        } catch (RestClientException e) {
          throw new Failure("Chưa kết nối được nhà cung cấp mô hình.");
        }
        if (body == null
            || !(body.get("candidates") instanceof List<?> list)
            || list.isEmpty()
            || !(list.getFirst() instanceof Map<?, ?> candidate)
            || !(candidate.get("content") instanceof Map<?, ?> content)
            || !(content.get("parts") instanceof List<?> parts))
          throw new Failure("Mô hình không trả nội dung cho yêu cầu này.");
        if (!"STOP".equals(Objects.toString(candidate.get("finishReason"), "STOP")))
          throw new Failure("Mô hình dừng giữa chừng. Thử hỏi ngắn hơn.");
        contents.add(content);
        var text = new StringBuilder();
        var calls = new ArrayList<Call>();
        for (Object item : parts) {
          if (!(item instanceof Map<?, ?> part)) continue;
          if (part.get("functionCall") instanceof Map<?, ?> call) {
            var input = new LinkedHashMap<String, Object>();
            if (call.get("args") instanceof Map<?, ?> args)
              args.forEach((k, v) -> input.put(String.valueOf(k), v));
            calls.add(
                new Call(
                    Objects.toString(call.get("id"), ""),
                    Objects.toString(call.get("name"), ""),
                    input));
          } else if (part.get("text") instanceof String s
              && !Boolean.TRUE.equals(part.get("thought"))) text.append(s);
        }
        Map<?, ?> usage = body.get("usageMetadata") instanceof Map<?, ?> u ? u : Map.of();
        return new Reply(
            text.toString(),
            calls,
            count(usage, "promptTokenCount"),
            count(usage, "candidatesTokenCount") + count(usage, "thoughtsTokenCount"));
      }
    };
  }

  private static long count(Map<?, ?> usage, String key) {
    return usage.get(key) instanceof Number n ? n.longValue() : 0;
  }
}
