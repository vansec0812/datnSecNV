import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, date, post, type User } from "../../api";
import { alertNames, number } from "./StationPanel";

export interface Shipment {
  id: string;
  code: string;
  station: string;
  state: "PREPARED" | "IN_TRANSIT" | "RECEIVED" | "QUARANTINED" | "CANCELLED";
  version: number;
  sender: string;
  receiver: string | null;
  item_count?: number;
  created_at: string;
  departed_at: string | null;
  received_at: string | null;
  content: "REMAINS" | "RELATIVE";
  collected_at: string | null;
  store_before?: string;
  case_id?: string;
  case_code?: string;
  destination?: string;
}
interface Full extends Shipment {
  seal_code?: string;
  events: {
    action: string;
    note: string;
    actor: string;
    occurred_at: string;
  }[];
  journey: {
    samples: number;
    t_min?: number;
    t_max?: number;
    h_min?: number;
    h_max?: number;
    alerts: { kind: string; opened_at: string; closed_at: string | null }[];
  };
}
const states = {
  PREPARED: "Đang chuẩn bị",
  IN_TRANSIT: "Đang vận chuyển",
  RECEIVED: "Đã nhận",
  QUARANTINED: "Cách ly để kiểm tra",
  CANCELLED: "Đã hủy",
};
const span = (a: number, b: number) =>
  a === b ? number(a) : number(a) + " đến " + number(b);
