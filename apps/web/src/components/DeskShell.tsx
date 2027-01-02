import { useEffect, useRef, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Newspaper,
  Thermometer,
  ScanLine,
  FolderHeart,
  UsersRound,
  ClipboardList,
  Bell,
  ShieldCheck,
  MessageSquareText,
  KeyRound,
} from "lucide-react";
import { type User } from "../api";
export const collaborator = (u: User) =>
  u.role === "VOLUNTEER" || u.role === "RESTORER";
const crumbs: Record<string, string> = {
  "/kiem-ke": "Kiểm kê nghĩa trang",
  "/thong-bao": "Tin và hướng dẫn",
  "/bao-quan": "Kho và vận chuyển",
  "/hop-viec": "Hộp việc",
  "/quan-tri": "Quản trị",
  "/cong-viec": "Công việc hỗ trợ",
  "/theo-doi": "Quyền theo dõi",
  "/tro-ly": "Trợ lý tra cứu",
  "/tai-khoan": "Tài khoản",
};
export function DeskShell({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  // Trên điện thoại menu cuộn ngang, đưa mục đang mở vào giữa.
  useEffect(() => {
    const el = nav.current,
      item = el?.querySelector<HTMLElement>(".active, .selected");
    if (el && item)
      el.scrollLeft =
        item.offsetLeft -
        el.offsetLeft -
        (el.clientWidth - item.offsetWidth) / 2;
  }, [pathname]);
  const employee = collaborator(user),
    admin = user.role === "ADMIN";
  return (
    <div className="desk">
      <aside className="rail">
        <div className="rail-caption">Không gian làm việc</div>
        <nav ref={nav} aria-label="Điều hướng nghiệp vụ">
          {!employee && !admin && (
            <NavLink
              end
              to="/"
              className={({ isActive }) =>
                isActive || pathname.startsWith("/ho-so/") ? "selected" : ""
              }
            >
              <LayoutDashboard size={18} />
              Danh sách hồ sơ
            </NavLink>
          )}
          {(user.role === "OFFICER" || user.role === "FAMILY") && (
            <NavLink to="/theo-doi">
              <UsersRound size={18} />
              Quyền theo dõi
            </NavLink>
          )}
          {user.role !== "REPORTER" && !admin && (
            <NavLink to="/cong-viec">
              <ClipboardList size={18} />
              Công việc hỗ trợ
            </NavLink>
          )}
          {(user.role === "OFFICER" || user.role === "VOLUNTEER") && (
            <NavLink to="/kiem-ke">
              <ScanLine size={18} />
              Kiểm kê nghĩa trang
            </NavLink>
          )}
          {user.role === "OFFICER" && (
            <NavLink to="/bao-quan">
              <Thermometer size={18} />
              Kho và vận chuyển
            </NavLink>
          )}
          {user.role === "OFFICER" && (
            <NavLink to="/tro-ly">
              <MessageSquareText size={18} />
              Trợ lý tra cứu
            </NavLink>
          )}
          {admin && (
            <NavLink to="/quan-tri">
              <ShieldCheck size={18} />
              Quản trị
            </NavLink>
          )}
          <NavLink to="/hop-viec">
            <Bell size={18} />
            Hộp việc
          </NavLink>
          <NavLink to="/thong-bao">
            <Newspaper size={18} />
            Tin và hướng dẫn
          </NavLink>
          <NavLink to="/tai-khoan">
            <KeyRound size={18} />
            Đổi mật khẩu
          </NavLink>
        </nav>
        <div className="rail-account">
          <FolderHeart size={22} />
          <div>
            <strong>{user.name}</strong>
            <small>{user.username}</small>
          </div>
        </div>
      </aside>
      <main className="desk-content" id="noi-dung">
        <div className="desk-crumb">
          Về Nhà <span>/</span> {crumbs[pathname] ?? "Quản lý hồ sơ"}
        </div>
        {children}
      </main>
    </div>
  );
}
