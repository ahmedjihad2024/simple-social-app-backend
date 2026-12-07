package com.example.socialapp.sharelink.controller

import com.example.socialapp.sharelink.ShareEntity
import com.example.socialapp.sharelink.ShareLandingPageRenderer
import com.example.socialapp.sharelink.ShareLinkService
import com.example.socialapp.sharelink.SharePreview
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest
import org.springframework.context.annotation.Import
import org.springframework.test.context.bean.override.mockito.MockitoBean
import org.springframework.test.context.TestPropertySource
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.get
import org.mockito.BDDMockito.given

@WebMvcTest(ShareLinkController::class)
@AutoConfigureMockMvc(addFilters = false)
@Import(ShareLandingPageRenderer::class)
@TestPropertySource(properties = [
    "app.share-link.app-name=SocialApp",
    "app.share-link.default-description=Open this link in the app.",
    "app.share-link.app-scheme=myapp",
    "app.share-link.base-url=https://social.example",
])
class ShareLinkControllerTest {
    @Autowired
    private lateinit var mockMvc: MockMvc

    @MockitoBean
    private lateinit var shareLinkService: ShareLinkService

    @Test
    fun `renders escaped metadata and deep link, and omits image without preview image`() {
        val id = "abc123"
        given(shareLinkService.preview(ShareEntity.POST, id)).willReturn(
            SharePreview(
                title = "<script>alert(\"x\")</script>",
                description = "Description",
                imageUrl = null,
                entity = ShareEntity.POST,
                id = id,
            ),
        )

        mockMvc.get("/post/{id}", id)
            .andExpect {
                status { isOk() }
                content { contentTypeCompatibleWith("text/html") }
                content { string(org.hamcrest.Matchers.containsString("property=\"og:title\" content=\"&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;\"")) }
                content { string(org.hamcrest.Matchers.containsString("myapp://post/$id")) }
                content { string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("property=\"og:image\""))) }
                content { string(org.hamcrest.Matchers.containsString("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;")) }
                content { string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("<script>alert"))) }
            }
    }
}
