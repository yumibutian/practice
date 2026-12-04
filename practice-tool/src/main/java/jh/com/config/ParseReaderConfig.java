package jh.com.config;

import jh.com.parse.parser.CsvFormatReader;
import jh.com.parse.parser.ExcelFormatReader;
import jh.com.parse.parser.FormatReaderRegistry;
import jh.com.parse.parser.JsonFormatReader;
import jh.com.parse.parser.MarkdownFormatReader;
import jh.com.parse.parser.PdfFormatReader;
import jh.com.parse.parser.WordFormatReader;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class ParseReaderConfig {

    @Bean
    public FormatReaderRegistry formatReaderRegistry() {
        return new FormatReaderRegistry(List.of(
            new ExcelFormatReader(),
            new MarkdownFormatReader(),
            new CsvFormatReader(),
            new JsonFormatReader(),
            new PdfFormatReader(),
            new WordFormatReader()
        ));
    }
}
