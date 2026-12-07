package com.example.socialapp.notification.service

import com.example.socialapp.common.dto.ApiResponse
import com.example.socialapp.common.extentions.toUuid
import com.example.socialapp.notification.dto.MarkAllReadResponse
import com.example.socialapp.notification.dto.NotificationResponse
import com.example.socialapp.notification.mapper.toResponse
import com.example.socialapp.notification.repositories.NotificationRepository
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class NotificationService(
    private val notificationRepository: NotificationRepository,
) {

    @Transactional(readOnly = true)
    fun userNotification(
        currentUserId: String,
        pageable: Pageable,
    ): ApiResponse<List<NotificationResponse>> {
        val userUuid = currentUserId.toUuid()
        val page = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(userUuid, pageable)
        return ApiResponse.paged(page.map { it.toResponse() })
    }

    @Transactional
    fun markAllAsRead(currentUserId: String): ApiResponse<MarkAllReadResponse> {
        val userUuid = currentUserId.toUuid()
        val updatedCount = notificationRepository.markAllRead(recipientId = userUuid)
        return ApiResponse.ok(MarkAllReadResponse(markedCount = updatedCount))
    }
}
