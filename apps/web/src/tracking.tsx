import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, post, labels, type User, type Grant } from "./api";
export function Tracking({ user }: { user: User }) {
  const cache = useQueryClient(),
    [notice, setNotice] = useState("");
  const list = useQuery({
    queryKey: ["tracking", user.username],
    queryFn: () => api<Grant[]>("/theo-doi"),
  });
  const refresh = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["tracking"] }),
      cache.invalidateQueries({ queryKey: ["cases"] }),
      cache.invalidateQueries({ queryKey: ["detail"] }),
    ]);
  };
  const ask = useMutation({
    mutationFn: (body: { code: string; reason: string }) =>
      post("/theo-doi", body),
    onSuccess: async () => {
      setNotice("Đã gửi yêu cầu kiểm tra mã và quyền theo dõi.");
      await refresh();
    },
  });
  const decide = useMutation({
    mutationFn: ({ g, state }: { g: Grant; state: string }) =>
      post("/theo-doi/" + g.case_id + "/" + g.username, { state }),
    onSuccess: refresh,
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    ask.mutate({
      code: String(f.get("code")),
      reason: String(f.get("reason")),
    });
  }
  return (
    <>
      <Link to="/">← Danh sách hồ sơ</Link>
      <h1>Quyền theo dõi</h1>
      {user.role === "FAMILY" && (
        <form className="panel form" onSubmit={submit}>
          <h2>Gửi đề nghị xác minh</h2>
          <label>
            Mã hồ sơ
            <input name="code" required maxLength={24} />
          </label>
          <label>
            Căn cứ đề nghị
            <textarea name="reason" required maxLength={400} />
          </label>
          <button disabled={ask.isPending}>Gửi yêu cầu</button>
          {notice && <p role="status">{notice}</p>}
        </form>
      )}
      <div className="panel">
        <h2>
          {user.role === "OFFICER" ? "Xử lý quyền theo dõi" : "Yêu cầu của tôi"}
        </h2>
        {list.isPending ? (
          <p>Đang tải…</p>
        ) : list.isError ? (
          <p role="alert">{list.error.message}</p>
        ) : !list.data.length ? (
          <p>Chưa có yêu cầu.</p>
        ) : (
          list.data.map((g) => (
            <article className="grant" key={g.case_id + g.username}>
              <span className="pill">{labels[g.state]}</span>
              <h3>
                {g.code} · {g.username}
              </h3>
              <p>{g.reason}</p>
              {user.role === "OFFICER" && (
                <div className="actions">
                  {(g.state === "REQUESTED"
                    ? ["GRANTED", "DENIED"]
                    : g.state === "GRANTED"
                      ? ["REVOKED"]
                      : []
                  ).map((s) => (
                    <button
                      type="button"
                      key={s}
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ g, state: s })}
                    >
                      {
                        {
                          GRANTED: "Cấp quyền",
                          DENIED: "Từ chối",
                          REVOKED: "Thu hồi",
                        }[s]
                      }
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))
        )}
      </div>
      {(ask.error || decide.error) && (
        <p role="alert">{(ask.error || decide.error)?.message}</p>
      )}
    </>
  );
}
