package com.example.socialapp.account.controller

import org.springframework.stereotype.Controller
import org.springframework.ui.Model
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping

@Controller
class CommunityPageController {
    @GetMapping("/profile")
    fun profile(model: Model) = render("profile", null, model)

    @GetMapping("/notifications")
    fun notifications(model: Model) = render("notifications", null, model)

    @GetMapping("/settings")
    fun settings(model: Model) = render("settings", null, model)

    @GetMapping("/posts/{id}")
    fun post(@PathVariable id: String, model: Model) = render("post", id, model)

    private fun render(screen: String, postId: String?, model: Model): String {
        model.addAttribute("screen", screen)
        model.addAttribute("postId", postId ?: "")
        return "community"
    }
}
