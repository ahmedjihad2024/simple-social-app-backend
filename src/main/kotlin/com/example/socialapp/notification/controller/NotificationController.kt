package com.example.socialapp.notification.controller

import com.example.socialapp.common.dto.ApiResponse
import com.example.socialapp.notification.dto.MarkAllReadResponse
import com.example.socialapp.notification.dto.NotificationResponse
import com.example.socialapp.notification.service.NotificationService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.tags.Tag
import io.swagger.v3.oas.annotations.tags.Tags
import org.springframework.data.domain.Pageable
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@Tags(Tag(name = "User"), Tag(name = "Notification"))
@RestController
@RequestMapping("/api/user/notification")
@PreAuthorize("hasRole('USER')")
class NotificationController(
    private val notificationService: NotificationService,
) {

    @GetMapping
    @Operation(summary = "Get current user's notifications (paginated)")
    fun getNotifications(
        @AuthenticationPrincipal currentUserId: String,
        pageable: Pageable,
    ): ApiResponse<List<NotificationResponse>> =
        notificationService.userNotification(
            currentUserId = currentUserId,
            pageable = pageable,
        )

    @PatchMapping("/read-all")
    @Operation(summary = "Mark all unread notifications as read")
    fun markAllAsRead(
        @AuthenticationPrincipal currentUserId: String,
    ): ApiResponse<MarkAllReadResponse> =
        notificationService.markAllAsRead(currentUserId = currentUserId)
}
