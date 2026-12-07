package com.example.socialapp.post.comment.event

import java.util.UUID


data class CommentCreatedEvent(val commentId: UUID, val actorId: UUID)
