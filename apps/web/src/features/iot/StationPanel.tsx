import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api, post, date } from "../../api";
import "./station.css";

type Point = {
  measuredAt: string;
  humidity: number;
  temperature: number;
  battery: number | null;
  lidOpen: boolean | null;
  water: boolean | null;
};
type Alert = {
  id: string;
  kind: string;
  opened_at: string;
  closed_at: string | null;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
};
interface Snapshot {
  enabled: boolean;
  simulated: boolean;
  station: {
    name: string;
    kind: "STORAGE" | "TRANSPORT";
    humidity_max: number;
    temperature_min: number;
    temperature_max: number;
    link_state: "ONLINE" | "OFFLINE" | null;
    link_changed_at: string | null;
    shipment: string | null;
  };
  readings: Point[];
  alerts: Alert[];
  visits: {
    id: string;
    name: string;
    purpose: string;
    started_at: string;
    ended_at: string | null;
    mine: boolean;
  }[];
}
export const alertNames: Record<string, string> = {
  OFFLINE: "Mất tín hiệu",
  HUMID: "Độ ẩm cao",
  TEMPERATURE: "Nhiệt độ ngoài ngưỡng",
  LID_OPEN: "Nắp hộp đang mở",
  WATER: "Phát hiện nước",
  BATTERY: "Pin yếu",
  DOOR: "Cửa kho mở khi chưa đăng ký",
};
const advice: Record<string, string> = {
  OFFLINE:
    "Đã 15 phút không có số đo mới. Kiểm tra nguồn và kết nối. Không suy đoán số đo còn thiếu.",
  HUMID: "Ba lần đo liên tiếp vượt ngưỡng. Kiểm tra độ ẩm tại chỗ.",
  TEMPERATURE: "Ba lần đo liên tiếp ngoài ngưỡng. Kiểm tra tại chỗ.",
  LID_OPEN:
    "Kiểm tra niêm phong và lập biên bản nếu không do người phụ trách mở.",
  WATER: "Kiểm tra ngay nguồn nước và di chuyển tư liệu nếu cần.",
  BATTERY: "Pin dưới 20%. Thay hoặc sạc trước khi vận chuyển.",
  DOOR: "Không có ai đăng ký vào kho lúc cửa mở. Kiểm tra tại chỗ và ghi lại người đã vào.",
};
export const number = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

function Chart({
  title,
  unit,
  points,
  field,
  limits,
  domain,
}: {
  title: string;
  unit: string;
  points: Point[];
  field: "humidity" | "temperature";
  limits: number[];
  domain?: [number, number];
}) {
  const values = points.map((p) => p[field]);
  const all = [...values, ...limits];
  const min = Math.min(...all),
    max = Math.max(...all);
  // Chọn bước chia chẵn sao cho bốn khoảng phủ hết số đo và ngưỡng.
  const step =
    [2, 5, 10, 15, 20, 25, 50].find(
      (s) => Math.floor(min / s) * s + 4 * s >= max,
    ) ?? 50;
  const low = domain?.[0] ?? Math.floor(min / step) * step;
  const high = domain?.[1] ?? low + 4 * step;
  const x = (n: number) =>
    points.length === 1 ? 300 : 42 + (525 * n) / (points.length - 1);
  const y = (v: number) => 182 - ((v - low) / (high - low)) * 165;
  const bad = (v: number) =>
    limits.length === 1 ? v > limits[0] : v < limits[0] || v > limits[1];
  return (
    <figure className="station-chart">
      <figcaption>
        {title} ({unit})
      </figcaption>
      <svg
        className="chart"
        viewBox="0 0 600 212"
        role="img"
        aria-label={`${title} theo thứ tự đo, đơn vị ${unit}. ${values.map(number).join(", ")}`}
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const v = low + ((high - low) * i) / 4;
          return (
            <g key={i}>
              <text x="34" textAnchor="end" y={y(v) + 5}>
                {number(v)}
              </text>
              <line x1="42" x2="575" y1={y(v)} y2={y(v)} stroke="#e0e6db" />
            </g>
          );
        })}
        {limits.map((v) => (
          <line
            key={v}
            x1="42"
            x2="575"
            y1={y(v)}
            y2={y(v)}
            stroke="#aa4f29"
            strokeDasharray="5 5"
            strokeWidth={2}
          />
        ))}
        {points.map((p, i) => (
          <g key={p.measuredAt}>
            {i > 0 &&
              Date.parse(p.measuredAt) - Date.parse(points[i - 1].measuredAt) <=
                360000 && (
                <line
                  x1={x(i - 1)}
                  x2={x(i)}
                  y1={y(points[i - 1][field])}
                  y2={y(p[field])}
                  stroke="#366554"
                  strokeWidth="2"
                />
              )}
            <circle
              cx={x(i)}
              cy={y(p[field])}
              r="4.5"
              fill={bad(p[field]) ? "#a54220" : "#23533f"}
            >
              <title>
                {date(p.measuredAt)} · {number(p[field])}
                {unit}
              </title>
            </circle>
          </g>
        ))}
        <text x="42" y="207">
          {date(points[0].measuredAt)}
        </text>
        {points.length > 1 && (
          <text x="575" y="207" textAnchor="end">
            {date(points[points.length - 1].measuredAt)}
          </text>
        )}
      </svg>
    </figure>
  );
}

