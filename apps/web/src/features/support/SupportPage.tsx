import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, post, date, type User, type CaseRow } from "../../api";
const states: Record<string, string> = {
  DRAFT: "Chuẩn bị ảnh gốc",
  ASSIGNED: "Chờ nhận việc",
  ACTIVE: "Đang thực hiện",
  SUBMITTED: "Chờ duyệt",
  REVISION: "Cần chỉnh sửa",
  APPROVED: "Đã duyệt",
  DELIVERED: "Đã bàn giao",
  DECLINED: "Đã từ chối",
};
const actions: Record<string, string> = {
  SEND: "Gửi ảnh gốc",
  ACCEPT: "Nhận việc",
  DECLINE: "Từ chối",
  SUBMIT: "Nộp kết quả",
  REVISE: "Yêu cầu chỉnh sửa",
  APPROVE: "Duyệt kết quả",
  RECEIVE: "Xác nhận đã nhận ảnh",
};
interface Job {
  id: string;
  kind: string;
  title: string;
  state: string;
  assignee: string;
  version: number;
}
interface Full extends Job {
  instructions: string;
  approved_file: string | null;
  events: {
    state: string;
    note: string;
    actor: string;
    occurred_at: string;
    file_id: string | null;
  }[];
  files: { id: string; original_name: string; version: number }[];
}
function NewJob({
  user,
  created,
}: {
  user: User;
  created: (id: string) => void;
}) {
  const photo = user.role === "FAMILY",
    kind = photo ? "PHOTO" : "VOLUNTEER";
  const people = useQuery({
    queryKey: ["staff", kind],
    queryFn: () =>
      api<{ username: string; display_name: string }[]>(
        "/cong-viec/nhan-su?kind=" + kind,
      ),
  });
  const cases = useQuery({
    queryKey: ["cases", user.username],
    queryFn: () => api<CaseRow[]>("/ho-so"),
    enabled: !photo,
  });
  const save = useMutation({
    mutationFn: (data: FormData) =>
      post<{ id: string }>("/cong-viec", {
        ...Object.fromEntries(data),
        kind,
        caseId: data.get("caseId") || null,
      }),
    onSuccess: (r) => created(r.id),
  });
  return (
    <details className="panel">
      <summary>
        {photo ? "Tạo yêu cầu phục dựng ảnh" : "Giao nhiệm vụ tình nguyện"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <label>
          Tiêu đề công việc
          <input name="title" required maxLength={140} />
        </label>
        {!photo && (
          <label>
            Hồ sơ liên quan
            <select name="caseId" required>
              <option value="">Chọn hồ sơ</option>
              {cases.data
                ?.filter((c) => c.status !== "CLOSED")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Người thực hiện
          <select name="assignee" required>
            <option value="">Chọn người nhận</option>
            {people.data?.map((p) => (
              <option key={p.username} value={p.username}>
                {p.display_name} · {p.username}
              </option>
            ))}
          </select>
        </label>
        <label>
          {photo
            ? "Yêu cầu và quyền sử dụng ảnh"
            : "Phần việc và phạm vi tư liệu được phép thu thập"}
          <textarea name="instructions" required maxLength={2000} />
        </label>
        <p className="hint">
          Chỉ nhập dữ liệu giả lập. Người thực hiện sẽ thấy nội dung công việc.
          Không đưa thông tin liên hệ, hồ sơ ADN hay danh tính nhân chứng vào
          đây.
        </p>
        <button disabled={save.isPending}>Tạo công việc</button>
        {(save.error || people.error || cases.error) && (
          <p role="alert">
            {(save.error || people.error || cases.error)?.message}
          </p>
        )}
      </form>
    </details>
  );
}
function JobDetail({ id, user }: { id: string; user: User }) {
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["support", user.username, id],
    queryFn: () => api<Full>("/cong-viec/" + id),
  });
  const [chosen, setChosen] = useState("");
  const update = useMutation({
    mutationFn: (data: FormData) =>
      api("/cong-viec/" + id + "/actions", { method: "POST", body: data }),
    onSuccess: async () => {
      setChosen("");
      await cache.invalidateQueries({ queryKey: ["support"] });
    },
  });
  if (!q.data) return <p>{q.error?.message || "Đang tải…"}</p>;
  const job = q.data,
    photo = job.kind === "PHOTO",
    worker = user.username === job.assignee;
  const byState: Record<string, string[]> = worker
    ? {
        ASSIGNED: ["ACCEPT", "DECLINE"],
        ACTIVE: ["SUBMIT"],
        REVISION: ["SUBMIT"],
      }
    : {
        DRAFT: ["SEND"],
        SUBMITTED: ["REVISE", "APPROVE"],
        APPROVED: photo ? ["RECEIVE"] : [],
      };
  const choices = byState[job.state] ?? [];
  const action = choices.includes(chosen) ? chosen : choices[0];
  const previews = job.events.filter(
    (e) => e.state === "SUBMITTED" && e.file_id,
  );
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    data.set("version", String(job.version));
    update.mutate(data);
  }
  const href = (key: string) => "/api/cong-viec/" + id + "/tep/" + key;
  return (
    <section className="panel">
      <span className="status">{states[job.state]}</span>
      <h2>{job.title}</h2>
      <p className="pre">{job.instructions}</p>
      <small>Người thực hiện · {job.assignee}</small>
      {job.files.map((f) => (
        <figure className="proof" key={f.id}>
          <img
            src={href(f.id)}
            loading="lazy"
            alt={
              photo
                ? f.version === 1
                  ? "Ảnh gốc"
                  : "Bản phục dựng " + f.version
                : "Ảnh minh chứng"
            }
          />
          <figcaption>
            {photo &&
              (f.version === 1
                ? "Ảnh gốc"
                : "Ảnh phục dựng · chỉ để tham khảo")}
            <a href={href(f.id)}>
              Tải {f.original_name} · phiên bản {f.version}
            </a>
          </figcaption>
        </figure>
      ))}
      {job.approved_file && (
        <p>
          <a className="button" href={href(job.approved_file)}>
            Tải bản đã duyệt
          </a>
        </p>
      )}
      <ol className="timeline">
        {job.events.map((e, i) => (
          <li key={i}>
            <small>
              {date(e.occurred_at)} · {e.actor}
            </small>
            <h3>{states[e.state]}</h3>
            <p>{e.note}</p>
          </li>
        ))}
      </ol>
      {!!choices.length && (
        <form key={job.version} onSubmit={submit}>
          <label>
            Thao tác công việc
            <select
              name="action"
              value={action}
              onChange={(e) => setChosen(e.target.value)}
            >
              {choices.map((c) => (
                <option key={c} value={c}>
                  {actions[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ghi chú hoặc nguồn tư liệu
            <textarea name="note" required maxLength={2000} />
          </label>
          {["SEND", "SUBMIT"].includes(action) && (
            <label>
              {photo ? "Ảnh JPG hoặc PNG" : "Ảnh minh chứng (nếu có)"}
              <input
                type="file"
                name="file"
                required={photo}
                accept="image/png,image/jpeg"
              />
            </label>
          )}
          {action === "SEND" && (
            <label className="consent">
              <input required type="checkbox" name="consent" value="true" />
              Tôi có quyền chia sẻ ảnh giả lập này với người phục dựng đã chọn.
            </label>
          )}
          {action === "SUBMIT" && photo && (
            <p className="hint">
              Ghi rõ nếu ảnh được xử lý bằng AI. Không dùng ảnh phục dựng để xác
              định danh tính.
            </p>
          )}
          {action === "APPROVE" && photo && (
            <label>
              Chọn bản để bàn giao
              <select required name="selected">
                {previews.map((e) => (
                  <option value={e.file_id!} key={e.file_id}>
                    {job.files.find((f) => f.id === e.file_id)?.original_name} ·{" "}
                    {date(e.occurred_at)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button disabled={update.isPending}>Lưu thao tác</button>
        </form>
      )}
      {update.error && <p role="alert">{update.error.message}</p>}
    </section>
  );
}
export function SupportPage({ user }: { user: User }) {
  const cache = useQueryClient(),
    [params, set] = useSearchParams();
  const selected = params.get("id");
  const q = useQuery({
    queryKey: ["support", user.username],
    queryFn: () => api<Job[]>("/cong-viec"),
  });
  return (
    <>
      <h1>Công việc hỗ trợ</h1>
      {(user.role === "OFFICER" || user.role === "FAMILY") && (
        <NewJob
          user={user}
          created={(id) => {
            void cache.invalidateQueries({ queryKey: ["support"] });
            set({ id });
          }}
        />
      )}
      <div className="job-grid">
        <section className="panel">
          <h2>Danh sách công việc</h2>
          {q.error && <p role="alert">{q.error.message}</p>}
          {q.isPending
            ? "Đang tải…"
            : q.data?.length
              ? q.data.map((j) => (
                  <button
                    className="job-link"
                    aria-pressed={j.id === selected}
                    key={j.id}
                    onClick={() => set({ id: j.id })}
                  >
                    <small>
                      {j.kind === "PHOTO" ? "Phục dựng ảnh" : "Tình nguyện"}
                    </small>
                    <strong>{j.title}</strong>
                    <span>{states[j.state]}</span>
                  </button>
                ))
              : "Chưa có công việc."}
        </section>
        {selected && <JobDetail key={selected} id={selected} user={user} />}
      </div>
    </>
  );
}
