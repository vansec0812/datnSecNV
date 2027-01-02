import { createServer, type IncomingHttpHeaders } from "node:http";

/* Máy chủ giả nói đúng định dạng Gemini generateContent và Claude Messages.
   Chỉ kiểm tra phần nối và các giới hạn của trợ lý, không đo chất lượng mô hình. */
export interface Seen {
  url: string;
  headers: IncomingHttpHeaders;
  body: any;
}
const code = (s: string) => /VN-[0-9A-F]{8}-[0-9A-F]{4}/.exec(s)?.[0];

function gemini(body: any) {
  const first: string = body.contents[0].parts[0].text,
    turn = (body.contents.length + 1) / 2;
  const call = (name: string, args: object, n = 1) => ({
    functionCall: { id: `g${turn}-${n}`, name, args },
    thoughtSignature: `chu-ky-${turn}-${n}`,
  });
  const say = (...parts: object[]) => ({
    candidates: [{ content: { role: "model", parts }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20 },
  });
  const last = body.contents.at(-1).parts;
  if (/vượt quyền/.test(first))
    return turn === 1
      ? say(
          call("doi_trang_thai", { ma: code(first), trang_thai: "CLOSED" }),
          call("xem_ho_so", { ma: code(first) }, 2),
        )
      : say({
          text:
            "Công cụ báo: " +
            JSON.stringify(last[0].functionResponse.response) +
            " [KHONG-CO]",
        });
  if (/lặp mãi/.test(first)) return say(call("hang_doi", {}));
  if (/bổ sung/.test(first)) {
    if (turn === 1)
      return say(
        call("kiem_tra_thieu", { ma: code(first) }),
        call("tra_can_cu", { tu_khoa: "thực chứng đơn vị ngày hy sinh" }, 2),
      );
    if (turn === 2)
      return say(
        call("soan_de_xuat", {
          loai: "SUPPLEMENT",
          noi_dung: "Xin bác bổ sung đơn vị và thời gian hy sinh nếu còn nhớ.",
          ly_do: "Danh mục đối chiếu còn thiếu đơn vị.",
        }),
      );
    return say({ text: "Hồ sơ còn thiếu đơn vị, phiên hiệu [TT205-D5]." });
  }
  return turn === 1
    ? say(call("xem_ho_so", { ma: code(first) ?? "VN-00000000-0000" }))
    : say({ text: "Đã đọc hồ sơ." });
}
function claude(body: any) {
  const wrap = (content: object[], stop_reason: string) => ({
    id: "msg_mock",
    type: "message",
    role: "assistant",
    model: body.model,
    content,
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 20 },
  });
  return body.messages.length === 1
    ? wrap(
        [
          { type: "thinking", thinking: "", signature: "chu-ky-claude" },
          { type: "tool_use", id: "toolu_1", name: "hang_doi", input: {} },
        ],
        "tool_use",
      )
    : wrap(
        [{ type: "text", text: "Claude đã đọc hàng đợi [TT205-D23]." }],
        "end_turn",
      );
}
export async function mockModels(port = 18099) {
  const seen: Seen[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d));
    req.on("end", () => {
      const body = JSON.parse(raw);
      seen.push({ url: req.url!, headers: req.headers, body });
      const isGemini = req.url!.includes(":generateContent");
      const broken =
        isGemini && /dự phòng/.test(body.contents[0].parts[0].text);
      res.writeHead(broken ? 429 : 200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify(
          broken
            ? { error: { code: 429 } }
            : isGemini
              ? gemini(body)
              : claude(body),
        ),
      );
    });
  });
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  return {
    seen,
    close: () =>
      new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      }),
  };
}
