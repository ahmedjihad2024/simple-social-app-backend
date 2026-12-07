package com.example.socialapp.notification   // Adjust the package

import com.example.socialapp.notification.entities.NotificationJobEntity
import com.example.socialapp.notification.repositories.NotificationJobRepository
import com.example.socialapp.post.comment.event.CommentCreatedEvent
import com.example.socialapp.post.reaction.event.PostReactedEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.util.UUID


@Component
class NotificationOutbox(private val jobs: NotificationJobRepository) {

    @Transactional(propagation = Propagation.MANDATORY)
    fun enqueue(type: JobType, actorId: UUID, subjectId: UUID) {
        jobs.save(NotificationJobEntity(type = type, actorId = actorId, subjectId = subjectId))
    }
}

@Component
class NotificationEventListener(private val outbox: NotificationOutbox) {

    @EventListener
    fun on(event: CommentCreatedEvent) =
        outbox.enqueue(JobType.COMMENT_CREATED, event.actorId, event.commentId)

    // Every new event = a function like this:
    @EventListener
    fun on(e: PostReactedEvent) =
        outbox.enqueue(JobType.POST_REACTED, e.actorId, e.postId)
}