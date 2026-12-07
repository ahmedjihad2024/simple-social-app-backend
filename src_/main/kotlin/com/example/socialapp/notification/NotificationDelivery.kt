package com.example.socialapp.notification

import com.example.socialapp.notification.entities.NotificationEntity
import com.example.socialapp.notification.repositories.NotificationRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * "What must be sent and to whom": contains nothing about the delivery method.
 * Assumes you have NotificationEntity(recipientId, actorId, type, targetType, targetId, dedupeKey)
 * and NotificationType(val targetType: TargetType), adjust toEntity if names are different.
 */
data class NotificationCommand(
    val recipientId: UUID,
    val actorId: UUID?,
    val type: NotificationType,
    val targetId: UUID,
    val dedupeKey: String,
) {
    fun toEntity() = NotificationEntity(
        recipientId = recipientId,
        actorId = actorId,
        type = type,
        targetType = type.targetType,
        targetId = targetId,
        dedupeKey = dedupeKey,
    )
}

interface NotificationChannel {
    /** critical = if it fails, the whole job is retried. Non-critical = log failure and continue (like FCM). */
    val critical: Boolean get() = false

    fun send(commands: List<NotificationCommand>)
}

/**
 * Saving to the database: The primary source for notifications.
 *
 * Idempotent: We filter out what was already saved, so if the job is retried it won't be duplicated.
 * If a rare race occurs and the unique constraint fails, the transaction rolls back
 * and the job is retried, and on the second attempt the filter removes duplicates automatically.
 */
@Component
class InAppChannel(private val repo: NotificationRepository) : NotificationChannel {

    override val critical = true

    @Transactional
    override fun send(commands: List<NotificationCommand>) {
        if (commands.isEmpty()) return

        val existing = repo.findByDedupeKeyIn(commands.map { it.dedupeKey }.toSet())
            .map { it.recipientId to it.dedupeKey }
            .toSet()

        val fresh = commands.filter { (it.recipientId to it.dedupeKey) !in existing }
        repo.saveAll(fresh.map { it.toEntity() })
    }
}

// When you add FCM later: a single new class without touching anything else.
//
// @Component
// class FcmChannel(...) : NotificationChannel {
//     override fun send(commands: List<NotificationCommand>) {
//         commands.chunked(500).forEach { /* send FCM */ }
//     }
// }

@Service
class NotificationDispatcher(private val channels: List<NotificationChannel>) {

    private val log = LoggerFactory.getLogger(javaClass)

    fun dispatch(commands: List<NotificationCommand>) {
        if (commands.isEmpty()) return
        channels.forEach { channel ->
            if (channel.critical) {
                channel.send(commands)
            } else {
                runCatching { channel.send(commands) }
                    .onFailure { log.warn("{} failed: {}", channel::class.simpleName, it.message) }
            }
        }
    }
}