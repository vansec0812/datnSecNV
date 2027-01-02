import { ProgressStrip } from "./components/ProgressStrip";
import { DnaPanel } from "./features/dna/DnaPanel";
import { AiPanel } from "./features/ai/AiPanel";
import { Assignment, Leads, Notes, Requests } from "./features/CaseWork";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Paperclip, MapPin } from "lucide-react";
import { api, date, labels, post, type User, type Detail } from "./api";
const next: Record<string, string[]> = {
  SUBMITTED: ["RECEIVED"],
  RECEIVED: ["REVIEW"],
  REVIEW: ["WAITING", "ANSWERED"],
  ANSWERED: ["CLOSED", "REVIEW"],
  CLOSED: ["REVIEW"],
};
function ProgressForm({
  info,
  user,
  refresh,
}: {
  info: Detail;
  user: User;
  refresh: () => Promise<void>;
}) {
  const allowed =
    user.role === "OFFICER"
      ? (next[info.status] ?? [])
      : user.role === "REPORTER" && info.status === "WAITING"
        ? ["REVIEW"]
        : [];
  const [note, setNote] = useState("");
  const change = useMutation({
    mutationFn: (status: string) =>
      post("/ho-so/" + info.id + "/trang-thai", {
        status,
        message: note,
        version: info.version,
      }),
    onSuccess: async () => {
      setNote("");
      await refresh();
    },
  });
  if (!allowed.length) return null;
  return (
    <form
      className="panel form"
      onSubmit={(e) => {
        e.preventDefault();
        change.mutate(String(new FormData(e.currentTarget).get("status")));
      }}
    >
      <h2>
        {user.role === "REPORTER"
          ? "Bổ sung thông tin"
          : info.status === "CLOSED"
            ? "Mở lại hồ sơ"
            : "Cập nhật tiến độ"}
      </h2>
      {allowed.length > 1 ? (
        <label>
          Chuyển đến
          <select name="status" key={allowed.join()}>
            {allowed.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <input type="hidden" name="status" value={allowed[0]} />
          {user.role === "OFFICER" && (
            <p>
              Bước tiếp theo <strong>{labels[allowed[0]]}</strong>
            </p>
          )}
        </>
      )}
      <label>
        {user.role === "OFFICER"
          ? "Nội dung phản hồi được chia sẻ"
          : "Nội dung bổ sung dành cho cán bộ"}
        <textarea
          required
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button disabled={change.isPending}>
        {user.role === "REPORTER" ? "Gửi bổ sung" : "Lưu cập nhật"}
      </button>
      {change.error && (
        <p role="alert">
          {change.error.message}{" "}
          <button type="button" className="link" onClick={refresh}>
            Tải lại
          </button>
        </p>
      )}
    </form>
  );
}
function Files({
  info,
  user,
  refresh,
}: {
  info: Detail;
  user: User;
  refresh: () => Promise<void>;
}) {
  const upload = useMutation({
    mutationFn: (form: FormData) =>
      api("/ho-so/" + info.id + "/tep", { method: "POST", body: form }),
    onSuccess: refresh,
  });
  const share = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) =>
      api("/tep/" + id + "/chia-se?shared=" + value, { method: "PUT" }),
    onSuccess: refresh,
  });
  const check = useMutation({
    mutationFn: () =>
      api<{ id: string; name: string; state: string }[]>(
        "/ho-so/" + info.id + "/toan-ven",
      ),
  });
  const wrong = check.data?.filter((f) =>
      ["MISSING", "CHANGED"].includes(f.state),
    ),
    unknown = check.data?.filter((f) => f.state === "UNKNOWN").length;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    upload.mutate(new FormData(form), { onSuccess: () => form.reset() });
  }
  return (
    <section className="panel">
      <h2>
        <Paperclip size={20} /> Tư liệu đính kèm
      </h2>
      {info.files.length === 0 && <p>Chưa có tư liệu hiển thị.</p>}
      {info.files.map((f) => (
        <div className="file" key={f.id}>
          <div>
            <a href={"/api/tep/" + f.id}>{f.original_name}</a>
            <br />
            <small>
              {f.size_bytes < 1024 * 1024
                ? Math.ceil(f.size_bytes / 1024) + " KB"
                : (f.size_bytes / 1024 / 1024).toFixed(1).replace(".", ",") +
                  " MB"}
              {f.created_at && " · " + date(f.created_at)}
            </small>
          </div>
          {user.role === "OFFICER" && (
            <button
              className="link"
              disabled={share.isPending}
              onClick={() => share.mutate({ id: f.id, value: !f.shared })}
            >
              {f.shared ? "Ngừng chia sẻ" : "Chia sẻ với thân nhân"}
            </button>
          )}
        </div>
      ))}
      {user.role === "OFFICER" && info.files.length > 0 && (
        <p>
          <button
            className="link"
            disabled={check.isPending}
            onClick={() => check.mutate()}
          >
            Kiểm tra tệp còn nguyên vẹn
          </button>
        </p>
      )}
      {wrong &&
        (wrong.length ? (
          <p role="alert">
            Không còn khớp bản đã nhận: {wrong.map((f) => f.name).join(", ")}.
            Không dùng các tệp này, hãy phục hồi từ bản sao lưu.
          </p>
        ) : (
          <p role="status">
            Các tệp khớp mã SHA-256 ghi lúc nhận.
            {!!unknown &&
              ` ${unknown} tệp cũ chưa có mã nên không kiểm tra được.`}
          </p>
        ))}
      {check.error && <p role="alert">{check.error.message}</p>}
      {user.role !== "FAMILY" && info.status !== "CLOSED" && (
        <form onSubmit={submit}>
          <label>
            Tệp JPG, PNG hoặc PDF · tối đa 10 MB
            <input
              type="file"
              name="file"
              accept=".jpg,.jpeg,.png,.pdf"
              required
            />
          </label>
          <button disabled={upload.isPending}>Đính kèm</button>
        </form>
      )}
      {(share.error || upload.error) && (
        <p role="alert">{(share.error || upload.error)?.message}</p>
      )}
    </section>
  );
}
export function CaseDetail({ user }: { user: User }) {
  const { id } = useParams(),
    cache = useQueryClient();
  const q = useQuery({
    queryKey: ["detail", user.username, id],
    queryFn: () => api<Detail>("/ho-so/" + id + "/tien-do"),
  });
  async function refresh() {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["detail"] }),
      cache.invalidateQueries({ queryKey: ["cases"] }),
    ]);
  }
  if (q.isError)
    return (
      <>
        <Link to="/">← Danh sách hồ sơ</Link>
        <p role="alert">{q.error.message}</p>
      </>
    );
  if (!q.data) return <p>Đang tải hồ sơ…</p>;
  const info = q.data;
  return (
    <>
      <Link to="/">← Danh sách hồ sơ</Link>
      <p className="eyebrow dark case-code">{info.code}</p>
      <h1>{info.title}</h1>
      <p className="place">
        <MapPin size={16} />
        {info.location} <span className="pill">{labels[info.status]}</span>
      </p>
      {user.role === "OFFICER" && (
        <p>
          <Link to={"/tro-ly?ho-so=" + info.id}>Hỏi trợ lý về hồ sơ này</Link>
        </p>
      )}
      <ProgressStrip status={info.status} />
      <div className="columns">
        <div>
          {info.story && (
            <section className="panel">
              <h2>Thông tin đã gửi</h2>
              <p className="pre">{info.story}</p>
              <small>Nguồn · {info.source_note}</small>
            </section>
          )}
          <section className="panel">
            <h2>Dòng thời gian</h2>
            <ol className="timeline">
              {info.events.map((e, i) => (
                <li key={i}>
                  <small>{date(e.created_at)}</small>
                  <h3>{labels[e.status]}</h3>
                  <p className="pre">{e.message}</p>
                </li>
              ))}
            </ol>
          </section>
          {user.role === "OFFICER" && <Notes info={info} refresh={refresh} />}
        </div>
        <aside>
          {user.role === "OFFICER" && (
            <Assignment info={info} user={user} refresh={refresh} />
          )}
          {(user.role !== "OFFICER" ||
            !info.assigned_to ||
            info.assigned_to === user.username) && (
            <ProgressForm info={info} user={user} refresh={refresh} />
          )}
          <Requests info={info} user={user} refresh={refresh} />
          <Files info={info} user={user} refresh={refresh} />
        </aside>
      </div>
      {user.role === "OFFICER" && <Leads caseId={info.id} />}
      {(user.role === "OFFICER" || user.role === "FAMILY") && (
        <DnaPanel status={info.status} caseId={info.id} user={user} />
      )}
      {user.role === "OFFICER" && <AiPanel info={info} />}
    </>
  );
}
