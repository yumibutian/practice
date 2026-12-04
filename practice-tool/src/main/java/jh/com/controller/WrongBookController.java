package jh.com.controller;

import jh.com.auth.UserContext;
import jh.com.common.ApiResponse;
import jh.com.doto.WrongItemView;
import jh.com.service.WrongBookService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/wrong-book")
@RequiredArgsConstructor
public class WrongBookController {

    private final WrongBookService wrongBookService;

    @GetMapping
    public ApiResponse<List<WrongItemView>> list(@RequestParam(required = false) Long bankId,
                                                 @RequestParam(required = false) Integer mastery) {
        return ApiResponse.ok(wrongBookService.list(UserContext.requireUserId(), bankId, mastery));
    }
}
