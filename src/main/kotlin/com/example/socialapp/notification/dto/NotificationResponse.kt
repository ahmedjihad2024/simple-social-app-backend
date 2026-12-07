package com.example.socialapp.notification.dto

import com.example.socialapp.notification.NotificationType
import com.example.socialapp.notification.TargetType
import com.fasterxml.jackson.annotation.JsonProperty
import io.swagger.v3.oas.annotations.media.Schema
import java.time.Instant
import java.util.UUID

@Schema(description = "Actor account details for a notification")
data class NotificationActorResponse(
    @field:Schema(description = "Account ID of the actor")
    val id: UUID,

    @field:Schema(description = "Full name of the actor", example = "John Doe")
    val name: String? = null,

    @field:Schema(description = "URL to the actor's avatar image", example = "http://localhost:8080/media/avatars/avatar.png")
    val imageUrl: String? = null,
)

@Schema(description = "Notification item returned by the API")
data class NotificationResponse(
    @field:Schema(description = "Unique identifier of the notification")
    val id: UUID,

    @field:Schema(description = "Notification type")
    val type: NotificationType,

    @field:Schema(description = "Target entity type to navigate to")
    val targetType: TargetType,

    @field:Schema(description = "Target entity ID to open")
    val targetId: UUID,

    @field:Schema(description = "Actor who triggered the notification, or null for system notifications")
    val actor: NotificationActorResponse? = null,

    @field:Schema(description = "Localized notification message", example = "John Doe commented on your post.")
    val message: String,

    @get:JsonProperty("isRead")
    @field:Schema(description = "Whether the notification has been read", example = "false")
    val isRead: Boolean,

    @field:Schema(description = "Timestamp when the notification was read, if read")
    val readAt: Instant? = null,

    @field:Schema(description = "Timestamp when the notification was created")
    val createdAt: Instant,
)
