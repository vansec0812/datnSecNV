import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, post, type Detail, type CaseRow } from "../../api";
interface Job {
  id: string;
  kind: string;
  state: string;
  result_json: string | null;
  review_note: string | null;
}
const labels: Record<string, string> = {
  QUEUED: "Đang chờ",
  RUNNING: "Đang xử lý",
  DRAFT: "Chờ hiệu đính",
  FAILED: "Xử lý thất bại. Có thể nhập tay hoặc tạo yêu cầu mới.",
  REVIEWED: "Đã rà soát",
};
function Result({
  job,
  base,
  cases,
}: {
  job: Job;
  base: string;
  cases: CaseRow[];
}) {
  const cache = useQueryClient();
  const review = useMutation({
    mutationFn: (note: string) =>
      post(base + "/" + job.id + "/duyet", { note }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["ai"] }),
  });
  const result = job.result_json
    ? (JSON.parse(job.result_json) as {
        text?: string;
        model: string;
        items?: { id: string; score: number }[];
      })
    : null;
  return (
    <article className="referral">
      <strong>
        {job.kind === "OCR" ? "Nhận dạng chữ trên ảnh" : "Đối chiếu đầu mối"}
      </strong>
      <p>{labels[job.state]}</p>
      {result && (
        <>
          <small>{result.model}</small>
          {result.text && <p className="pre">{result.text}</p>}
          {result.items?.length === 0 && (
            <p>Chưa có đầu mối khác đã cho phép đối chiếu.</p>
          )}
          {result.items?.map((i) => (
            <p key={i.id}>
              <Link to={"/ho-so/" + i.id}>
                {cases.find((c) => c.id === i.id)?.title || "Mở hồ sơ ứng viên"}
              </Link>{" "}
              · {i.score.toFixed(3)}
            </p>
          ))}
        </>
      )}
      {job.review_note && (
        <p className="pre">Đã xác nhận · {job.review_note}</p>
      )}
      {job.state === "DRAFT" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            review.mutate(String(new FormData(e.currentTarget).get("note")));
          }}
        >
          <label>
            Văn bản đã sửa hoặc nhận xét đối chiếu
            <textarea
              name="note"
              required
              maxLength={6000}
              defaultValue={result?.text || ""}
            />
          </label>
          <button disabled={review.isPending}>Xác nhận rà soát</button>
        </form>
      )}
      {review.error && <p role="alert">{review.error.message}</p>}
    </article>
  );
}
export function AiPanel({ info }: { info: Detail }) {
  const [kind, setKind] = useState("OCR"),
    cache = useQueryClient(),
    base = "/ho-so/" + info.id + "/ai";
  const q = useQuery({
    queryKey: ["ai", info.id],
    queryFn: () => api<Job[]>(base),
    refetchInterval: (q) =>
      q.state.data?.some((j) => ["QUEUED", "RUNNING"].includes(j.state))
        ? 2500
        : false,
  });
  const cases = useQuery({
    queryKey: ["ai-candidates"],
    queryFn: () => api<CaseRow[]>("/ho-so"),
  });
  const submit = useMutation({
    mutationFn: (data: FormData) =>
      post(base, {
        kind,
        file: data.get("file") || null,
        excerpt: data.get("excerpt"),
        permitted: data.has("permitted"),
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["ai"] }),
  });
  return (
    <section className="panel">
      <h2>AI hỗ trợ rà soát</h2>
      <p className="hint">
        AI chỉ đưa ra bản nháp. Điểm tương đồng thể hiện mức gần nhau của các
        đoạn văn, không phải xác suất xác định danh tính. Kiểm tra lại tư liệu
        gốc trước khi xác nhận.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit.mutate(new FormData(e.currentTarget));
        }}
      >
        <label>
          Chức năng
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="OCR">Đọc chữ trên ảnh</option>
            <option value="RANK">Gợi ý đầu mối liên quan</option>
          </select>
        </label>
        {kind === "OCR" ? (
          <label>
            Ảnh tư liệu
            <select name="file" required>
              <option value="">Chọn ảnh đã đính kèm</option>
              {info.files
                .filter((f) => /\.(png|jpe?g)$/i.test(f.original_name))
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.original_name}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label>
            Trích đoạn đã ẩn thông tin cá nhân, được lưu để đối chiếu với các hồ
            sơ khác
            <textarea name="excerpt" required maxLength={2000} />
          </label>
        )}
        <label className="consent">
          <input type="checkbox" name="permitted" required />
          Tư liệu giả lập được phép dùng cho AI và không chứa dữ liệu ADN hay
          liên hệ riêng.
        </label>
        <button disabled={submit.isPending}>Tạo tác vụ AI</button>
      </form>
      {(submit.error || q.error) && (
        <p role="alert">{(submit.error || q.error)?.message}</p>
      )}
      {q.data?.map((j) => (
        <Result key={j.id} job={j} base={base} cases={cases.data ?? []} />
      ))}
    </section>
  );
}
