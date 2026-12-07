package com.example.socialapp.post.reaction.event

import java.util.UUID

data class PostReactedEvent(val postId: UUID, val actorId: UUID)
