package vn.venha.agent;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.*;
import java.time.Duration;
import java.util.*;

/** Gọi Claude bằng SDK chính thức. Lượt trả lời của mô hình được nối lại nguyên vẹn. */
final class ClaudeChat implements Chat {
  private final AnthropicClient client;
  private final String model;

  ClaudeChat(String url, String key, String model) {
    this.model = model;
    client =
        AnthropicOkHttpClient.builder()
            .apiKey(key)
            .baseUrl(url)
            .timeout(Duration.ofMinutes(2))
            .maxRetries(1)
            .build();
  }

  @Override
  public String provider() {
    return "Claude";
  }

  @Override
  public String model() {
    return model;
  }

  @Override
  public Session open(String system, List<Tool> tools) {
    var params =
        MessageCreateParams.builder()
            .model(model)
            .maxTokens(16000L)
            .system(system)
            .outputConfig(BetaOutputConfig.builder().effort(BetaOutputConfig.Effort.MEDIUM).build())
            // Khi bộ lọc an toàn từ chối nhầm, máy chủ của Anthropic tự chuyển mô hình dự phòng.
            .fallbacksDefault()
            .addBeta(AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01);
    for (Tool tool : tools) {
      var properties = BetaTool.InputSchema.Properties.builder();
      tool.properties().forEach((k, v) -> properties.putAdditionalProperty(k, JsonValue.from(v)));
      params.addTool(
          BetaTool.builder()
              .name(tool.name())
              .description(tool.description())
              .inputSchema(
                  BetaTool.InputSchema.builder()
                      .properties(properties.build())
                      .required(tool.required())
                      .build())
              .build());
    }
    return new Session() {
      @Override
      public Reply ask(String question) {
        params.addUserMessage(question);
        return send();
      }

      @Override
      public Reply give(List<Result> results) {
        var blocks = new ArrayList<BetaContentBlockParam>();
        for (Result r : results)
          blocks.add(
              BetaContentBlockParam.ofToolResult(
                  BetaToolResultBlockParam.builder()
                      .toolUseId(r.call().id())
                      .content(r.output())
                      .isError(r.error())
                      .build()));
        params.addUserMessageOfContentBlockParams(blocks);
        return send();
      }

      private Reply send() {
        BetaMessage message;
        try {
          message = client.beta().messages().create(params.build());
        } catch (AnthropicServiceException e) {
          throw Failure.of(e.statusCode());
        } catch (AnthropicException e) {
          throw new Failure("Chưa kết nối được nhà cung cấp mô hình.");
        }
        var stop = message.stopReason().orElse(null);
        boolean tool = BetaStopReason.TOOL_USE.equals(stop);
        if (!tool && !BetaStopReason.END_TURN.equals(stop))
          throw new Failure(
              BetaStopReason.REFUSAL.equals(stop)
                  ? "Mô hình từ chối trả lời yêu cầu này."
                  : "Mô hình dừng giữa chừng. Thử hỏi ngắn hơn.");
        params.addMessage(message);
        var text = new StringBuilder();
        var calls = new ArrayList<Call>();
        for (var block : message.content()) {
          block.text().ifPresent(t -> text.append(t.text()));
          if (tool) block.toolUse().ifPresent(use -> calls.add(call(use)));
        }
        return new Reply(
            text.toString(), calls, message.usage().inputTokens(), message.usage().outputTokens());
      }
    };
  }

  private static Call call(BetaToolUseBlock use) {
    var input = new LinkedHashMap<String, Object>();
    Map<?, ?> raw = use._input().convert(Map.class);
    if (raw != null) raw.forEach((k, v) -> input.put(String.valueOf(k), v));
    return new Call(use.id(), use.name(), input);
  }
}