const steps: Record<string, string> = {
  CREATE: "Lập kiện",
  DEPART: "Rời nơi gửi",
  RECEIVE: "Kiểm tra khi nhận",
  RELEASE: "Kết thúc cách ly",
  CANCEL: "Hủy kiện",
};
const contents = { REMAINS: "Mẫu hài cốt", RELATIVE: "Mẫu thân nhân" };
/** Mẫu thân nhân phải vào bảo quản dài hạn trong 72 giờ kể từ khi thu. */
function StoreLimit({ s }: { s: Shipment }) {
  if (!s.store_before || s.state === "CANCELLED") return null;
  const end = Date.parse(s.received_at ?? new Date().toISOString()),
    hours = (Date.parse(s.store_before) - end) / 3600000;
  return (
    <p className="due" data-late={hours < 0}>
      Cần bảo quản dài hạn trước {date(s.store_before)}
      {s.received_at
        ? hours < 0
          ? " · khi nhận đã quá hạn"
          : " · đã nhận trong hạn"
        : hours < 0
          ? " · đã quá 72 giờ"
          : " · còn " + Math.floor(hours) + " giờ"}
    </p>
  );
}
export function NewShipment({ referralId }: { referralId: string }) {
  const cache = useQueryClient(),
    [content, setContent] = useState("REMAINS");
  const stations = useQuery({
    queryKey: ["stations"],
    queryFn: () =>
      api<{ code: string; name: string; kind: string }[]>("/iot/stations"),
  });
  const list = useQuery({
    queryKey: ["shipments", referralId],
    queryFn: () => api<Shipment[]>("/kien?referral=" + referralId),
  });
  const create = useMutation({
    mutationFn: (data: FormData) =>
      post("/kien", {
        ...Object.fromEntries(data),
        referralId,
        itemCount: Number(data.get("itemCount")),
        collectedAt: data.get("collectedAt")
          ? new Date(String(data.get("collectedAt"))).toISOString()
          : null,
      }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["shipments"] }),
  });
  const open = list.data?.some((s) =>
    ["PREPARED", "IN_TRANSIT", "QUARANTINED"].includes(s.state),
  );
  return (
    <div className="sub-block">
      <h3>Kiện bàn giao</h3>
      {list.data?.map((s) => (
        <p key={s.id}>
          <Link to={"/bao-quan?kien=" + s.id}>{s.code}</Link> ·{" "}
          {states[s.state]} · hộp {s.station}
        </p>
      ))}
      {list.data && !open && (
        <details>
          <summary>Lập kiện có niêm phong và hộp đo</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate(new FormData(e.currentTarget));
            }}
          >
            <label>
              Hộp vận chuyển
              <select name="station" required>
                {stations.data
                  ?.filter((s) => s.kind === "TRANSPORT")
                  .map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Loại mẫu trong kiện
              <select
                name="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              >
                {Object.entries(contents).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {content === "RELATIVE" && (
              <label>
                Thời điểm thu mẫu sớm nhất
                <input name="collectedAt" type="datetime-local" required />
              </label>
            )}
            <label>
              Mã niêm phong
              <input name="sealCode" required maxLength={60} />
            </label>
            <label>
              Số đơn vị trong kiện
              <input
                name="itemCount"
                type="number"
                min={1}
                max={200}
                required
              />
            </label>
            <p className="hint">
              Chỉ ghi mã và số lượng mô phỏng. Không ghi tên liệt sĩ, thân nhân
              hay dữ liệu di truyền.
            </p>
            <button disabled={create.isPending}>Lập kiện</button>
          </form>
        </details>
      )}
      {(create.error || list.error) && (
        <p role="alert">{(create.error || list.error)?.message}</p>
      )}
    </div>
  );
}
export function Shipments({
  user,
  selected,
  select,
}: {
  user: User;
  selected: string | null;
  select: (id: string) => void;
}) {
  const q = useQuery({
    queryKey: ["shipments"],
    queryFn: () => api<Shipment[]>("/kien"),
    refetchInterval: 30000,
  });
  return (
    <div className="job-grid">
      <section className="panel">
        <h2>Kiện bàn giao</h2>
        {q.error && <p role="alert">{q.error.message}</p>}
        {q.isPending ? (
          <p>Đang tải…</p>
        ) : !q.data?.length ? (
          <p>
            Chưa có kiện. Lập kiện từ mục Theo dõi giám định ADN trong từng hồ
            sơ.
          </p>
        ) : (
          q.data.map((s) => (
            <button
              className="job-link"
              key={s.id}
              aria-pressed={s.id === selected}
              onClick={() => select(s.id)}
            >
              <small>
                {s.case_code} · {s.station}
              </small>
              <strong>{s.code}</strong>
              <span>{states[s.state]}</span>
            </button>
          ))
        )}
      </section>
      {selected && <ShipmentDetail key={selected} id={selected} user={user} />}
    </div>
  );
}
function ShipmentDetail({ id, user }: { id: string; user: User }) {
  const cache = useQueryClient(),
    [cancel, setCancel] = useState(false);
  const q = useQuery({
    queryKey: ["shipments", "detail", id],
    queryFn: () => api<Full>("/kien/" + id),
    refetchInterval: 30000,
  });
  const step = useMutation({
    mutationFn: (data: object) => post("/kien/" + id + "/buoc", data),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["shipments"] }),
  });
  if (!q.data)
    return (
      <section className="panel">
        <p role={q.error ? "alert" : undefined}>
          {q.error?.message ?? "Đang tải…"}
        </p>
      </section>
    );
  const s = q.data,
    sender = s.sender === user.username;
  const action =
    s.state === "PREPARED" && sender
      ? cancel
        ? "CANCEL"
        : "DEPART"
      : s.state === "IN_TRANSIT" && !sender
        ? "RECEIVE"
        : s.state === "QUARANTINED" && s.receiver !== user.username
          ? "RELEASE"
          : null;
  const waiting =
    s.state === "PREPARED"
      ? "Chờ người lập kiện cho rời nơi gửi."
      : s.state === "IN_TRANSIT"
        ? "Chờ một cán bộ khác nhận và đối chiếu kiện."
        : s.state === "QUARANTINED"
          ? "Chờ một cán bộ khác người đã nhận xử lý sai lệch."
          : null;
  const j = s.journey;
  return (
    <section className="panel">
      <span className={"status ship-" + s.state}>{states[s.state]}</span>
      <h2>Kiện {s.code}</h2>
      <p>
        Hộp <Link to={"/bao-quan?tram=" + s.station}>{s.station}</Link> · người
        gửi {s.sender}
        {s.receiver && " · người nhận " + s.receiver} · {contents[s.content]}
      </p>
      <StoreLimit s={s} />
      {s.seal_code ? (
        <p>
          Niêm phong <strong>{s.seal_code}</strong> · {s.item_count} đơn vị
        </p>
      ) : (
        <p className="hint">
          Đọc mã niêm phong và đếm số lượng trên kiện. Hệ thống so với số liệu
          người gửi đã ghi.
        </p>
      )}
      {s.departed_at && (
        <div className="station-latest">
          <div>
            Nhiệt độ trên đường
            <strong>
              {j.samples ? span(j.t_min!, j.t_max!) + " °C" : "—"}
            </strong>
          </div>
          <div>
            Độ ẩm trên đường
            <strong>{j.samples ? span(j.h_min!, j.h_max!) + "%" : "—"}</strong>
          </div>
          <div>
            Số lần đo<strong>{j.samples}</strong>
          </div>
          <div>
            Cảnh báo<strong>{j.alerts.length}</strong>
          </div>
        </div>
      )}
      {j.alerts.map((a) => (
        <p key={a.kind + a.opened_at}>
          {alertNames[a.kind]} · từ {date(a.opened_at)}
          {a.closed_at ? " đến " + date(a.closed_at) : ", chưa kết thúc"}
        </p>
      ))}
      <ol className="timeline">
        {s.events.map((e, i) => (
          <li key={i}>
            <small>
              {date(e.occurred_at)} · {e.actor}
            </small>
            <h3>{steps[e.action]}</h3>
            <p>{e.note}</p>
          </li>
        ))}
      </ol>
      {action ? (
        <form
          key={action + s.version}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            step.mutate({
              action,
              version: s.version,
              note: f.get("note"),
              ...(action === "RECEIVE" && {
                sealCode: f.get("sealCode"),
                itemCount: Number(f.get("itemCount")),
              }),
            });
          }}
        >
          {action === "RECEIVE" && (
            <>
              <label>
                Mã niêm phong đọc trên kiện
                <input
                  name="sealCode"
                  required
                  maxLength={60}
                  autoComplete="off"
                />
              </label>
              <label>
                Số đơn vị đếm được
                <input
                  name="itemCount"
                  type="number"
                  min={0}
                  max={999}
                  required
                />
              </label>
            </>
          )}
          <label>
            {action === "RECEIVE"
              ? "Tình trạng bên ngoài kiện"
              : action === "RELEASE"
                ? "Số biên bản và cách xử lý"
                : action === "CANCEL"
                  ? "Lý do hủy"
                  : "Ghi chú bàn giao"}
            <textarea name="note" required maxLength={1000} />
          </label>
          <div className="actions">
            <button disabled={step.isPending}>
              {
                {
                  DEPART: "Cho kiện rời đi",
                  RECEIVE: "Ghi nhận kiện",
                  RELEASE: "Kết thúc cách ly",
                  CANCEL: "Xác nhận hủy kiện",
                }[action]
              }
            </button>
            {s.state === "PREPARED" && (
              <button
                type="button"
                className="link"
                onClick={() => setCancel(!cancel)}
              >
                {cancel ? "Quay lại" : "Hủy kiện"}
              </button>
            )}
          </div>
        </form>
      ) : (
        waiting && <p>{waiting}</p>
      )}
      {step.error && <p role="alert">{step.error.message}</p>}
    </section>
  );
}
