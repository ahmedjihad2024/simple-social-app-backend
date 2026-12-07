package com.example.socialapp.notification.entities

import com.example.socialapp.notification.JobContext
import com.example.socialapp.notification.JobStatus
import com.example.socialapp.notification.JobType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Duration
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "notification_jobs")
class NotificationJobEntity(

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    val id: UUID? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    val type: JobType,

    @Column(name = "actor_id", nullable = false)
    val actorId: UUID,

    @Column(name = "subject_id", nullable = false)
    val subjectId: UUID,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    var status: JobStatus = JobStatus.PENDING,

    @Column(nullable = false)
    var attempts: Int = 0,

    @Column(name = "next_attempt_at", nullable = false)
    var nextAttemptAt: Instant = Instant.now(),

    @Column(name = "last_error", columnDefinition = "text")
    var lastError: String? = null,

    @Column(name = "created_at", nullable = false)
    val createdAt: Instant = Instant.now(),

    @Column(name = "processed_at")
    var processedAt: Instant? = null,
) {
    fun toContext() = JobContext(jobId = id!!, actorId = actorId, subjectId = subjectId)

    fun markDone() {
        status = JobStatus.DONE
        processedAt = Instant.now()
    }

    /** Retry with exponential backoff (20s, 40s, 80s...) and after maxAttempts it becomes FAILED. */
    fun registerFailure(error: String?, maxAttempts: Int) {
        attempts++
        lastError = error?.take(1000)
        if (attempts >= maxAttempts) {
            status = JobStatus.FAILED
        } else {
            nextAttemptAt = Instant.now().plus(Duration.ofSeconds(10L * (1L shl attempts)))
        }
    }
}