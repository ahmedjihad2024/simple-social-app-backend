package com.example.socialapp.notification.dto

import io.swagger.v3.oas.annotations.media.Schema

@Schema(description = "Result of marking all notifications as read")
data class MarkAllReadResponse(
    @field:Schema(description = "Number of unread notifications marked as read", example = "5")
    val markedCount: Int,
)
