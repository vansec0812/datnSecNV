import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, date, post, type Detail, type User } from "../api";
import { logNames } from "./admin/AdminPage";

export function Assignment({
  info,
  user,
  refresh,
}: {
  info: Detail;
  user: User;
  refresh: () => Promise<void>;
}) {
  const officers = useQuery({
    queryKey: ["officers"],
    queryFn: () =>
      api<{ username: string; display_name: string }[]>("/ho-so/can-bo"),
  });
  const assign = useMutation({
    mutationFn: (username: string) =>
      post("/ho-so/" + info.id + "/phu-trach", { username }),
    onSuccess: refresh,
  });
  const mine = info.assigned_to === user.username;
  const others = officers.data?.filter(
    (o) => o.username !== info.assigned_to && o.username !== user.username,
  );
  return (
    <section className="panel">
      <h2>Phụ trách</h2>
      <p>
        {info.assigned_to
          ? mine
            ? "Bạn đang phụ trách hồ sơ này."
            : info.assigned_name + " đang phụ trách."
          : "Chưa có người phụ trách. Người xử lý bước đầu tiên sẽ nhận hồ sơ."}
      </p>
      <div className="actions">
        {!mine && (
          <button
            disabled={assign.isPending}
            onClick={() => assign.mutate(user.username)}
          >
            Nhận phụ trách
          </button>
        )}
        {others?.map((o) => (
          <button
            key={o.username}
            className="quiet"
            disabled={assign.isPending}
            onClick={() => assign.mutate(o.username)}
          >
            Giao cho {o.display_name}
          </button>
        ))}
      </div>
      {assign.error && <p role="alert">{assign.error.message}</p>}
    </section>
  );
}

export function Requests({
  info,
  user,
  refresh,
}: {
  info: Detail;
  user: User;
  refresh: () => Promise<void>;
}) {
  const base = "/ho-so/" + info.id + "/de-nghi",
    officer = user.role === "OFFICER";
  const send = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: string }) =>
      post(base + (id ? "/" + id : ""), { body }),
    onSuccess: refresh,
  });
  const canAsk =
    !officer &&
    ["ANSWERED", "CLOSED"].includes(info.status) &&
    !info.requests.some((r) => !r.reply);
  if (!info.requests.length && !canAsk) return null;
  return (
    <section className="panel">
      <h2>Đề nghị xem lại</h2>
      {info.requests.map((r) => (
        <article className="grant" key={r.id}>
          <small>
            {officer && r.username + " · "}
            {date(r.created_at)}
          </small>
          <p className="pre">{r.body}</p>
          {r.reply ? (
            <p className="pre">
              <strong>Trả lời · </strong>
              {r.reply}
            </p>
          ) : officer ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send.mutate({
                  id: r.id,
                  body: String(new FormData(e.currentTarget).get("body")),
                });
              }}
            >
              <label>
                Trả lời người đề nghị
                <textarea name="body" required maxLength={2000} />
              </label>
              <button disabled={send.isPending}>Gửi trả lời</button>
            </form>
          ) : (
            <p className="hint">Đang chờ cán bộ trả lời.</p>
          )}
        </article>
      ))}
      {canAsk && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            send.mutate(
              { body: String(new FormData(form).get("body")) },
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <label>
            Điểm chưa rõ hoặc căn cứ mới
            <textarea name="body" required maxLength={2000} />
          </label>
          <button disabled={send.isPending}>Gửi đề nghị</button>
        </form>
      )}
      {send.error && <p role="alert">{send.error.message}</p>}
    </section>
  );
}

