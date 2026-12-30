import { useState, useRef, useEffect } from "react";
import { Camera as CameraIcon, Play, Square, Film } from "lucide-react";
import { post, ApiError } from "../../api";
import { scanVideo, type Capture, type Source } from "./scanner";
import { scanStone, type Candidate } from "./visualScan";
import type { Box } from "./stoneDetector";

const options: Record<Source, string> = {
  DEMO: "Video lượt đầu",
  EXTRA: "Video quét bù",
  FILE: "Video trên máy",
  CAMERA: "Webcam",
};
const instructions = "Giữ trọn một thẻ mẫu trong khung hình khoảng một giây.";
type Props = {
  path: string;
  updated: () => void;
  busy: (value: boolean) => void;
  positions: string[];
  cards: boolean;
  focus: (position: string) => void;
};

const visualHint =
  "Để một bia đứng chiếm hơn nửa chiều cao khung. Khi ảnh rõ, chọn ô để lưu.";
export function Camera({
  path,
  updated,
  busy,
  positions,
  cards,
  focus,
}: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [visual, setVisual] = useState(true);
  const [box, setBox] = useState<Box>();
  const [candidate, setCandidate] = useState<Candidate>();
  const [position, setPosition] = useState("");
  const [ratio, setRatio] = useState(16 / 9);
  const [source, choose] = useState<Source>("DEMO");
  const [file, setFile] = useState<File>();
  const [active, setActive] = useState(false);
  const [hint, setHint] = useState(visualHint);
  const [count, setCount] = useState(0);
  const [warning, warn] = useState("");
  const queue = useRef<Capture[]>([]);
  const cancel = useRef<() => void>(() => {});
  const sending = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    busy(active || count > 0);
  }, [active, count, busy]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancel.current();
      busy(false);
    };
  }, [busy]);

  useEffect(() => {
    if (!count) return;
    function protect(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    async function flush() {
      if (sending.current || !alive.current || !queue.current.length) return;
      sending.current = true;
      try {
        while (alive.current && queue.current.length) {
          await post(path + "/scan", queue.current[0]);
          queue.current.shift();
          if (alive.current) {
            setCount(queue.current.length);
            warn("");
            updated();
          }
        }
      } catch (error) {
        if (
          error instanceof ApiError &&
          [400, 401, 403, 404, 409].includes(error.status)
        ) {
          warn(error.message + " Lượt chưa gửi được giữ trong tab này.");
        } else warn("Chờ kết nối lại. Giữ trang mở để tự đồng bộ.");
      } finally {
        sending.current = false;
      }
    }
    void flush();
    const interval = window.setInterval(flush, 2200);
    window.addEventListener("online", flush);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", flush);
      window.removeEventListener("beforeunload", protect);
    };
  }, [count, path, updated]);

  function stop(message: string) {
    cancel.current();
    setBox(undefined);
    setCandidate(undefined);
    setPosition("");
    setActive(false);
    setHint(message);
  }

  function enqueue(item: Capture) {
    queue.current.push(item);
    setCount(queue.current.length);
  }

  function review(save: boolean) {
    if (!candidate) return;
    if (save) {
      if (!positions.includes(position)) return;
      enqueue({
        ...candidate,
        id: crypto.randomUUID(),
        position,
        source,
        detection: "HOG_MLP_V1",
      });
      focus(position);
    }
    setCandidate(undefined);
    setPosition("");
    setBox(undefined);
    if (source === "CAMERA") {
      stop(
        save
          ? "Đã chọn ảnh. Bấm bắt đầu quét để mở lại webcam."
          : "Đã bỏ qua. Webcam đã tắt.",
      );
      return;
    }
    setHint("Đang tìm bia tiếp theo…");
    void video
      .current!.play()
      .catch(() => stop("Không thể tiếp tục phát. Hãy mở lại video."));
  }

  async function start() {
    const el = video.current!;
    let disposed = false,
      stream: MediaStream | undefined,
      url: string | undefined;
    let endScan: (() => void) | undefined, timer: number | undefined;
    cancel.current = () => {
      disposed = true;
      endScan?.();
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      el.pause();
      el.srcObject = null;
      el.removeAttribute("src");
      el.load();
      if (url) URL.revokeObjectURL(url);
    };
    setActive(true);
    setHint("Đang mở nguồn hình…");
    try {
      if (source === "CAMERA") {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        el.srcObject = stream;
        stream.getVideoTracks()[0].onended = () => {
          if (!disposed) stop("Webcam đã ngắt kết nối.");
        };
      } else {
        if (source === "FILE") url = URL.createObjectURL(file!);
        el.src =
          url ??
          "/the-kiem-ke/" +
            (visual
              ? "bia-mo-phong"
              : source === "DEMO"
                ? "luot-dau"
                : "quet-bu") +
            ".webm";
      }
      await el.play();
      if (disposed) return;
      setRatio(el.videoWidth / el.videoHeight);
      setHint(visual ? visualHint : instructions);
      const ping = () => {
        void post(path + "/ping", {}).catch(() => {});
      };
      ping();
      timer = window.setInterval(ping, 4500);
      endScan = visual
        ? scanStone(
            el,
            setBox,
            (item) => {
              setCandidate(item);
              if (stream) {
                stream.getTracks().forEach((track) => track.stop());
                window.clearInterval(timer);
              }
            },
            setHint,
          )
        : scanVideo(el, source, enqueue, setHint);
    } catch {
      if (!disposed)
        stop(
          source === "CAMERA"
            ? "Không mở được webcam. Kiểm tra quyền camera hoặc dùng video mẫu."
            : "Không phát được video. Hãy thử WebM hoặc MP4 khác.",
        );
    }
  }
  return (
    <section className="inv-source">
      <div className="vision-modes" role="group" aria-label="Cách nhận diện">
        {(cards ? [true, false] : [true]).map((mode) => (
          <button
            type="button"
            key={String(mode)}
            disabled={active || count > 0}
            aria-pressed={visual === mode}
            onClick={() => {
              setVisual(mode);
              choose("DEMO");
              setFile(undefined);
              setHint(mode ? visualHint : "Dùng thẻ QR mẫu để tự điền vị trí.");
            }}
          >
            {mode ? "AI nhận diện bia" : "Quét thẻ QR"}
          </button>
        ))}
      </div>
      <div className="inv-controls">
        <select
          disabled={active}
          value={source}
          aria-label="Nguồn hình"
          onChange={(e) => {
            const value = e.target.value as Source;
            choose(value);
            setHint(
              visual
                ? visualHint
                : value === "CAMERA"
                  ? "Chỉ bật webcam khi bạn bấm bắt đầu. Không sử dụng micro."
                  : value === "FILE"
                    ? instructions
                    : value === "EXTRA"
                      ? "Quét bù hai vị trí A03 và A06."
                      : "Lượt đầu dài 16 giây. Hệ thống tự chọn ảnh từ video.",
            );
          }}
        >
          {Object.entries(options)
            .filter(([key]) => !visual || key !== "EXTRA")
            .map(([key, title]) => (
              <option key={key} value={key}>
                {key === "DEMO" && visual ? "Video bia mô phỏng" : title}
              </option>
            ))}
        </select>
        {active ? (
          <button
            onClick={() => stop("Đã dừng quét. Kết quả đã gửi vẫn được giữ.")}
          >
            <Square size={16} /> Dừng
          </button>
        ) : (
          <button
            className="inv-primary"
            disabled={source === "FILE" && !file}
            onClick={start}
          >
            {source === "CAMERA" ? (
              <CameraIcon size={17} />
            ) : (
              <Play size={16} />
            )}{" "}
            Bắt đầu quét
          </button>
        )}
      </div>
      {source === "FILE" && (
        <input
          aria-label={visual ? "Chọn video có bia" : "Chọn video chứa thẻ mẫu"}
          type="file"
          disabled={active}
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0])}
        />
      )}
      <div
        className="inv-view"
        style={
          active && visual
            ? { aspectRatio: String(ratio), maxHeight: "none" }
            : undefined
        }
      >
        <video
          ref={video}
          muted
          playsInline
          onEnded={() => {
            if (source !== "CAMERA")
              stop("Đã hết video. Kiểm tra sơ đồ và quét bù nếu cần.");
          }}
          onError={() => {
            if (active && video.current?.getAttribute("src"))
              stop("Tệp không đọc được. Chọn một video khác.");
          }}
        />
        {active && visual && box && (
          <div
            className="vision-box"
            aria-label="Vùng bia được phát hiện"
            style={{
              left: box.x * 100 + "%",
              top: box.y * 100 + "%",
              width: box.width * 100 + "%",
              height: box.height * 100 + "%",
            }}
          />
        )}
        {!active && visual && source === "DEMO" && (
          <img
            className="vision-poster"
            src="/the-kiem-ke/bia-mau.png"
            alt="Bia mô phỏng không có QR"
          />
        )}
        {!active && !(visual && source === "DEMO") && (
          <div className="inv-slate">
            {source === "CAMERA" ? (
              <CameraIcon size={34} />
            ) : (
              <Film size={32} />
            )}
            <strong>{options[source]}</strong>
            <span>
              {visual
                ? "Một bia đứng, nhìn gần chính diện"
                : source === "CAMERA" || source === "FILE"
                  ? "Dùng thẻ mô phỏng của Về Nhà"
                  : "Khu A · " + (source === "DEMO" ? "16 giây" : "5 giây")}
            </span>
          </div>
        )}
      </div>
      <p role="status">{hint}</p>
      {candidate && (
        <div className="vision-candidate">
          <img
            alt="Ảnh bia chờ xác nhận"
            src={"data:image/jpeg;base64," + candidate.jpeg}
          />
          <div>
            <label>
              Vị trí trên sơ đồ
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              >
                <option value="">Chọn ô…</option>
                {positions.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
            {!positions.length && <p>Các ô đều có ảnh. Hãy xem lại sơ đồ.</p>}
            <div className="inv-controls">
              <button
                disabled={!positions.includes(position)}
                onClick={() => review(true)}
              >
                Lưu ảnh bia
              </button>
              <button className="inv-secondary" onClick={() => review(false)}>
                Bỏ qua
              </button>
            </div>
          </div>
        </div>
      )}
      {count > 0 && <p>Chờ gửi {count} lượt. Đừng đóng trang.</p>}
      {warning && <p role="alert">{warning}</p>}
      {visual ? (
        <details>
          <summary>Hướng dẫn quét bia không cần QR</summary>
          <p>
            Video mẫu có ba bia. Từng bia xuất hiện riêng để bạn kiểm tra vùng
            chữ và chọn ô theo sơ đồ. Chọn Bỏ qua nếu AI khoanh sai. Camera tự
            tắt khi đã lấy được ảnh.
          </p>
          <p>
            Chỉ dùng hình được phép xử lý. Máy chủ nhận ảnh cắt sau khi bạn bấm
            lưu. AI không tự xác định danh tính hoặc vị trí.
          </p>
          <a href="/the-kiem-ke/bia-mau.png" target="_blank" rel="noreferrer">
            Mở bia mẫu để thử webcam
          </a>
        </details>
      ) : (
        <details>
          <summary>Cách dùng webcam và thẻ mẫu</summary>
          <p>
            Mở thẻ trên điện thoại hoặc in trên giấy. Để thẻ thẳng, QR bên trái
            và mã chữ bên phải. Đưa từng thẻ gần camera rồi rút ra trước khi đổi
            thẻ. Video tự chọn cũng cần có các thẻ này.
          </p>
          <div className="inv-links">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <a
                target="_blank"
                rel="noreferrer"
                key={i}
                href={"/the-kiem-ke/A0" + i + ".png"}
              >
                A0{i}
              </a>
            ))}
          </div>
          <p>
            Chỉ dùng thẻ giả lập. Máy chủ lưu vùng chữ cạnh QR để kiểm tra.
            Video ở lại trên máy.
          </p>
        </details>
      )}
    </section>
  );
}