function Visits({
  base,
  visits,
  refresh,
}: {
  base: string;
  visits: Snapshot["visits"];
  refresh: () => Promise<unknown>;
}) {
  const inside = visits.some((v) => v.mine && !v.ended_at);
  const save = useMutation({
    mutationFn: (purpose?: string) =>
      purpose === undefined
        ? post(base + "/ra-vao/ket-thuc", {})
        : post(base + "/ra-vao", { purpose }),
    onSuccess: refresh,
  });
  return (
    <section className="station-sheet">
      <h2>Sổ ra vào kho</h2>
      <p className="hint">
        Đăng ký trước khi mở cửa. Cửa mở mà không có ai đăng ký sẽ thành cảnh
        báo.
      </p>
      {inside ? (
        <button
          disabled={save.isPending}
          onClick={() => save.mutate(undefined)}
        >
          Tôi đã ra và đóng cửa
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(String(new FormData(e.currentTarget).get("purpose")));
          }}
        >
          <label>
            Mục đích vào kho
            <input name="purpose" required maxLength={400} />
          </label>
          <button disabled={save.isPending}>Đăng ký vào kho</button>
        </form>
      )}
      {save.error && <p role="alert">{save.error.message}</p>}
      {visits.map((v) => (
        <p key={v.id}>
          <strong>{v.name}</strong> · {date(v.started_at)}{" "}
          {v.ended_at ? "đến " + date(v.ended_at) : "· đang ở trong kho"}
          <br />
          <small>{v.purpose}</small>
        </p>
      ))}
    </section>
  );
}

