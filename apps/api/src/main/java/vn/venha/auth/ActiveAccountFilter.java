package vn.venha.auth;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Khóa tài khoản có hiệu lực ngay, kể cả với phiên đang mở. Tạo trong SecurityConfig. */
class ActiveAccountFilter extends OncePerRequestFilter {
  private final JdbcClient db;

  ActiveAccountFilter(JdbcClient db) {
    this.db = db;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var user = SecurityContextHolder.getContext().getAuthentication();
    if (user != null
        && !(user instanceof AnonymousAuthenticationToken)
        && !db.sql("select exists(select 1 from account where username=? and active)")
            .param(user.getName())
            .query(Boolean.class)
            .single()) {
      var session = request.getSession(false);
      if (session != null) session.invalidate();
      SecurityContextHolder.clearContext();
      response.setStatus(401);
      return;
    }
    chain.doFilter(request, response);
  }
}
