package com.example.socialapp.notification

import com.example.socialapp.notification.repositories.NotificationJobRepository
import org.slf4j.LoggerFactory
import org.springframework.context.annotation.Configuration
import org.springframework.scheduling.annotation.EnableScheduling
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionTemplate
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID

@Configuration
@EnableScheduling
class NotificationSchedulingConfig

/**
 * Each job in its own transaction:
 *   claim (lock) -> handle -> markDone -> commit
 * If anything fails: rollback (lock is released) and we record the failure in a separate transaction.
 * FOR UPDATE SKIP LOCKED allows multiple instances to run without claiming the same job.
 */
@Component
class NotificationJobWorker(
    private val jobs: NotificationJobRepository,
    private val registry: JobHandlerRegistry,
    private val failureRecorder: JobFailureRecorder,
    private val tx: TransactionTemplate,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Scheduled(fixedDelayString = "\${notifications.worker.delay-ms:1000}")
    fun poll() {
        var processed = 0
        while (processed < BATCH_SIZE && processNext()) processed++
    }

    /** true = found and processed a job (success or failure). false = no work. */
    private fun processNext(): Boolean {
        var claimedId: UUID? = null
        return try {
            tx.execute {
                val job = jobs.claimNext() ?: return@execute false
                claimedId = job.id
                registry.handlerFor(job.type).handle(job.toContext())
                job.markDone()
                true
            } ?: false
        } catch (e: Exception) {
            val id = claimedId
            if (id == null) {
                log.error("Failed to claim notification job", e)
                false
            } else {
                log.warn("Notification job {} failed: {}", id, e.message)
                failureRecorder.record(id, e, MAX_ATTEMPTS)
                true
            }
        }
    }

    @Scheduled(cron = "0 0 3 * * *")
    fun cleanup() {
        tx.executeWithoutResult {
            jobs.deleteByStatusAndProcessedAtBefore(
                JobStatus.DONE, Instant.now().minus(7, ChronoUnit.DAYS)
            )
        }
    }

    private companion object {
        const val BATCH_SIZE = 20
        const val MAX_ATTEMPTS = 5
    }
}

/** Separate bean so @Transactional works (proxy), executed after the job transaction has rolled back. */
@Component
class JobFailureRecorder(private val jobs: NotificationJobRepository) {

    @Transactional
    fun record(jobId: UUID, error: Exception, maxAttempts: Int) {
        val job = jobs.findById(jobId).orElse(null) ?: return
        job.registerFailure(error.message, maxAttempts)
    }
}