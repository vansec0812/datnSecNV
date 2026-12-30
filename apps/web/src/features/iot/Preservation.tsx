import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { api, date, type User } from "../../api";
import { Shipments } from "./Shipments";
import { StationPanel } from "./StationPanel";

interface Station {
  code: string;
  name: string;
  kind: "STORAGE" | "TRANSPORT";
  simulated: boolean;
  enabled: boolean;
  link_state: "ONLINE" | "OFFLINE" | null;
  last_reading: string | null;
  open_alerts: number;
}
export function Preservation({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const shipments = params.has("kien");
  const q = useQuery({
    queryKey: ["stations"],
    queryFn: () => api<Station[]>("/iot/stations"),
    refetchInterval: 30000,
  });
  const current = params.get("tram") ?? q.data?.[0]?.code;
  return (
    <div className="preserve">
      <h1>Kho và vận chuyển</h1>
      <nav className="station-nav" aria-label="Mục bảo quản">
        <button
          aria-pressed={!shipments}
          onClick={() => setParams({}, { replace: true })}
        >
          Trạm đo
        </button>
        <button
          aria-pressed={shipments}
          onClick={() => setParams({ kien: "" }, { replace: true })}
        >
          Kiện bàn giao
        </button>
      </nav>
      {shipments ? (
        <Shipments
          user={user}
          selected={params.get("kien") || null}
          select={(id) => setParams({ kien: id }, { replace: true })}
        />
      ) : q.isError ? (
        <p role="alert">{q.error.message}</p>
      ) : !q.data ? (
        <p>Đang tải danh sách trạm…</p>
      ) : (
        <>
          <div className="station-cards">
            {q.data.map((s) => (
              <button
                key={s.code}
                aria-pressed={s.code === current}
                data-alert={s.open_alerts > 0}
                onClick={() => setParams({ tram: s.code }, { replace: true })}
              >
                <small>
                  {s.kind === "TRANSPORT" ? "Hộp vận chuyển" : "Kho lưu giữ"} ·{" "}
                  {s.code}
                </small>
                <strong>{s.name}</strong>
                <span>
                  {!s.enabled
                    ? "Chưa bật"
                    : s.open_alerts
                      ? s.open_alerts + " cảnh báo đang mở"
                      : s.last_reading
                        ? "Đo lúc " + date(s.last_reading)
                        : "Chưa có số đo"}
                </span>
              </button>
            ))}
          </div>
          {current && <StationPanel key={current} station={current} />}
        </>
      )}
    </div>
  );
}
