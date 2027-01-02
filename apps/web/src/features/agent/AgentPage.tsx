import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, date, post, type CaseRow } from "../../api";
import "./agent.css";

interface Home {
  providers: { name: string; model: string }[];
  remaining: number;
  runs: {
    id: string;
    question: string;
    state: RunState;
    created_at: string;
    code: string | null;
  }[];
}
type RunState = "QUEUED" | "RUNNING" | "DONE" | "FAILED";
interface Proposal {
  id: string;
  kind: "NOTE" | "SUPPLEMENT";
  body: string;
  reason: string;
  state: "OPEN" | "USED" | "DISMISSED";
  final_body: string | null;
}
interface Run {
  id: string;
  question: string;
  state: RunState;
  answer: string | null;
  error: string | null;
  provider: string | null;
  model: string | null;
  code: string | null;
  case_id: string | null;
  case_version: number | null;
  case_status: string | null;
  allow_story: boolean;
  input_tokens: number;
  output_tokens: number;
  steps: {
    id: number;
    provider: string;
    tool: string;
    input: string;
    output: string;
  }[];
  proposals: Proposal[];
  sources: { id: string; title: string; text: string; url: string }[];
}
const states: Record<RunState, string> = {
  QUEUED: "Đang chờ",
  RUNNING: "Đang tra cứu",
  DONE: "Đã trả lời",
  FAILED: "Chưa xong",
};
const toolNames: Record<string, string> = {
  hang_doi: "Đọc hàng đợi và hạn xử lý",
  xem_ho_so: "Đọc tình trạng hồ sơ",
  kiem_tra_thieu: "Kiểm tra thông tin còn thiếu",
  tra_can_cu: "Tra kho căn cứ",
  kho_va_kien: "Đọc trạm đo và kiện",
  kiem_ke: "Đọc phiên kiểm kê",
  soan_de_xuat: "Soạn bản nháp",
};
const general = [
  "Hôm nay tôi nên xử lý việc nào trước?",
  "Có lượt giám định nào sắp hoặc đã quá hạn không? Nêu căn cứ của từng hạn.",
  "Kho, tủ lưu mẫu và các kiện đang có vấn đề gì cần xử lý?",
];
const forCase = [
  "Hồ sơ này đang ở đâu và bước tiếp theo là gì?",
  "Hồ sơ này còn thiếu thông tin gì? Soạn giúp lời yêu cầu người gửi bổ sung.",
  "Tóm tắt hồ sơ thành một ghi chú bàn giao cho cán bộ khác.",
];
const running = (s?: RunState) => s === "QUEUED" || s === "RUNNING";

