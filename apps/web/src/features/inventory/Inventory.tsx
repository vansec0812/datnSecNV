import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Check,
  CheckCheck,
  ClipboardList,
  Plus,
  RotateCcw,
  Radio,
} from "lucide-react";
import { api, post, date, type CaseRow, type User } from "../../api";
import { Link } from "react-router-dom";
import { Camera } from "./Camera";
import type { Source } from "./scanner";
import "./inventory.css";

interface Run {
  id: string;
  created_at: string;
  owner: string;
  assignee: string;
  online: boolean;
  closed_at: string | null;
  area: string;
}
interface Area {
  code: string;
  name: string;
  cemetery: string;
  positions: number;
}
interface Entry {
  event_id: string;
  position: string;
  state: keyof typeof labels;
  jpeg: string;
  ocr: string | null;
  model: string | null;
}
interface Observation {
  id: string;
  actor: string;
  source: Source;
  detection: "QR" | "HOG_MLP_V1";
  position: string;
  outcome: keyof typeof outcomes;
  sharpness: number;
  received_at: string;
  decision?: "APPROVED" | "RETAKE";
  reviewed_by?: string;
  inscription?: string;
}
interface RecordBook {
  run: Run;
  slots: Entry[];
  events: Observation[];
  positions: string[];
}
const labels = {
  BLUR: "Ảnh mờ",
  PENDING: "Đang đọc",
  REVIEW: "Chờ duyệt",
  RETAKE: "Quét lại",
  APPROVED: "Đã duyệt",
};
const outcomes = { BLUR: "Ảnh mờ", CLEAR: "Đủ nét", DUPLICATE: "Trùng" };
const sources = {
  FILE: "Tệp video",
  DEMO: "Lượt đầu",
  EXTRA: "Quét bù",
  CAMERA: "Webcam",
};
const base = "/kiem-ke";

export default function Inventory({ user }: { user: User }) {
  const client = useQueryClient();
  const staff = user.role === "OFFICER";
  const [assignee, setAssignee] = useState("");
  const [area, setArea] = useState("A");
  const areas = useQuery({
    queryKey: ["areas"],
    queryFn: () => api<Area[]>(base + "/khu"),
    enabled: staff,
  });
  const volunteers = useQuery({
    queryKey: ["staff", "VOLUNTEER"],
    queryFn: () =>
      api<{ username: string; display_name: string }[]>(
        "/cong-viec/nhan-su?kind=VOLUNTEER",
      ),
    enabled: staff,
  });
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useQuery({
    queryKey: ["inventory"],
    queryFn: () => api<Run[]>(base),
    refetchInterval: busy ? false : 8000,
  });
  const create = useMutation({
    mutationFn: () =>
      post<{ id: string }>(base, {
        volunteer: !!assignee,
        assignee: assignee || null,
        area,
      }),
    onSuccess: (data) => {
      select(data.id);
      void client.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
  const id = selected || list.data?.[0]?.id;
  // Keep a second assignment from replacing the live session on a background refresh.
  useEffect(() => {
    if (id && !selected) select(id);
  }, [id, selected]);
  return (
    <div className="inventory">
      <div className="inv-head">
        <div>
          <h1>Kiểm kê nghĩa trang</h1>
          <p>Chụp bia, đối chiếu từng ô, rồi gắn ảnh đã duyệt vào hồ sơ.</p>
        </div>
        {staff && (
          <div className="inv-controls">
            <select
              aria-label="Khu kiểm kê"
              value={area}
              disabled={busy || create.isPending}
              onChange={(e) => setArea(e.target.value)}
            >
              {areas.data?.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.name} · {x.positions} vị trí
                </option>
              ))}
            </select>
            <select
              aria-label="Người quét phiên mới"
              value={assignee}
              disabled={busy || create.isPending}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="">Tôi trực tiếp quét</option>
              {volunteers.data?.map((v) => (
                <option key={v.username} value={v.username}>
                  Giao {v.display_name}
                </option>
              ))}
            </select>
            <button
              onClick={() => create.mutate()}
              disabled={busy || create.isPending}
            >
              <Plus size={17} /> Tạo phiên
            </button>
          </div>
        )}
      </div>
      {create.error && <p role="alert">{create.error.message}</p>}
      {list.isPending ? (
        <p>Đang tải danh sách phiên…</p>
      ) : !list.data ? (
        <p role="alert">{list.error?.message}</p>
      ) : !id ? (
        <div className="inv-empty">
          <ClipboardList size={36} />
          <h2>{staff ? "Bắt đầu kiểm kê" : "Chưa có phiên được giao"}</h2>
          <p>
            {staff
              ? "Tạo phiên để phát hiện bia trên video hoặc webcam. Kiểm tra ảnh và chọn ô tương ứng trên sơ đồ."
              : "Khi cán bộ giao việc, phiên kiểm kê sẽ hiện ở đây."}
          </p>
          <img alt="Bia mô phỏng không QR" src="/the-kiem-ke/bia-mau.png" />
        </div>
      ) : (
        <>
          <div className="inv-switch">
            <select
              aria-label="Chọn phiên"
              value={id}
              disabled={busy}
              onChange={(e) => select(e.target.value)}
            >
              {list.data.map((r) => (
                <option key={r.id} value={r.id}>
                  Khu {r.area} · {date(r.created_at)} · {r.id.slice(0, 6)}
                  {r.closed_at ? " · đã đóng" : ""}
                </option>
              ))}
            </select>
            <button
              className="inv-secondary"
              onClick={() => void list.refetch()}
            >
              Làm mới
            </button>
          </div>
          <Session key={id} id={id} user={user} busy={busy} setBusy={setBusy} />
        </>
      )}
    </div>
  );
}