export function Notes({
  info,
  refresh,
}: {
  info: Detail;
  refresh: () => Promise<void>;
}) {
  const [showLog, setShowLog] = useState(false);
  const add = useMutation({
    mutationFn: (body: string) =>
      post("/ho-so/" + info.id + "/ghi-chu", { body }),
    onSuccess: refresh,
  });
  const log = useQuery({
    queryKey: ["case-log", info.id],
    queryFn: () =>
      api<{ actor: string; action: string; occurred_at: string }[]>(
        "/ho-so/" + info.id + "/nhat-ky",
      ),
    enabled: showLog,
  });
  return (
    <section className="panel">
      <h2>Ghi chú nội bộ</h2>
      <p className="hint">
        Chỉ cán bộ đọc được. Ghi chú đã lưu không sửa hay xóa.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          add.mutate(String(new FormData(form).get("body")), {
            onSuccess: () => form.reset(),
          });
        }}
      >
        <label>
          Nội dung ghi chú
          <textarea name="body" required maxLength={2000} />
        </label>
        <button disabled={add.isPending}>Thêm ghi chú</button>
        {add.error && <p role="alert">{add.error.message}</p>}
      </form>
      {info.notes?.map((n) => (
        <article className="grant" key={n.id}>
          <small>
            {n.actor} · {date(n.created_at)}
          </small>
          <p className="pre">{n.body}</p>
        </article>
      ))}
      <details onToggle={(e) => setShowLog(e.currentTarget.open)}>
        <summary>Ai đã mở hồ sơ này</summary>
        {log.error && <p role="alert">{log.error.message}</p>}
        {log.data?.map((l, i) => (
          <p key={i}>
            <small>
              {date(l.occurred_at)} · {l.actor} ·{" "}
              {logNames[l.action] ?? l.action}
            </small>
          </p>
        ))}
      </details>
    </section>
  );
}

interface Lead {
  id: string;
  note: string;
  linked_by: string;
  linked_at: string;
  removed_by: string | null;
  removed_at: string | null;
  remove_reason: string | null;
  position: string;
  inscription: string | null;
  reviewed_by: string;
  area: string;
  cemetery: string;
  jpeg: string | null;
}
export function Leads({ caseId }: { caseId: string }) {
  const base = "/ho-so/" + caseId + "/dau-moi",
    cache = useQueryClient();
  const q = useQuery({
    queryKey: ["leads", caseId],
    queryFn: () => api<Lead[]>(base),
  });
  const remove = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post(base + "/" + id + "/go", { reason }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["leads"] }),
  });
  return (
    <section className="panel">
      <h2>Đầu mối từ thực địa</h2>
      <p className="hint">
        Ảnh bia đã duyệt ở mục Kiểm kê nghĩa trang. Đây là manh mối cần xác
        minh, không phải kết luận danh tính.
      </p>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.data && !q.data.length && <p>Chưa gắn ảnh nào.</p>}
      {q.data?.map((l) => (
        <article
          className="grant lead"
          key={l.id}
          data-removed={!!l.removed_at}
        >
          {l.jpeg && !l.removed_at && (
            <img
              src={"data:image/jpeg;base64," + l.jpeg}
              alt={"Ảnh bia ở vị trí " + l.position}
            />
          )}
          <div>
            <strong>
              {l.cemetery} · khu {l.area} · {l.position}
            </strong>
            {l.inscription && <p className="pre">{l.inscription}</p>}
            <p className="pre">{l.note}</p>
            <small>
              {l.linked_by} gắn lúc {date(l.linked_at)} · ảnh do {l.reviewed_by}{" "}
              duyệt
            </small>
            {l.removed_at ? (
              <p>
                <small>
                  {l.removed_by} đã gỡ lúc {date(l.removed_at)} ·{" "}
                  {l.remove_reason}
                </small>
              </p>
            ) : (
              <details>
                <summary>Gỡ khỏi hồ sơ</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    remove.mutate({
                      id: l.id,
                      reason: String(
                        new FormData(e.currentTarget).get("reason"),
                      ),
                    });
                  }}
                >
                  <label>
                    Lý do gỡ
                    <input name="reason" required maxLength={1000} />
                  </label>
                  <button disabled={remove.isPending}>Gỡ đầu mối</button>
                </form>
              </details>
            )}
          </div>
        </article>
      ))}
      {remove.error && <p role="alert">{remove.error.message}</p>}
    </section>
  );
}
