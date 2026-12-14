import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  LogIn,
  Menu,
  Phone,
  Feather,
  X,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import { Official } from "./components/Official";
import { api } from "./api";
export function Welcome({ onLogin }: { onLogin: () => Promise<void> }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(window.location.hash || "#trang-chu");
  useEffect(() => {
    const sections = ["trang-chu", "tiep-nhan", "thong-bao", "huong-dan"].map(
      (id) => document.getElementById(id)!,
    );
    function update() {
      const current = sections
        .filter(
          (section) =>
            section.getBoundingClientRect().top <
            Math.min(240, window.innerHeight * 0.35),
        )
        .pop();
      setActive("#" + (current?.id ?? "trang-chu"));
    }
    const initial = sections.find((v) => "#" + v.id === window.location.hash);
    initial?.scrollIntoView({ behavior: "instant" });
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  function openLogin() {
    setMenu(false);
    setError("");
    modal.current?.showModal();
    modal.current?.querySelector("input")?.focus();
  }
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/login", {
        method: "POST",
        body: new URLSearchParams({
          username: String(values.get("username")).trim(),
          password: String(values.get("password")),
        }),
      });
      await onLogin();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a href="#trang-chu" className="skip">
        Đến nội dung
      </a>
      <header className="mast public-head">
        <div className="container bar">
          <a
            href="#trang-chu"
            className="brand"
            onClick={() => {
              setMenu(false);
              setActive("#trang-chu");
            }}
          >
            <span className="mark">
              <Feather size={25} />
            </span>
            Về Nhà
          </a>
          <nav aria-label="Điều hướng chính" id="menu" data-open={menu}>
            {Object.entries({
              "#trang-chu": "Trang chủ",
              "#tiep-nhan": "Kênh tiếp nhận",
              "#thong-bao": "Thông báo",
              "#huong-dan": "Hướng dẫn",
            }).map(([href, title]) => (
              <a
                key={href}
                href={href}
                onClick={() => {
                  setMenu(false);
                  setActive(href);
                }}
                aria-current={active === href ? "location" : undefined}
              >
                {title}
              </a>
            ))}
          </nav>
          <button className="enter" onClick={openLogin}>
            <LogIn size={17} />
            Đăng nhập
          </button>
          <button
            className="menu-toggle"
            aria-expanded={menu}
            aria-label={menu ? "Đóng menu" : "Mở menu"}
            aria-controls="menu"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main className="home" id="trang-chu">
        <section className="hero">
          <div className="container">
            <p className="eyebrow">
              <span />
              Hưởng ứng chiến dịch 500 ngày đêm
            </p>
            <h1>
              Góp một manh mối,
              <br />
              <em>tìm về người thân.</em>
            </h1>
            <p className="lead">
              Mỗi lời kể, mỗi bức ảnh đều có thể giúp một gia đình tìm lại dấu
              tích của người thân đã hy sinh.
            </p>
            <div className="actions">
              <a className="button cream" href="tel:18008022">
                <Phone size={19} />
                Gọi 1800 8022
              </a>
              <a
                className="button outline"
                href="#huong-dan"
                onClick={() => setActive("#huong-dan")}
              >
                <BookOpen size={19} />
                Xem hướng dẫn
              </a>
            </div>
            <p className="disclaimer">
              <ShieldCheck size={16} /> Đồ án mô phỏng · Gửi tin thật qua kênh
              chính thức
            </p>
          </div>
          <small className="caption">Ảnh minh họa tạo bằng AI</small>
        </section>
        <div className="container">
          <Official />
          <section className="demo">
            <div>
              <p className="eyebrow">
                <span />
                Bản trải nghiệm
              </p>
              <h2>Khám phá quy trình xử lý hồ sơ</h2>
              <p>
                Đăng nhập bằng tài khoản thử nghiệm và chỉ sử dụng dữ liệu giả
                lập.
              </p>
            </div>
            <button className="cream" onClick={openLogin}>
              Vào bàn làm việc <ArrowRight size={18} />
            </button>
          </section>
        </div>
      </main>
      <dialog
        ref={modal}
        aria-labelledby="login-title"
        onClose={() => {
          modal.current?.querySelector("form")?.reset();
        }}
      >
        <button
          className="close"
          aria-label="Đóng"
          onClick={() => modal.current?.close()}
        >
          <X size={20} />
        </button>
        <span className="mark">
          <Feather />
        </span>
        <h2 id="login-title">Đăng nhập Về Nhà</h2>
        <p>
          Bản mô phỏng của sinh viên. Chỉ dùng tài khoản thử nghiệm. Không dùng
          thông tin VNeID.
        </p>
        <form className="login" onSubmit={submit}>
          <label>
            Tên tài khoản
            <input name="username" autoComplete="username" required />
          </label>
          <label>
            Mật khẩu
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Đăng nhập"}
            <ArrowRight size={17} />
          </button>
        </form>
      </dialog>
    </>
  );
}
