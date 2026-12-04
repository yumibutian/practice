package jh.com.controller;

import jh.com.auth.UserContext;
import jh.com.common.ApiResponse;
import jh.com.doto.UserProfileView;
import jh.com.service.UserProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/user")
@RequiredArgsConstructor
public class UserController {

    private final UserProfileService userProfileService;

    @GetMapping("/profile")
    public ApiResponse<UserProfileView> profile() {
        return ApiResponse.ok(userProfileService.profile(UserContext.requireUserId()));
    }
}
