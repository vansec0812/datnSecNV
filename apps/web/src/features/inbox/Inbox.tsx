import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { api, date, type User } from "../../api";

interface Item {
  id: number;
  title: string;
  link: string;
  created_at: string;
  read_at: string | null;
}
function useInbox(user: User) {
  return useQuery({
    queryKey: ["inbox", user.username],
    queryFn: () => api<{ unread: number; items: Item[] }>("/hop-viec"),
    refetchInterval: 30000,
  });
}
export function InboxBell({ user }: { user: User }) {
  const unread = useInbox(user).data?.unread ?? 0;
  return (
    <Link
      to="/hop-viec"
      className="bell"
      aria-label={unread ? `Hộp việc, ${unread} mục chưa xem` : "Hộp việc"}
    >
      <Bell size={19} />
      {unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}
    </Link>
  );
}
export function InboxPage({ user }: { user: User }) {
  const q = useInbox(user),
    cache = useQueryClient(),
    go = useNavigate();
  const read = useMutation({
    mutationFn: (id?: number) =>
      api("/hop-viec/da-xem" + (id ? "?id=" + id : ""), { method: "POST" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["inbox"] }),
  });
  return (
    <>
      <div className="section-head">
        <h1>Hộp việc</h1>
        {!!q.data?.unread && (
          <button
            className="link"
            disabled={read.isPending}
            onClick={() => read.mutate(undefined)}
          >
            Đánh dấu tất cả đã xem
          </button>
        )}
      </div>
      <section className="panel">
        {q.isPending ? (
          <p>Đang tải…</p>
        ) : q.isError ? (
          <p role="alert">{q.error.message}</p>
        ) : !q.data.items.length ? (
          <div className="empty">
            <Bell />
            <h3>Chưa có việc mới</h3>
            <p>
              Khi hồ sơ, công việc hoặc trạm đo có thay đổi, bạn sẽ thấy ở đây.
            </p>
          </div>
        ) : (
          <ul className="inbox">
            {q.data.items.map((n) => (
              <li key={n.id}>
                <button
                  data-unread={!n.read_at}
                  onClick={() => {
                    if (!n.read_at) read.mutate(n.id);
                    go(n.link);
                  }}
                >
                  <strong>{n.title}</strong>
                  <small>
                    {!n.read_at && "Chưa xem · "}
                    {date(n.created_at)}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        {read.error && <p role="alert">{read.error.message}</p>}
      </section>
    </>
  );
}
