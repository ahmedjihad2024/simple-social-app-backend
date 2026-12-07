package com.example.socialapp.sharelink.controller

import com.example.socialapp.sharelink.ShareEntity
import com.example.socialapp.sharelink.ShareLandingPageRenderer
import com.example.socialapp.sharelink.ShareLinkService
import io.swagger.v3.oas.annotations.Hidden
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.MediaType
import org.springframework.stereotype.Controller
import org.springframework.ui.Model
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable


@Hidden
@Controller
class ShareLinkController(
    private val shareLinkService: ShareLinkService,
    private val renderer: ShareLandingPageRenderer,
) {
    @GetMapping("/post/{id}", produces = [MediaType.TEXT_HTML_VALUE])
    fun post(
        @PathVariable id: String,
        request: HttpServletRequest,
        response: HttpServletResponse,
        model: Model,
    ): String = page(ShareEntity.POST, id, request, response, model)

    private fun page(
        entity: ShareEntity,
        id: String,
        request: HttpServletRequest,
        response: HttpServletResponse,
        model: Model,
    ): String {
//        val preview = shareLinkService.preview(entity, id)
//        model.addAttribute(
//            "page",
//            renderer.buildModel(
//                entity = entity,
//                id = id,
//                preview = preview,
//                canonicalUrl = request.requestURL.toString(),
//            ),
//        )
//        // Always 200: a 404 makes chat apps drop the link preview entirely.
//        response.setHeader("Cache-Control", "public, max-age=300")
//        response.contentType = "text/html;charset=UTF-8"
        return "share-landing"
    }
}
