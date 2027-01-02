package vn.venha.auth;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Khóa tài khoản hoặc đổi mật khẩu có hiệu lực ngay, kể cả với phiên đang mở. Tạo trong
 * SecurityConfig.
 */
class ActiveAccountFilter extends OncePerRequestFilter {
  static final String LOGIN_AT = "LOGIN_AT";
  private final JdbcClient db;

  ActiveAccountFilter(JdbcClient db) {
    this.db = db;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var session = request.getSession(false);
    var login = session == null ? null : (java.time.Instant) session.getAttribute(LOGIN_AT);
    var user = SecurityContextHolder.getContext().getAuthentication();
    if (user != null
        && !(user instanceof AnonymousAuthenticationToken)
        && !db.sql(
                "select exists(select 1 from account where username=? and active and (password_changed_at is null or password_changed_at<=?))")
            .params(
                user.getName(),
                java.sql.Timestamp.from(login == null ? java.time.Instant.EPOCH : login))
            .query(Boolean.class)
            .single()) {
      if (session != null) session.invalidate();
      SecurityContextHolder.clearContext();
      response.setStatus(401);
      return;
    }
    chain.doFilter(request, response);
  }
}
