package jh.com.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/**
 * 解析专用线程池
 */
@Configuration
public class ParseExecutorConfig {

    @Value("${quiz.parse.executor.core-pool-size}")
    private int corePoolSize;

    @Value("${quiz.parse.executor.max-pool-size}")
    private int maxPoolSize;

    @Value("${quiz.parse.executor.queue-capacity}")
    private int queueCapacity;

    @Bean("quizParseExecutor")
    public ThreadPoolTaskExecutor quizParseExecutor() {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(corePoolSize);
        ex.setMaxPoolSize(maxPoolSize);
        ex.setQueueCapacity(queueCapacity);          // 有界队列，防止无限堆积
        ex.setThreadNamePrefix("quiz-parse-");
        ex.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy());
        ex.setWaitForTasksToCompleteOnShutdown(true);
        ex.setAwaitTerminationSeconds(60);
        ex.initialize();
        return ex;
    }
}
