import { Lotus } from "./components/Lotus";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, LogIn, Menu, Phone, X } from "lucide-react";
import { MemoryPhotos } from "./components/MemoryPhotos";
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
            <Lotus />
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
        <section className="hero container">
          <div className="intro">
            <p className="series">Chiến dịch 500 ngày đêm</p>
            <h1>
              Góp một manh mối,
              <br />
              <em>tìm về người thân.</em>
            </h1>
            <p className="lead">
              Nếu bạn biết nơi an táng, còn giữ thư từ hoặc nhớ một địa danh
              liên quan đến liệt sĩ, hãy liên hệ tổng đài miễn phí để cung cấp
              thông tin.
            </p>
            <div className="actions">
              <a className="button call" href="tel:18008022">
                <Phone size={19} />
                Gọi 1800 8022
              </a>
              <a
                className="guide-link"
                href="#huong-dan"
                onClick={() => setActive("#huong-dan")}
              >
                Xem hướng dẫn <ArrowRight size={17} />
              </a>
            </div>
            <p className="disclaimer">
              Về Nhà là đồ án sinh viên. Website chỉ tiếp nhận hồ sơ giả lập.
            </p>
          </div>
          <MemoryPhotos />
        </section>
        <div className="container">
          <Official />
          <section className="demo">
            <div>
              <h2>Thực hành xử lý hồ sơ</h2>
              <p>
                Đăng nhập bằng tài khoản thử nghiệm và chỉ sử dụng dữ liệu giả
                lập.
              </p>
            </div>
            <button onClick={openLogin}>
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
        <Lotus />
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
