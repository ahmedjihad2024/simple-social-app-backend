package com.example.socialapp.notification   // Adjust the package

import com.example.socialapp.post.PostRepository
import com.example.socialapp.post.comment.CommentRepository
import com.example.socialapp.post.reaction.PostLikeRepository
import org.springframework.stereotype.Component
import java.util.UUID

/** Each Job type has one Handler. The Worker knows nothing about the details of any type. */
interface JobHandler {
    val type: JobType
    fun handle(job: JobContext)
}

/**
 * Automatically collects all Handlers, and fails startup if a Handler for a new type is missing
 * (better than discovering this in production).
 */
@Component
class JobHandlerRegistry(handlers: List<JobHandler>) {

    private val byType: Map<JobType, JobHandler> = handlers.associateBy { it.type }

    init {
        check(byType.size == handlers.size) { "Duplicate JobHandler for the same JobType" }
        val missing = JobType.entries - byType.keys
        check(missing.isEmpty()) { "Missing JobHandler for: $missing" }
    }

    fun handlerFor(type: JobType): JobHandler = byType.getValue(type)
}

// ── Queries you need to add to your existing repositories (adjust names) ──
//
// interface CommentRepository {
//     @Query("select c.postId from Comment c where c.id = :id")
//     fun findPostIdById(id: UUID): UUID?
//
//     @Query("select distinct c.accountId from Comment c where c.postId = :postId")
//     fun findDistinctCommenterIds(postId: UUID): List<UUID>
// }
//
// interface PostRepository {
//     @Query("select p.accountId from Post p where p.id = :id")
//     fun findOwnerId(id: UUID): UUID?
// }

/**
 * Comment was created -> notify:
 *  - Post owner (POST_COMMENTED)
 *  - Other previous commenters (POST_ALSO_COMMENTED)
 * And do not notify the comment author.
 */


@Component
class CommentCreatedHandler(
    private val comments: CommentRepository,
    private val posts: PostRepository,
    private val dispatcher: NotificationDispatcher,
) : JobHandler {

    override val type = JobType.COMMENT_CREATED

    override fun handle(job: JobContext) {
        // Comment or post might have been deleted before the job executes: ignore quietly
        val postId = comments.findPostIdById(job.subjectId) ?: return
        val ownerId = posts.findOwnerId(postId) ?: return

        // Avoid to send to who is created this comment
        if(ownerId == job.actorId) return

        val commands = buildList {
                add(command(ownerId, NotificationType.POST_COMMENTED, job, postId))
        }

        dispatcher.dispatch(commands)
    }

    private fun command(recipientId: UUID, type: NotificationType, job: JobContext, postId: UUID) =
        NotificationCommand(
            recipientId = recipientId,
            actorId = job.actorId,
            type = type,
            targetId = postId,                           // Notification opens the post
            dedupeKey = "${type.name}:${job.subjectId}", // Notification type + comment
        )
}


@Component
class PostReactedHandler(
    private val posts: PostRepository,
    private val dispatcher: NotificationDispatcher,
) : JobHandler {

    override val type = JobType.POST_REACTED

    override fun handle(job: JobContext) {
        // Comment or post might have been deleted before the job executes: ignore quietly
        val postId = job.subjectId
        if(!posts.existsById(job.subjectId)) return
        val ownerId = posts.findOwnerId(postId) ?: return

        // Avoid to send to who is created this like
        if(ownerId == job.actorId) return

        val commands = buildList {
                add(command(ownerId, NotificationType.POST_REACTED, job, postId))
        }

        dispatcher.dispatch(commands)
    }

    private fun command(recipientId: UUID, type: NotificationType, job: JobContext, postId: UUID) =
        NotificationCommand(
            recipientId = recipientId,
            actorId = job.actorId,
            type = type,
            targetId = postId,                           // Notification opens the post
            dedupeKey = "${type.name}:${job.subjectId}", // Notification type + comment
        )
}