export function AgentPage() {
  const cache = useQueryClient(),
    [params, setParams] = useSearchParams(),
    [question, setQuestion] = useState(""),
    [story, setStory] = useState(false),
    [consent, setConsent] = useState(false);
  const selected = params.get("luot"),
    caseId = params.get("ho-so") ?? "";
  const home = useQuery({
    queryKey: ["agent"],
    queryFn: () => api<Home>("/tro-ly"),
  });
  const cases = useQuery({
    queryKey: ["cases", "agent"],
    queryFn: () => api<CaseRow[]>("/ho-so"),
  });
  const ask = useMutation({
    mutationFn: () =>
      post<{ id: string }>("/tro-ly", {
        question,
        caseId: caseId || null,
        allowStory: !!caseId && story,
        consent,
      }),
    onSuccess: ({ id }) => {
      setParams(caseId ? { "ho-so": caseId, luot: id } : { luot: id });
      setQuestion("");
      void cache.invalidateQueries({ queryKey: ["agent"] });
    },
  });
  const names = home.data?.providers
    .map((p) => `${p.name} (${p.model})`)
    .join(", khi lỗi thì chuyển sang ");
  return (
    <>
      <h1>Trợ lý tra cứu</h1>
      <p className="hint">
        Trợ lý đọc dữ liệu qua các công cụ giới hạn, dẫn căn cứ và soạn bản
        nháp. Trợ lý không đổi trạng thái hồ sơ, không cấp quyền và không kết
        luận danh tính.
      </p>
      {home.error && <p role="alert">{home.error.message}</p>}
      {home.data && !home.data.providers.length && (
        <section className="panel">
          <h2>Chưa có khóa API</h2>
          <p>
            Điền <code>GEMINI_API_KEY</code> hoặc <code>ANTHROPIC_API_KEY</code>{" "}
            vào tệp <code>.env</code> trên máy chủ rồi khởi động lại API. Các
            chức năng khác vẫn dùng bình thường.
          </p>
        </section>
      )}
      <div className="agent-grid">
        <div>
          {!!home.data?.providers.length && (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                ask.mutate();
              }}
            >
              <label>
                Hồ sơ, không bắt buộc
                <select
                  value={caseId}
                  onChange={(e) => {
                    setStory(false);
                    setParams(
                      e.target.value ? { "ho-so": e.target.value } : {},
                    );
                  }}
                >
                  <option value="">Hỏi chung, không chọn hồ sơ</option>
                  {caseId && !cases.data?.some((c) => c.id === caseId) && (
                    <option value={caseId}>Hồ sơ vừa mở</option>
                  )}
                  {cases.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="agent-presets">
                {(caseId ? forCase : general).map((text) => (
                  <button
                    type="button"
                    className="quiet"
                    key={text}
                    onClick={() => setQuestion(text)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              <label>
                Câu hỏi
                <textarea
                  required
                  maxLength={1000}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
              </label>
              {caseId && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={story}
                    onChange={(e) => setStory(e.target.checked)}
                  />
                  Cho trợ lý đọc cả lời kể và nguồn tin của hồ sơ này
                </label>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Tôi xác nhận chỉ dùng dữ liệu mô phỏng và đồng ý gửi ra ngoài
              </label>
              <p className="hint">
                Dữ liệu được gửi tới {names}. Số điện thoại, email và số giấy tờ
                được che trước. Tên người không che được tự động. Với khóa
                Gemini miễn phí, Google có thể dùng nội dung để cải thiện sản
                phẩm.
              </p>
              <button disabled={ask.isPending || home.data.remaining === 0}>
                Hỏi trợ lý
              </button>{" "}
              <small>Còn {home.data.remaining} lượt trong 24 giờ</small>
              {ask.error && <p role="alert">{ask.error.message}</p>}
            </form>
          )}
          {!!home.data?.runs.length && (
            <section className="panel">
              <h2>Câu hỏi gần đây</h2>
              {home.data.runs.map((r) => (
                <button
                  className="job-link"
                  key={r.id}
                  aria-pressed={r.id === selected}
                  onClick={() => {
                    setParams(
                      caseId ? { "ho-so": caseId, luot: r.id } : { luot: r.id },
                    );
                  }}
                >
                  <small>
                    {date(r.created_at)}
                    {r.code && " · " + r.code}
                  </small>
                  <strong>{r.question}</strong>
                  <span>{states[r.state]}</span>
                </button>
              ))}
            </section>
          )}
        </div>
        {selected && <Answer key={selected} id={selected} />}
      </div>
    </>
  );
}

function Answer({ id }: { id: string }) {
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["agent", id],
    queryFn: async () => {
      const run = await api<Run>("/tro-ly/" + id);
      // Danh sách bên trái cập nhật cùng lúc khi lượt hỏi vừa xong.
      if (!running(run.state))
        void cache.invalidateQueries({ queryKey: ["agent"], exact: true });
      return run;
    },
    refetchInterval: (q) => (running(q.state.data?.state) ? 1500 : false),
  });
  const run = q.data;
  if (!run)
    return (
      <section className="panel">
        <p role={q.error ? "alert" : undefined}>
          {q.error?.message ?? "Đang tải…"}
        </p>
      </section>
    );
  return (
    <div>
      <section className="panel" aria-live="polite">
        <span className={"status run-" + run.state}>{states[run.state]}</span>
        <h2>{run.question}</h2>
        {run.code && (
          <p>
            Hồ sơ <Link to={"/ho-so/" + run.case_id}>{run.code}</Link>
            {run.allow_story ? " · có gửi lời kể" : " · không gửi lời kể"}
          </p>
        )}
        {running(run.state) && <p>Trợ lý đang đọc dữ liệu…</p>}
        {run.error && <p role="alert">{run.error}</p>}
        {run.answer && <p className="pre">{run.answer}</p>}
        {!!run.sources.length && (
          <details>
            <summary>Căn cứ được dẫn ({run.sources.length})</summary>
            {run.sources.map((s) => (
              <p key={s.id}>
                [{s.id}] <a href={s.url}>{s.title}</a>
                <br />
                <small>{s.text}</small>
              </p>
            ))}
          </details>
        )}
        {run.state === "DONE" && (
          <p className="hint">
            Bản nháp do {run.provider} ({run.model}) tạo. Kiểm tra lại với hồ sơ
            và văn bản gốc trước khi dùng.
          </p>
        )}
      </section>
      {run.state === "DONE" &&
        run.proposals.map((p) => <ProposalCard key={p.id} p={p} run={run} />)}
      {!!run.steps.length && (
        <details className="panel">
          <summary>Trợ lý đã đọc gì ({run.steps.length} bước)</summary>
          <ol className="timeline">
            {run.steps.map((s) => (
              <li key={s.id}>
                <h3>{toolNames[s.tool] ?? s.tool}</h3>
                <small>{s.provider}</small>
                {s.input !== "{}" && <pre>{s.input}</pre>}
                <pre>{s.output}</pre>
              </li>
            ))}
          </ol>
          <small>
            {(run.input_tokens + run.output_tokens).toLocaleString("vi-VN")}{" "}
            token
          </small>
        </details>
      )}
    </div>
  );
}

function ProposalCard({ p, run }: { p: Proposal; run: Run }) {
  const cache = useQueryClient(),
    [body, setBody] = useState(p.body);
  const decide = useMutation({
    mutationFn: (use: boolean) =>
      use
        ? post("/tro-ly/de-xuat/" + p.id + "/dung", {
            body,
            version: run.case_version,
          })
        : post("/tro-ly/de-xuat/" + p.id + "/bo", {}),
    onSettled: () =>
      Promise.all(
        [["agent"], ["detail"], ["cases"]].map((queryKey) =>
          cache.invalidateQueries({ queryKey }),
        ),
      ),
  });
  const note = p.kind === "NOTE";
  return (
    <section className="panel">
      <h2>{note ? "Bản nháp ghi chú nội bộ" : "Bản nháp yêu cầu bổ sung"}</h2>
      <p className="hint">{p.reason}</p>
      {p.state !== "OPEN" ? (
        <>
          {p.final_body && <p className="pre">{p.final_body}</p>}
          <p role="status">
            {p.state === "USED" ? "Đã đưa vào hồ sơ." : "Đã bỏ bản nháp."}
          </p>
        </>
      ) : (
        <>
          <label>
            Nội dung, sửa trước khi dùng
            <textarea
              value={body}
              maxLength={2000}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          {!note && run.case_status !== "REVIEW" && (
            <p className="hint">
              Chỉ gửi được khi hồ sơ đang ở bước Đang rà soát.
            </p>
          )}
          <div className="actions">
            <button
              disabled={
                decide.isPending ||
                !body.trim() ||
                (!note && run.case_status !== "REVIEW")
              }
              onClick={() => decide.mutate(true)}
            >
              {note ? "Lưu thành ghi chú" : "Gửi và chuyển sang Chờ bổ sung"}
            </button>
            <button
              className="link"
              disabled={decide.isPending}
              onClick={() => decide.mutate(false)}
            >
              Bỏ bản nháp
            </button>
          </div>
          {decide.error && <p role="alert">{decide.error.message}</p>}
        </>
      )}
    </section>
  );
}
