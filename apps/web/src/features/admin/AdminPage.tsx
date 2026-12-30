import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, date, post, roles, type User } from "../../api";

interface Account {
  username: string;
  display_name: string;
  role: User["role"];
  active: boolean;
  open_cases: number;
}
interface Entry {
  id: number;
  actor: string;
  action: string;
  object_type: string;
  object_id: string;
  occurred_at: string;
}
export const logNames: Record<string, string> = {
  CASE_VIEW: "Mở hồ sơ",
  FILE_DOWNLOAD: "Tải tư liệu",
  FILE_SHARE: "Chia sẻ tư liệu",
  FILE_UNSHARE: "Ngừng chia sẻ tư liệu",
  LIMITS: "Đổi ngưỡng trạm đo",
  ACCOUNT_CREATE: "Tạo tài khoản",
  ACCOUNT_LOCK: "Khóa tài khoản",
  ACCOUNT_UNLOCK: "Mở khóa tài khoản",
};
export function AdminPage({ user }: { user: User }) {
  const cache = useQueryClient(),
    [tab, setTab] = useState<"accounts" | "log">("accounts"),
    [done, setDone] = useState("");
  const list = useQuery({
    queryKey: ["accounts"],
    queryFn: () => api<Account[]>("/quan-tri/tai-khoan"),
  });
  const log = useQuery({
    queryKey: ["access-log"],
    queryFn: () => api<Entry[]>("/quan-tri/nhat-ky"),
    enabled: tab === "log",
  });
  const refresh = () => cache.invalidateQueries({ queryKey: ["accounts"] });
  const create = useMutation({
    mutationFn: (data: FormData) =>
      post("/quan-tri/tai-khoan", Object.fromEntries(data)),
    onSuccess: refresh,
  });
  const state = useMutation({
    mutationFn: (a: Account) =>
      post("/quan-tri/tai-khoan/" + a.username, { active: !a.active }),
    onSuccess: refresh,
  });
  return (
    <>
      <h1>Quản trị</h1>
      <p className="hint">
        Tài khoản quản trị không mở được hồ sơ, tư liệu hay ảnh. Nhật ký chỉ
        hiện mã đối tượng.
      </p>
      <nav className="station-nav" aria-label="Mục quản trị">
        <button
          aria-pressed={tab === "accounts"}
          onClick={() => setTab("accounts")}
        >
          Tài khoản
        </button>
        <button aria-pressed={tab === "log"} onClick={() => setTab("log")}>
          Nhật ký truy cập
        </button>
      </nav>
      {tab === "accounts" ? (
        <>
          <details className="panel">
            <summary>Tạo tài khoản</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  data = new FormData(form);
                setDone("");
                create.mutate(data, {
                  onSuccess: () => {
                    setDone("Đã tạo tài khoản " + data.get("username") + ".");
                    form.reset();
                  },
                });
              }}
            >
              <label>
                Tên đăng nhập
                <input
                  name="username"
                  required
                  pattern="[a-z0-9]{4,30}"
                  title="4 đến 30 chữ thường không dấu hoặc số"
                  autoComplete="off"
                />
              </label>
              <label>
                Tên hiển thị
                <input name="name" required maxLength={80} />
              </label>
              <label>
                Vai trò
                <select name="role">
                  {Object.entries(roles)
                    .filter(([k]) => k !== "ADMIN")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Mật khẩu ban đầu
                <input
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              <button disabled={create.isPending}>Tạo tài khoản</button>
              {done && <p role="status">{done}</p>}
              {create.error && <p role="alert">{create.error.message}</p>}
            </form>
          </details>
          <section className="panel">
            <h2>Danh sách tài khoản</h2>
            {list.error && <p role="alert">{list.error.message}</p>}
            {state.error && <p role="alert">{state.error.message}</p>}
            {list.data?.map((a) => (
              <div className="file" key={a.username}>
                <div>
                  <strong>{a.display_name}</strong>
                  <br />
                  <small>
                    {a.username} · {roles[a.role]}
                    {a.open_cases > 0 &&
                      ` · đang phụ trách ${a.open_cases} hồ sơ`}
                    {!a.active && " · đã khóa"}
                  </small>
                </div>
                {a.username !== user.username && a.role !== "ADMIN" && (
                  <button
                    className="link"
                    disabled={state.isPending}
                    onClick={() => state.mutate(a)}
                    aria-label={(a.active ? "Khóa " : "Mở khóa ") + a.username}
                  >
                    {a.active ? "Khóa" : "Mở khóa"}
                  </button>
                )}
              </div>
            ))}
          </section>
        </>
      ) : (
        <section className="panel">
          <h2>200 lượt gần nhất</h2>
          {log.error && <p role="alert">{log.error.message}</p>}
          {log.isPending ? (
            <p>Đang tải…</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Thao tác</th>
                    <th>Mã đối tượng</th>
                  </tr>
                </thead>
                <tbody>
                  {log.data?.map((e) => (
                    <tr key={e.id}>
                      <td>{date(e.occurred_at)}</td>
                      <td>{e.actor}</td>
                      <td>{logNames[e.action] ?? e.action}</td>
                      <td>
                        {e.object_id.length > 20
                          ? e.object_id.slice(0, 8)
                          : e.object_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
