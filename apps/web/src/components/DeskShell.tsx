import { type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Newspaper,
  Thermometer,
  ScanLine,
  FolderHeart,
  UsersRound,
  ClipboardList,
} from "lucide-react";
import { type User } from "../api";
export const collaborator = (u: User) =>
  u.role === "VOLUNTEER" || u.role === "RESTORER";
export function DeskShell({
  user,
  children,
}: {
  user: User;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const employee = collaborator(user);
  return (
    <div className="desk">
      <aside className="rail">
        <div className="rail-caption">Không gian làm việc</div>
        <nav aria-label="Điều hướng nghiệp vụ">
          {!employee && (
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
          {user.role !== "REPORTER" && !employee && (
            <NavLink to="/theo-doi">
              <UsersRound size={18} />
              Quyền theo dõi
            </NavLink>
          )}
          {user.role !== "REPORTER" && (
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
              Bảo quản tư liệu
            </NavLink>
          )}
          <NavLink to="/thong-bao">
            <Newspaper size={18} />
            Tin và hướng dẫn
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
          Về Nhà <span>/</span>{" "}
          {pathname === "/kiem-ke"
            ? "Kiểm kê nghĩa trang"
            : pathname === "/thong-bao"
              ? "Tin và hướng dẫn"
              : pathname === "/bao-quan"
                ? "Bảo quản tư liệu"
                : pathname.startsWith("/cong-viec")
                  ? "Công việc hỗ trợ"
                  : pathname === "/theo-doi"
                    ? "Quyền theo dõi"
                    : "Quản lý hồ sơ"}
        </div>
        {children}
      </main>
    </div>
  );
}
