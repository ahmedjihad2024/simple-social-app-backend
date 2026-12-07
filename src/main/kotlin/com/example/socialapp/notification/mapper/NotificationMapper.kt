package com.example.socialapp.notification.mapper

import com.example.socialapp.common.extentions.toMediaUrl
import com.example.socialapp.common.extentions.tr
import com.example.socialapp.common.storage.FileCategory
import com.example.socialapp.notification.NotificationType
import com.example.socialapp.notification.dto.NotificationActorResponse
import com.example.socialapp.notification.dto.NotificationResponse
import com.example.socialapp.notification.repositories.NotificationProjection

fun NotificationProjection.toResponse(): NotificationResponse {
    val trimmedActorName = actorName?.trim()?.ifBlank { null }

    val actor = actorId?.let { id ->
        NotificationActorResponse(
            id = id,
            name = trimmedActorName,
            imageUrl = actorAvatarFilename.toMediaUrl(FileCategory.AVATAR),
        )
    }

    val displayActor = trimmedActorName ?: "notification.someone".tr()
    val message = type.messageKey().tr(displayActor)

    return NotificationResponse(
        id = id,
        type = type,
        targetType = targetType,
        targetId = targetId,
        actor = actor,
        message = message,
        isRead = readAt != null,
        readAt = readAt,
        createdAt = createdAt,
    )
}

private fun NotificationType.messageKey(): String = when (this) {
    NotificationType.POST_COMMENTED -> "notification.post_commented"
    NotificationType.POST_ALSO_COMMENTED -> "notification.post_also_commented"
    NotificationType.COMMENT_REPLIED -> "notification.comment_replied"
    NotificationType.POST_REACTED -> "notification.post_reacted"
    NotificationType.ACCOUNT_FOLLOWED -> "notification.account_followed"
}
