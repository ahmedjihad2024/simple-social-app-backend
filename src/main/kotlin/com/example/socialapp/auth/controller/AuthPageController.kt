package com.example.socialapp.auth.controller

import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Controller
import org.springframework.ui.Model
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam

@Controller
class AuthPageController(
    @Value($$"${app.auth.identifier:email}") private val identifierKind: String,
) {
    @GetMapping("/")
    fun home(): String = "home"

    @GetMapping("/login")
    fun login(@RequestParam(required = false) next: String?, model: Model): String =
        render("login", next, model)

    @GetMapping("/register")
    fun register(model: Model): String = render("register", null, model)

    @GetMapping("/forgot-password")
    fun forgotPassword(model: Model): String = render("recovery", null, model)

    private fun render(mode: String, next: String?, model: Model): String {
        model.addAttribute("mode", mode)
        model.addAttribute("identifierKind", identifierKind)
        model.addAttribute("next", next?.takeIf { it.startsWith("/") && !it.startsWith("//") } ?: "/")
        return "auth/auth"
    }
}
