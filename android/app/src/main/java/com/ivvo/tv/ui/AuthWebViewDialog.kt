package com.ivvo.tv.ui

import android.annotation.SuppressLint
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay

/**
 * In-app Google / AI Studio Auth Bridge sign-in dialog.
 * Shares cookies directly with OkHttp via Android's CookieManager so /api/ endpoints
 * on *.run.app preview URLs unlock cleanly right inside the native app.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun AuthWebViewDialog(
    serverUrl: String,
    onAuthenticated: () -> Unit,
    onDismiss: () -> Unit
) {
    val cleanBase = serverUrl.trim().trimEnd('/')
    val entryUrl = "$cleanBase/"
    var progress by remember { mutableIntStateOf(0) }
    var authDoneTriggered by remember { mutableStateOf(false) }
    var pageErrorMessage by remember { mutableStateOf<String?>(null) }
    var isWakingUpSplash by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    // While AI Studio's "Please wait while your application starts..." screen is shown,
    // periodically check DOM / reload so the user doesn't get stuck waiting manually.
    LaunchedEffect(isWakingUpSplash, authDoneTriggered) {
        if (!isWakingUpSplash || authDoneTriggered) return@LaunchedEffect
        var ticks = 0
        while (isWakingUpSplash && !authDoneTriggered) {
            delay(3500L)
            ticks += 1
            val wv = webViewRef ?: continue
            wv.evaluateJavascript(
                "(function(){return (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0,200) : '');})()"
            ) { rawResult ->
                val text = rawResult?.trim('"').orEmpty()
                val looksLikeIvvo = text.contains("IVVO", ignoreCase = true) ||
                    text.contains("TeleMost", ignoreCase = true)
                val stillStarting = text.contains("application starts", ignoreCase = true) ||
                    text.contains("Reload now", ignoreCase = true)
                if (looksLikeIvvo && !stillStarting) {
                    isWakingUpSplash = false
                    authDoneTriggered = true
                    CookieManager.getInstance().flush()
                    onAuthenticated()
                } else if (stillStarting && ticks % 2 == 0) {
                    wv.reload()
                }
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF07090D))
                .statusBarsPadding()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF0C1018))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Вход в сервер IVVO",
                        color = Color(0xFFF8FAFC),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Войдите в Google один раз для доступа к переводу",
                        color = Color(0xFF94A3B8),
                        fontSize = 12.sp
                    )
                }

                Spacer(modifier = Modifier.width(6.dp))

                IconButton(onClick = { webViewRef?.reload() }) {
                    Icon(
                        imageVector = IvvoIcons.Refresh,
                        contentDescription = "Обновить",
                        tint = Color(0xFF38BDF8),
                        modifier = Modifier.size(20.dp)
                    )
                }

                Button(
                    onClick = {
                        CookieManager.getInstance().flush()
                        onAuthenticated()
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF38BDF8),
                        contentColor = Color(0xFF07090D)
                    )
                ) {
                    Text("Готово", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }

                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = IvvoIcons.Close,
                        contentDescription = "Закрыть",
                        tint = Color(0xFF94A3B8),
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            if (progress in 1..99) {
                LinearProgressIndicator(
                    progress = { progress / 100f },
                    color = Color(0xFF38BDF8),
                    trackColor = Color(0xFF1E293B),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            if (!pageErrorMessage.isNullOrBlank()) {
                Text(
                    text = pageErrorMessage ?: "",
                    color = Color(0xFFFCA5A5),
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF2A0F14))
                        .padding(horizontal = 14.dp, vertical = 10.dp)
                )
            } else if (isWakingUpSplash) {
                Text(
                    text = "Dev-сервер AI Studio просыпается (если экран висит >15 сек — откройте проект в AI Studio на ПК или сделайте Deploy в Cloud Run, чтобы вход больше никогда не требовался).",
                    color = Color(0xFFBAE6FD),
                    fontSize = 12.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF0F1E2E))
                        .padding(horizontal = 14.dp, vertical = 9.dp)
                )
            }

            AndroidView(
                factory = { ctx ->
                    WebView(ctx).apply {
                        webViewRef = this
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                        val cm = CookieManager.getInstance()
                        cm.setAcceptCookie(true)
                        cm.setAcceptThirdPartyCookies(this, true)

                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.databaseEnabled = true
                        settings.javaScriptCanOpenWindowsAutomatically = true
                        // Use clean Chrome Mobile UA (Google OAuth blocks WebViews containing "; wv")
                        settings.userAgentString =
                            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36"

                        webChromeClient = object : WebChromeClient() {
                            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                progress = newProgress
                            }
                        }

                        webViewClient = object : WebViewClient() {
                            override fun onReceivedHttpError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                errorResponse: WebResourceResponse?
                            ) {
                                super.onReceivedHttpError(view, request, errorResponse)
                                if (request?.isForMainFrame == true && errorResponse?.statusCode == 404) {
                                    pageErrorMessage =
                                        "Этот адрес сервера вернул 404 (не найден). Закройте окно и смените адрес сервера в Меню."
                                }
                            }

                            override fun onReceivedError(
                                view: WebView?,
                                request: WebResourceRequest?,
                                error: WebResourceError?
                            ) {
                                super.onReceivedError(view, request, error)
                                if (request?.isForMainFrame == true) {
                                    pageErrorMessage =
                                        "Ошибка загрузки (${error?.description ?: "нет соединения"})"
                                }
                            }

                            override fun onPageFinished(view: WebView?, url: String?) {
                                super.onPageFinished(view, url)
                                val current = url ?: return
                                if (!authDoneTriggered &&
                                    current.startsWith(cleanBase) &&
                                    !current.contains("__cookie_check") &&
                                    !current.contains("applet-auth-bridge") &&
                                    !current.contains("accounts.google.com")
                                ) {
                                    view?.evaluateJavascript(
                                        "(function(){return (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0,220) : '');})()"
                                    ) { rawResult ->
                                        val text = rawResult?.trim('"').orEmpty()
                                        val isErrorPage = text.contains("Page not found", ignoreCase = true) ||
                                            text.contains("Error:", ignoreCase = true) ||
                                            text.contains("404", ignoreCase = true)
                                        val isWakeSplash = text.contains("application starts", ignoreCase = true) ||
                                            text.contains("Reload now", ignoreCase = true)
                                        val looksLikeIvvo = text.contains("IVVO", ignoreCase = true) ||
                                            text.contains("TeleMost", ignoreCase = true) ||
                                            text.contains("languages", ignoreCase = true)
                                        if (isWakeSplash) {
                                            isWakingUpSplash = true
                                        } else if (!isErrorPage && looksLikeIvvo) {
                                            isWakingUpSplash = false
                                            authDoneTriggered = true
                                            CookieManager.getInstance().flush()
                                            onAuthenticated()
                                        }
                                    }
                                } else {
                                    isWakingUpSplash = false
                                }
                            }
                        }

                        loadUrl(entryUrl)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            )
        }
    }
}