function Session({
  id,
  user,
  busy,
  setBusy,
}: {
  id: string;
  user: User;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const client = useQueryClient();
  const path = base + "/" + id;
  const [chosen, setFocus] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const query = useQuery({
    queryKey: ["book", id],
    queryFn: () => api<RecordBook>(path),
    refetchInterval: (q) => (q.state.data?.run.closed_at ? false : 2500),
  });
  const reload = useCallback(() => {
    void client.invalidateQueries({ queryKey: ["book", id] });
  }, [client, id]);
  const action = useMutation({
    mutationFn: ({
      type,
      event,
      approve,
      inscription,
    }: {
      type: "review" | "close";
      event?: string;
      approve?: boolean;
      inscription?: string;
    }) => post(path + "/" + type, { event, approve, inscription }),
    onSuccess: reload,
    onError: reload,
  });
  const data = query.data;
  if (!data) return <p>{query.error?.message ?? "Đang tải sơ đồ…"}</p>;
  const { run, slots, events, positions } = data;
  const total = positions.length,
    focus = chosen || positions[0];
  const owner = user.username === run.owner;
  const operator = user.username === run.assignee;
  const closed = !!run.closed_at;
  const approved = slots.filter((s) => s.state === "APPROVED").length;
  const clear = slots.filter((s) =>
    ["REVIEW", "APPROVED", "PENDING"].includes(s.state),
  ).length;
  const duplicates = events.filter((e) => e.outcome === "DUPLICATE").length;
  const slot = slots.find((s) => s.position === focus);
  const capture = events.find((e) => e.id === slot?.event_id);
  const missing = positions.filter((p) => !slots.some((s) => s.position === p));
  const redo = slots
    .filter((s) => s.state === "BLUR" || s.state === "RETAKE")
    .map((s) => s.position);
  const match = slot?.ocr?.trim().toUpperCase() === focus;
  function decide(approve: boolean) {
    action.mutate({
      type: "review",
      event: slot?.event_id,
      approve,
      inscription: approve && slot ? drafts[slot.event_id]?.trim() : undefined,
    });
  }
  return (
    <>
      <div className="inv-line">
        <strong>
          {closed
            ? "Đã đóng phiên"
            : operator
              ? "Bạn phụ trách quét"
              : "Đã giao cho " + run.assignee}
        </strong>
        {!closed && (
          <span>
            <Radio size={16} />
            {run.online
              ? "Có tín hiệu trong 12 giây qua"
              : "Chưa có tín hiệu gần đây"}
          </span>
        )}
      </div>
      {query.error && (
        <p role="alert">Đang hiển thị dữ liệu lần gần nhất. Chờ kết nối lại.</p>
      )}
      <div className="inv-grid">
        {operator && !closed ? (
          <Camera
            path={path}
            updated={reload}
            busy={setBusy}
            positions={[...missing, ...redo]}
            focus={setFocus}
            cards={run.area === "A"}
          />
        ) : (
          <div className="inv-summary">
            <ClipboardList size={32} />
            <h2>{closed ? `Đã duyệt đủ ${total} vị trí` : "Theo dõi từ xa"}</h2>
            <p>
              {closed
                ? "Hoàn tất lúc " + date(run.closed_at!)
                : "Tình nguyện viên quét thẻ tại máy của mình. Sơ đồ tự cập nhật khi có lượt mới."}
            </p>
            <p>Người quét · {run.assignee}</p>
            <p>Người duyệt · {run.owner}</p>
          </div>
        )}
        <section className="inv-map">
          <h2>Sơ đồ khu {run.area}</h2>
          <div className="inv-stats">
            <span>
              <b>
                {clear}/{total}
              </b>{" "}
              ảnh rõ
            </span>
            <span>
              <b>
                {approved}/{total}
              </b>{" "}
              đã duyệt
            </span>
            <span>
              <b>{duplicates}</b> lượt trùng
            </span>
          </div>
          <div className="inv-slots">
            {positions.map((p) => {
              const state = slots.find((s) => s.position === p)?.state;
              return (
                <button
                  aria-pressed={focus === p}
                  key={p}
                  data-state={state}
                  onClick={() => setFocus(p)}
                >
                  <b>{p}</b>
                  <span>{state ? labels[state] : "Chưa thấy"}</span>
                </button>
              );
            })}
          </div>
          <div className="inv-next">
            {redo.length > 0 && <div>Cần quét lại · {redo.join(", ")}</div>}
            {missing.length > 0 && <div>Chưa thấy · {missing.join(", ")}</div>}
            {clear === total && (
              <div>
                {approved === total
                  ? "Tất cả vị trí đã được duyệt."
                  : "Đã đủ ảnh rõ. Chọn từng ô để đối chiếu."}
              </div>
            )}
          </div>
        </section>
      </div>
      <section className="inv-review">
        <div className="inv-preview">
          {slot ? (
            <img
              alt={
                (capture?.detection === "HOG_MLP_V1"
                  ? "Ảnh bia "
                  : "Vùng chữ ") + focus
              }
              src={"data:image/jpeg;base64," + slot.jpeg}
            />
          ) : (
            <span>{focus}</span>
          )}
        </div>
        <div>
          <h2>Đối chiếu {focus}</h2>
          {!slot ? (
            <p>
              Chưa có ảnh của ô {focus}. Quét bia và xác nhận vị trí tương ứng.
            </p>
          ) : (
            <>
              <p>
                {capture?.detection === "HOG_MLP_V1"
                  ? "Bia do AI phát hiện · Ô đã chọn"
                  : "QR"}{" "}
                <b>{focus}</b> · Độ nét {capture?.sharpness} ·{" "}
                {labels[slot.state]}
              </p>
              <p>
                {slot.state === "BLUR" ? (
                  "Ảnh mờ, cần quét lại trước khi đọc chữ."
                ) : slot.state === "PENDING" ? (
                  "PaddleOCR đang đọc vùng chữ…"
                ) : slot.ocr ? (
                  <>
                    {slot.model} đọc{" "}
                    <strong className="vision-ocr">{slot.ocr}</strong>
                    {capture?.detection === "QR" &&
                      (match ? " · Khớp mã" : " · Khác mã, hãy kiểm tra ảnh")}
                  </>
                ) : (
                  "AI chưa đọc được. Hãy đối chiếu thủ công."
                )}
              </p>
              {owner &&
                !closed &&
                slot.state === "REVIEW" &&
                capture?.detection === "HOG_MLP_V1" && (
                  <label className="vision-transcript">
                    Chữ đã đối chiếu trên bia
                    <textarea
                      rows={3}
                      maxLength={1200}
                      value={drafts[slot.event_id] ?? ""}
                      disabled={action.isPending}
                      onChange={(e) =>
                        setDrafts({
                          ...drafts,
                          [slot.event_id]: e.target.value,
                        })
                      }
                      placeholder="Chỉ ghi phần bạn đọc rõ. Để trống nếu chỉ duyệt ảnh."
                    />
                  </label>
                )}
              {capture?.inscription && (
                <p>
                  Chữ đã đối chiếu{" "}
                  <strong className="vision-ocr">{capture.inscription}</strong>
                </p>
              )}
              {capture?.reviewed_by && (
                <small>Người kiểm tra · {capture.reviewed_by}</small>
              )}
            </>
          )}
        </div>
        {owner && !closed && slot?.state === "REVIEW" && (
          <div className="inv-decisions">
            <button disabled={action.isPending} onClick={() => decide(true)}>
              <Check size={16} /> Duyệt {focus}
            </button>
            <button
              disabled={action.isPending}
              className="inv-secondary"
              onClick={() => decide(false)}
            >
              <RotateCcw size={16} /> Yêu cầu quét lại
            </button>
          </div>
        )}
      </section>
      {action.error && <p role="alert">{action.error.message}</p>}
      {owner && slot?.state === "APPROVED" && (
        <LinkCase
          key={slot.event_id}
          run={id}
          event={slot.event_id}
          position={focus}
          user={user}
        />
      )}
      <div className="inv-finish">
        <p>
          Chỉ xác nhận việc kiểm kê mô phỏng. Kết quả không xác định danh tính
          liệt sĩ.
        </p>
        {owner && !closed && (
          <button
            disabled={approved !== total || action.isPending || busy}
            onClick={() => action.mutate({ type: "close" })}
          >
            <CheckCheck size={17} /> Đóng phiên
          </button>
        )}
      </div>
      <details className="inv-log">
        <summary>Nhật ký quét ({events.length})</summary>
        {events.map((e) => (
          <div key={e.id}>
            <b>{e.position}</b>
            <span>
              {outcomes[e.outcome]}
              {e.decision ? " · " + labels[e.decision] : ""}
            </span>
            <span>
              {e.detection === "HOG_MLP_V1" ? "Bia AI" : "QR"} ·{" "}
              {e.detection === "HOG_MLP_V1" && e.source === "DEMO"
                ? "Video mẫu"
                : sources[e.source]}{" "}
              · {e.actor}
            </span>
            <time>{date(e.received_at)}</time>
          </div>
        ))}
      </details>
    </>
  );
}

function LinkCase({
  run,
  event,
  position,
  user,
}: {
  run: string;
  event: string;
  position: string;
  user: User;
}) {
  const client = useQueryClient();
  const cases = useQuery({
    queryKey: ["cases", user.username],
    queryFn: () => api<CaseRow[]>("/ho-so"),
  });
  const link = useMutation({
    mutationFn: ({ caseId, note }: { caseId: string; note: string }) =>
      post("/ho-so/" + caseId + "/dau-moi", { run, event, note }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["leads"] }),
  });
  return (
    <details className="inv-link">
      <summary>Gắn ảnh {position} vào hồ sơ</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          link.mutate({
            caseId: String(f.get("caseId")),
            note: String(f.get("note")),
          });
        }}
      >
        <label>
          Hồ sơ cần xác minh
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
        <label>
          Vì sao ảnh này liên quan
          <textarea name="note" required maxLength={1000} />
        </label>
        <button disabled={link.isPending}>Gắn vào hồ sơ</button>
        {link.isSuccess && (
          <p role="status">
            Đã gắn. <Link to={"/ho-so/" + link.variables.caseId}>Mở hồ sơ</Link>
          </p>
        )}
        {link.error && <p role="alert">{link.error.message}</p>}
      </form>
    </details>
  );
}
