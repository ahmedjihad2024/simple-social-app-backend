package com.example.socialapp.notification.repositories

import com.example.socialapp.notification.NotificationType
import com.example.socialapp.notification.TargetType
import com.example.socialapp.notification.entities.NotificationEntity
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.time.Instant
import java.util.UUID

interface NotificationRepository : JpaRepository<NotificationEntity, UUID> {

    @Query(
        value = """
            SELECT n.id          AS "id",
                   n.actor_id    AS "actorId",
                   n.type        AS "type",
                   n.target_type AS "targetType",
                   n.target_id   AS "targetId",
                   n.created_at  AS "createdAt",
                   n.read_at     AS "readAt",
                   TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')) AS "actorName",
                   u.avatar_filename AS "actorAvatarFilename"
            FROM notifications n
            LEFT JOIN user_profiles u ON u.account_id = n.actor_id
            WHERE n.recipient_id = :recipientId
            ORDER BY n.created_at DESC, n.id DESC
        """,
        countQuery = """
            SELECT count(*)
            FROM notifications n
            WHERE n.recipient_id = :recipientId
        """,
        nativeQuery = true,
    )
    fun findByRecipientIdOrderByCreatedAtDesc(
        @Param("recipientId") recipientId: UUID,
        pageable: Pageable,
    ): Page<NotificationProjection>

    fun countByRecipientIdAndReadAtIsNull(recipientId: UUID): Long

    @Query("select n.recipientId, n.dedupeKey from NotificationEntity n where n.dedupeKey in :keys")
    fun findExisting(keys: Collection<String>): List<Array<Any>>

    @Modifying
    @Query("update NotificationEntity n set n.readAt = :now where n.recipientId = :recipientId and n.readAt is null")
    fun markAllRead(recipientId: UUID, now: Instant = Instant.now()): Int

    fun findByDedupeKeyIn(dedupeKeys: Collection<String>): List<NotificationEntity>
}

interface NotificationProjection {
    val id: UUID
    val actorId: UUID?
    val type: NotificationType
    val targetType: TargetType
    val targetId: UUID
    val createdAt: Instant
    val readAt: Instant?
    val actorName: String?
    val actorAvatarFilename: String?
}
