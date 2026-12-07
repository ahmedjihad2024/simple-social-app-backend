package com.example.socialapp.post.reaction

import com.example.socialapp.common.dto.ApiResponse
import com.example.socialapp.common.exception.ApiException
import com.example.socialapp.common.extentions.toUuid
import com.example.socialapp.common.extentions.toMediaUrl
import com.example.socialapp.common.storage.FileCategory
import com.example.socialapp.post.PostRepository
import com.example.socialapp.post.dto.ReactionsResponse
import com.example.socialapp.post.reaction.dto.ReactRequest
import com.example.socialapp.post.reaction.dto.ReactResponse
import com.example.socialapp.post.reaction.dto.ReactionPersonResponse
import com.example.socialapp.post.mapper.toResponse
import com.example.socialapp.post.reaction.event.PostReactedEvent
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.data.domain.Pageable
import org.springframework.transaction.annotation.Transactional

@Service
class PostLikeService(
    private val postLikeRepository: PostLikeRepository,
    private val postRepository: PostRepository,
    private val eventPublisher: ApplicationEventPublisher,
) {

    @Transactional(readOnly = true)
    fun getPeopleWhoReacted(postId: String, type: Reaction?, pageable: Pageable): ApiResponse<List<ReactionPersonResponse>> {
        val postUuid = postId.toUuid()
        if (!postRepository.existsById(postUuid)) throw ApiException.NotFound("error.post.not_found")
        val page = postLikeRepository.findPeopleWhoReacted(postUuid, type?.name, pageable)
        return ApiResponse.paged(page.map { person ->
            ReactionPersonResponse(
                accountId = person.accountId,
                name = person.name?.trim()?.ifBlank { null } ?: "SocialApp member",
                avatarUrl = person.avatarFilename.toMediaUrl(FileCategory.AVATAR),
                type = person.type,
            )
        })
    }

    @Transactional
    fun react(
        postId: String,
        accountId: String,
        request: ReactRequest,
    ): ApiResponse<ReactResponse> {
        val postUuid = postId.toUuid()
        val accountUuid = accountId.toUuid()

        if (!postRepository.existsById(postUuid)) {
            throw ApiException.NotFound("error.post.not_found")
        }

        postLikeRepository.react(
            accountId = accountUuid,
            postId = postUuid,
            type = request.type.name,
        )

        val breakdown = postLikeRepository.getReactions(postId = postUuid, viewerId = accountUuid)

        eventPublisher.publishEvent(PostReactedEvent(postId = postUuid, actorId = accountUuid))

        return ApiResponse.ok(breakdown.toResponse())
    }

    @Transactional
    fun removeReaction(
        postId: String,
        accountId: String,
    ): ApiResponse<ReactResponse> {
        val postUuid = postId.toUuid()
        val accountUuid = accountId.toUuid()

        if (!postRepository.existsById(postUuid)) {
            throw ApiException.NotFound("error.post.not_found")
        }

        val likeId = PostLikeId(accountId = accountUuid, postId = postUuid)
        if (postLikeRepository.existsById(likeId)) {
            postLikeRepository.deleteById(likeId)
        }

        val breakdown = postLikeRepository.getReactions(postId = postUuid, viewerId = accountUuid)

        return ApiResponse.ok(breakdown.toResponse())
    }
}


