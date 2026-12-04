package jh.com.config;

import jh.com.auth.AuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 登录拦截配置。项目不使用统一路径前缀，按业务资源逐个声明需要登录的路径。
 */
@Configuration
public class SaTokenConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;

    public SaTokenConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authInterceptor)
            .addPathPatterns(
                "/auth/me",
                "/user/**",
                "/wrong-book/**",
                "/files/**",
                "/parse/**",
                "/banks/**",
                "/practice/**",
                "/feedback/**"
            )
            .excludePathPatterns("/auth/dev-login");
    }
}
