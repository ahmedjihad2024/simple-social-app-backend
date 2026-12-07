package com.example.socialapp.post.reaction.dto

import com.example.socialapp.post.reaction.Reaction
import java.util.UUID

data class ReactionPersonResponse(
    val accountId: UUID,
    val name: String,
    val avatarUrl: String?,
    val type: Reaction,
)
