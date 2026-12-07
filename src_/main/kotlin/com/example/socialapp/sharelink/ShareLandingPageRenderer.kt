package com.example.socialapp.sharelink

import org.springframework.stereotype.Component
import java.net.URI

/** Values consumed by the Thymeleaf share landing page. */
data class SharePageModel(
    val title: String,
    val description: String,
    val imageUrl: String?,
    val deepLink: String,
    val canonicalUrl: String,
    val appName: String,
    val iosAppStoreId: String?,
    val appStoreUrl: String?,
    val playStoreUrl: String?,
)

/** Builds the typed view model; HTML rendering and escaping are handled by Thymeleaf. */
@Component
class ShareLandingPageRenderer(
    private val props: ShareLinkProperties,
) {
    fun buildModel(
        entity: ShareEntity,
        id: String,
        preview: SharePreview?,
        canonicalUrl: String,
    ): SharePageModel {
        val image = preview?.imageUrl?.takeIf { it.isNotBlank() }?.let(::absoluteHttpsImageUrl)
        return SharePageModel(
            title = preview?.title?.takeIf { it.isNotBlank() } ?: props.appName,
            description = preview?.description?.takeIf { it.isNotBlank() } ?: props.defaultDescription,
            imageUrl = image,
            deepLink = "${props.appScheme}://${entity.segment}/$id",
            canonicalUrl = canonicalUrl,
            appName = props.appName,
            iosAppStoreId = props.iosAppStoreId.takeIf { it.isNotBlank() },
            appStoreUrl = props.appStoreUrl.takeIf { it.isNotBlank() },
            playStoreUrl = props.playStoreUrl.takeIf { it.isNotBlank() },
        )
    }

    private fun absoluteHttpsImageUrl(imageUrl: String): String {
        val image = URI(imageUrl)
        val resolved = if (image.isAbsolute) image else {
            URI(props.baseUrl.trimEnd('/') + "/").resolve(image)
        }
        require(resolved.host != null) { "Share image URL must resolve to an absolute URL" }
        return URI("https", resolved.userInfo, resolved.host, resolved.port, resolved.path, resolved.query, resolved.fragment).toASCIIString()
    }
}
