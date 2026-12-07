package com.example.socialapp.notification

import java.util.UUID

enum class TargetType { POST, COMMENT, ACCOUNT }

enum class NotificationType(val targetType: TargetType) {
    POST_COMMENTED(TargetType.POST),        // Post owner: "Someone commented on your post"
    POST_ALSO_COMMENTED(TargetType.POST),   // Other commenters: "Someone also commented on a post you commented on"
    COMMENT_REPLIED(TargetType.POST),       // Someone replied to your comment
    POST_REACTED(TargetType.POST),          // Someone reacted to your post
    ACCOUNT_FOLLOWED(TargetType.ACCOUNT),   // Someone followed you
}



/** Every new event in the system = a line here + one Handler. */
enum class JobType { COMMENT_CREATED, POST_REACTED, /*ACCOUNT_FOLLOWED*/ }

enum class JobStatus { PENDING, DONE, FAILED }

/** What the Handler receives: simple data, not an entity. */
data class JobContext(val jobId: UUID, val actorId: UUID, val subjectId: UUID)
