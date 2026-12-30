package vn.venha.auth;

import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import vn.venha.iot.StationKeys;

@Configuration
public class SecurityConfig {
  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  UserDetailsService accounts(JdbcClient sql) {
    return name ->
        sql.sql("select * from account where username=?")
            .param(name)
            .query(
                (rs, row) ->
                    User.withUsername(name)
                        .password(rs.getString("password_hash"))
                        .roles(rs.getString("role"))
                        .disabled(!rs.getBoolean("active"))
                        .build())
            .optional()
            .orElseThrow(() -> new UsernameNotFoundException("Tài khoản không tồn tại"));
  }

  @Bean
  SecurityFilterChain security(HttpSecurity http, StationKeys keys, JdbcClient sql)
      throws Exception {
    String ingest = "/api/iot/readings";
    return http.csrf(csrf -> csrf.ignoringRequestMatchers(ingest))
        .addFilterBefore(
            new ActiveAccountFilter(sql),
            org.springframework.security.web.access.intercept.AuthorizationFilter.class)
        .authorizeHttpRequests(
            auth ->
                auth.requestMatchers(HttpMethod.POST, ingest)
                    .access(
                        (authentication, ctx) ->
                            new AuthorizationDecision(
                                keys.accepts(
                                    ctx.getRequest().getHeader("X-Station-Id"),
                                    ctx.getRequest().getHeader("X-Station-Key"))))
                    .requestMatchers("/api/csrf", "/api/login", "/actuator/health", "/error")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .exceptionHandling(
            errors -> errors.authenticationEntryPoint((req, res, ex) -> res.setStatus(401)))
        .formLogin(
            form ->
                form.loginProcessingUrl("/api/login")
                    .successHandler((req, res, auth) -> res.setStatus(204))
                    .failureHandler((req, res, ex) -> res.setStatus(401)))
        .logout(
            logout ->
                logout
                    .logoutUrl("/api/logout")
                    .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
        .build();
  }
}