export function StationPanel({ station }: { station: string }) {
  const base = "/iot/stations/" + station,
    cache = useQueryClient();
  const key = ["station", station];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<Snapshot>(base),
    refetchInterval: 15000,
  });
  const refresh = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: key }),
      cache.invalidateQueries({ queryKey: ["stations"] }),
    ]);
  const ack = useMutation({
    mutationFn: (id: string) => post(base + "/alerts/" + id + "/ack", {}),
    onSettled: refresh,
  });
  const simulate = useMutation({
    mutationFn: (scenario: string) =>
      post("/iot/simulate", { scenario, station }),
    onSuccess: refresh,
  });
  const limits = useMutation({
    mutationFn: (data: FormData) =>
      api(base + "/nguong", {
        method: "PUT",
        body: JSON.stringify(
          Object.fromEntries([...data].map(([k, v]) => [k, Number(v)])),
        ),
      }),
    onSuccess: refresh,
  });
  const data = q.data;
  if (q.isError)
    return (
      <div role="alert">
        Không đọc được trạm. {q.error.message}{" "}
        <button onClick={() => q.refetch()}>Thử lại</button>
      </div>
    );
  if (!data) return <p>Đang đọc số đo…</p>;
  const s = data.station,
    latest = data.readings.at(-1),
    active = data.alerts.filter((a) => !a.closed_at),
    stale = !data.enabled || active.some((a) => a.kind === "OFFLINE"),
    box = s.kind === "TRANSPORT";
  return (
    <>
      <div className="station-head">
        <div>
          <strong>
            {s.name} · {station}
          </strong>
          <p className="hint">
            {data.simulated ? "Dữ liệu giả lập" : "Thiết bị thật"}
            {s.link_state &&
              " · đường truyền " +
                (s.link_state === "ONLINE" ? "đang nối" : "đã ngắt") +
                (s.link_changed_at ? " từ " + date(s.link_changed_at) : "")}
            {s.shipment && " · đang theo kiện " + s.shipment}
          </p>
        </div>
        <button
          className="link"
          disabled={q.isFetching}
          onClick={() => q.refetch()}
        >
          <RefreshCw size={16} />
          Làm mới
        </button>
      </div>
      {!data.enabled && (
        <p className="station-sheet">
          {data.simulated
            ? "Chưa cấu hình khóa của trạm. Chạy scripts/init-demo.ps1 và khởi động lại API."
            : "Chưa bật nhận dữ liệu. Cần thiết bị và khóa riêng trong IOT_DEVICE_KEY."}
        </p>
      )}
      {data.enabled && !latest && (
        <p className="station-sheet">Trạm chưa có số đo.</p>
      )}
      {latest && (
        <>
          <div className="station-latest">
            <div>
              Độ ẩm
              <strong>{stale ? "—" : number(latest.humidity) + "%"}</strong>
            </div>
            <div>
              Nhiệt độ
              <strong>
                {stale ? "—" : number(latest.temperature) + " °C"}
              </strong>
            </div>
            {latest.battery !== null && (
              <div>
                Pin<strong>{stale ? "—" : latest.battery + "%"}</strong>
              </div>
            )}
            {latest.lidOpen !== null && (
              <div>
                {box ? "Nắp hộp" : "Cửa kho"}
                <strong>{stale ? "—" : latest.lidOpen ? "Mở" : "Đóng"}</strong>
              </div>
            )}
            <div>
              Lần đo cuối<strong>{date(latest.measuredAt)}</strong>
            </div>
          </div>
          {data.enabled && (
            <div role="status">
              {!active.length ? (
                <div className="sensor-status">
                  <strong>Không có cảnh báo đang mở</strong>
                </div>
              ) : (
                active.map((a) => (
                  <div className="sensor-status" data-alert key={a.id}>
                    <div>
                      <strong>{alertNames[a.kind]}</strong>
                      <p>{advice[a.kind]}</p>
                      {a.acknowledged_at ? (
                        <span>
                          Đã ghi nhận bởi {a.acknowledged_by} lúc{" "}
                          {date(a.acknowledged_at)}
                        </span>
                      ) : (
                        <button
                          disabled={ack.isPending}
                          aria-label={
                            "Ghi nhận cảnh báo " +
                            alertNames[a.kind].toLocaleLowerCase("vi")
                          }
                          onClick={() => ack.mutate(a.id)}
                        >
                          Ghi nhận cảnh báo
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          {ack.isError && <p role="alert">{ack.error.message}</p>}
          <section className="station-sheet">
            <h2>Số đo gần đây</h2>
            <p className="hint">
              Tối đa 24 lần đo. Đường đứt nét là ngưỡng của trạm. Chỗ đứt đoạn
              là khoảng thiếu số đo.
            </p>
            <Chart
              title="Độ ẩm"
              unit="%"
              field="humidity"
              points={data.readings}
              limits={[s.humidity_max]}
              domain={[0, 100]}
            />
            <Chart
              title="Nhiệt độ"
              unit="°C"
              field="temperature"
              points={data.readings}
              limits={[s.temperature_min, s.temperature_max]}
            />
            <details>
              <summary>Xem bảng số đo ({data.readings.length})</summary>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Độ ẩm</th>
                      <th>Nhiệt độ</th>
                      <th>Pin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.readings
                      .slice()
                      .reverse()
                      .map((p) => (
                        <tr key={p.measuredAt}>
                          <td>{date(p.measuredAt)}</td>
                          <td>{number(p.humidity)}%</td>
                          <td>{number(p.temperature)} °C</td>
                          <td>{p.battery === null ? "—" : p.battery + "%"}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        </>
      )}
      {!box && <Visits base={base} visits={data.visits} refresh={refresh} />}
      <section className="station-sheet">
        <h2>Lịch sử cảnh báo</h2>
        {!data.alerts.length ? (
          <p>Chưa có cảnh báo được lưu.</p>
        ) : (
          <ol className="timeline">
            {data.alerts.map((a) => (
              <li key={a.id}>
                <strong>{alertNames[a.kind]}</strong> · {date(a.opened_at)}
                <p>
                  {a.closed_at
                    ? "Kết thúc lúc " + date(a.closed_at)
                    : "Đang theo dõi"}
                </p>
                {a.acknowledged_at && (
                  <small>
                    {a.acknowledged_by} ghi nhận lúc {date(a.acknowledged_at)}
                  </small>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      {data.enabled && data.simulated && (
        <section className="station-sheet">
          <h2>Thử tình huống</h2>
          <p className="hint">
            Số đo giả lập đi qua cùng quy tắc với thiết bị và được lưu vào lịch
            sử của trạm.
          </p>
          <div className="actions">
            {[
              ["HUMID", "Phát 3 số đo ẩm cao"],
              ["HOT", "Phát 3 số đo nóng"],
              ["LID_OPEN", box ? "Mở nắp hộp" : "Mở cửa kho"],
              ["WATER", "Có nước"],
              ["NORMAL", "Gửi số đo bình thường"],
            ].map(([id, label]) => (
              <button
                key={id}
                className="quiet"
                disabled={simulate.isPending}
                onClick={() => simulate.mutate(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {simulate.isError && <p role="alert">{simulate.error.message}</p>}
        </section>
      )}
      <details className="station-sheet">
        <summary>Ngưỡng cảnh báo</summary>
        <form
          key={[s.humidity_max, s.temperature_min, s.temperature_max].join()}
          onSubmit={(e) => {
            e.preventDefault();
            limits.mutate(new FormData(e.currentTarget));
          }}
        >
          <div className="limit-fields">
            {(
              [
                ["humidityMax", "Độ ẩm cao nhất (%)", s.humidity_max, 30, 95],
                [
                  "temperatureMin",
                  "Nhiệt độ thấp nhất (°C)",
                  s.temperature_min,
                  -85,
                  60,
                ],
                [
                  "temperatureMax",
                  "Nhiệt độ cao nhất (°C)",
                  s.temperature_max,
                  -85,
                  60,
                ],
              ] as const
            ).map(([name, label, value, min, max]) => (
              <label key={name}>
                {label}
                <input
                  type="number"
                  name={name}
                  defaultValue={value}
                  min={min}
                  max={max}
                  step="0.5"
                  required
                />
              </label>
            ))}
          </div>
          <p className="hint">
            Ngưỡng thử nghiệm. Cần chuyên gia bảo quản thẩm định trước khi dùng
            thực tế. Ngưỡng mới áp dụng từ số đo kế tiếp.
          </p>
          <button disabled={limits.isPending}>Lưu ngưỡng</button>
          {limits.isSuccess && <p role="status">Đã lưu ngưỡng.</p>}
          {limits.isError && <p role="alert">{limits.error.message}</p>}
        </form>
      </details>
    </>
  );
}
