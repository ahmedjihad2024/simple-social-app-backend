package com.example.socialapp.notification.repositories

import com.example.socialapp.notification.JobStatus
import com.example.socialapp.notification.entities.NotificationJobEntity
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

interface NotificationJobRepository : JpaRepository<NotificationJobEntity, UUID> {

    @Query(
        value = """
            SELECT * FROM notification_jobs
            WHERE status = 'PENDING' AND next_attempt_at <= now()
            ORDER BY created_at
            LIMIT 1
            FOR UPDATE SKIP LOCKED
        """,
        nativeQuery = true
    )
    fun claimNext(): NotificationJobEntity?

    fun deleteByStatusAndProcessedAtBefore(status: JobStatus, before: Instant): Long
}