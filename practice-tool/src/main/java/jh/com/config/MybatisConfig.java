package jh.com.config;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Configuration;

/**
 * Mapper 扫描单独成配置类
 */
@Configuration
@MapperScan("jh.com.mapper")
public class MybatisConfig {
}
