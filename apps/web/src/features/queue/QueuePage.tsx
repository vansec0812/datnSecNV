import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Archive,
  Inbox,
  Clock3,
  FolderOpen,
  Search,
  Plus,
  LayoutList,
  Columns3,
} from "lucide-react";
import { api, date, labels, type CaseRow, type User } from "../../api";
const groups = [
  { key: "all", name: "Tổng hồ sơ", icon: Archive },
  { key: "SUBMITTED", name: "Chờ tiếp nhận", icon: Inbox },
  { key: "WAITING", name: "Chờ bổ sung", icon: Clock3 },
  { key: "CLOSED", name: "Đã đóng", icon: FolderOpen },
];
const statuses = [
  "SUBMITTED",
  "RECEIVED",
  "REVIEW",
  "WAITING",
  "ANSWERED",
  "CLOSED",
];
export function QueuePage({ user }: { user: User }) {
  const q = useQuery({
    queryKey: ["cases", user.username],
    queryFn: () => api<CaseRow[]>("/ho-so"),
  });
  const [params, setParams] = useSearchParams(),
    [search, setSearch] = useState("");
  const all = q.data ?? [],
    status = params.get("status") || "all",
    board = params.get("view") === "board",
    mine = params.get("mine") === "1";
  function change(key: string, value: string) {
    setParams(
      (old) => {
        const p = new URLSearchParams(old);
        if (!value || value === "all") p.delete(key);
        else p.set(key, value);
        return p;
      },
      { replace: true },
    );
  }
  const rows = all.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (!mine || c.mine) &&
      (c.title + " " + c.code + " " + c.location)
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi").trim()),
  );
  function card(c: CaseRow) {
    return (
      <Link key={c.id} className="docket" to={"/ho-so/" + c.id}>
        <div>
          <small>{c.code}</small>
          <strong>{c.title}</strong>
          <span>
            {c.location}
            {user.role === "OFFICER" &&
              " · " +
                (c.assigned_name
                  ? "phụ trách " + c.assigned_name
                  : "chưa có người phụ trách")}
          </span>
        </div>
        <span className={"status s-" + c.status}>{labels[c.status]}</span>
        <time>{date(c.updated_at ?? c.created_at)}</time>
      </Link>
    );
  }
  return (
    <>
      <div className="section-head">
        <h1>{user.role === "OFFICER" ? "Bàn tiếp nhận" : "Hồ sơ của tôi"}</h1>
        {user.role === "REPORTER" && (
          <Link className="button" to="/gui-tin">
            <Plus size={17} />
            Gửi thông tin
          </Link>
        )}
        {user.role === "FAMILY" && (
          <Link className="button" to="/theo-doi">
            Xin quyền theo dõi
          </Link>
        )}
      </div>
      <div className="metrics">
        {groups.map(({ key, name, icon: Icon }) => (
          <button
            type="button"
            className="metric"
            aria-pressed={status === key}
            key={key}
            onClick={() => change("status", key)}
          >
            <Icon size={21} />
            <span>{name}</span>
            <b>
              {q.data
                ? key === "all"
                  ? all.length
                  : all.filter((c) => c.status === key).length
                : "—"}
            </b>
          </button>
        ))}
      </div>
      <section className="panel">
        <div className="toolbar">
          <label className="lookup">
            <Search size={18} />
            <input
              aria-label="Tìm hồ sơ"
              placeholder="Tìm mã, tiêu đề, địa danh"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Lọc trạng thái"
            value={status}
            onChange={(e) => change("status", e.target.value)}
          >
            <option value="all">Mọi trạng thái</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
          {user.role === "OFFICER" && (
            <label className="check">
              <input
                type="checkbox"
                checked={mine}
                onChange={(e) => change("mine", e.target.checked ? "1" : "")}
              />
              Tôi phụ trách
            </label>
          )}
          <div className="switch">
            <button
              aria-label="Dạng danh sách"
              aria-pressed={!board}
              onClick={() => change("view", "")}
            >
              <LayoutList size={17} />
            </button>
            <button
              aria-label="Dạng bảng theo trạng thái"
              aria-pressed={board}
              onClick={() => change("view", "board")}
            >
              <Columns3 size={17} />
            </button>
          </div>
        </div>
        {q.isPending ? (
          <p>Đang tải hồ sơ…</p>
        ) : q.isError ? (
          <p role="alert">{q.error.message}</p>
        ) : !rows.length ? (
          <div className="empty">
            <FolderOpen />
            <h3>
              {search || status !== "all" || mine
                ? "Không có hồ sơ phù hợp"
                : "Chưa có hồ sơ"}
            </h3>
            <p>
              {search || status !== "all" || mine
                ? "Thử từ khóa hoặc trạng thái khác."
                : "Hồ sơ bạn có quyền xem sẽ xuất hiện tại đây."}
            </p>
          </div>
        ) : board ? (
          <div className="board">
            {statuses
              .filter((s) => status === "all" || s === status)
              .map((s) => (
                <section key={s}>
                  <h3>
                    {labels[s]}{" "}
                    <small>{rows.filter((c) => c.status === s).length}</small>
                  </h3>
                  {rows.filter((c) => c.status === s).map(card)}
                </section>
              ))}
          </div>
        ) : (
          <div className="dockets">{rows.map(card)}</div>
        )}
      </section>
    </>
  );
}
