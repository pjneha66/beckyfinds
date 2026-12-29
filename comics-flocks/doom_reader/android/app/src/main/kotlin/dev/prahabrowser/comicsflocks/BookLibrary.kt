package dev.prahabrowser.comicsflocks

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.webkit.*
import io.flutter.plugin.common.MethodChannel
import org.json.JSONObject
import java.net.URI

internal class BookLibrary(private val activity: Activity) {
    private val script = activity.assets.open("library.js").bufferedReader().use { it.readText() }
    private val main = Handler(Looper.getMainLooper())
    private val allowed = setOf("openlibrary.org","oceanofpdf.com","en.wikisource.org","en.m.wikisource.org","fadedpage.com",
        "classics.mit.edu","globalgreyebooks.com","gutenberg.net.au","open.umn.edu","saylordotorg.github.io","standardebooks.org","gutenberg.org")
    private fun origin(raw: String): String? = runCatching {
        val uri = URI(raw)
        require(uri.scheme=="https" && uri.port in listOf(-1,443) && uri.userInfo==null)
        uri.host.removePrefix("www.").replace("en.m.wikisource.org","en.wikisource.org")
    }.getOrNull()
    private var cancel: (() -> Unit)? = null
    fun request(raw: String, result: MethodChannel.Result) {
        val params = JSONObject(raw)
        val url = params.getString("url")
        val site = origin(url)
        if (activity.packageName!="dev.prahabrowser.bookflock" || (site !in allowed && site?.endsWith(".libretexts.org")!=true)) {
            result.success("{}")
            return
        }
        cancel?.invoke()
        val list = params.optString("mode")=="list"
        val view = WebView(activity)
        var verification: android.app.Dialog? = null
        view.translationX = -10000f
        activity.addContentView(view, android.view.ViewGroup.LayoutParams(-1,-1))
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = true
        }
        var done=false
        val timeout=Runnable { cancel?.invoke() }
        fun finish(data: String) {
            if(done) return
            done=true
            cancel=null
            main.removeCallbacks(timeout)
            verification?.dismiss()
            (view.parent as? android.view.ViewGroup)?.removeView(view)
            view.stopLoading()
            view.destroy()
            result.success(data)
        }
        cancel={ finish("{}") }
        main.postDelayed(timeout,180000)
        var attempts=0
        var triedPdf=false
        fun inspect() {
            if(done || origin(view.url?:"")!=site) return
            view.evaluateJavascript("$script(\""+(if(list) "list" else "read")+"\")") { rawData ->
                if(done) return@evaluateJavascript
                val data=runCatching { JSONObject(rawData) }.getOrNull() ?: JSONObject()
                if (verification!=null && !data.optBoolean("wait")) verification?.hide()
                if (data.optBoolean("wait") && verification==null) {
                    (view.parent as? android.view.ViewGroup)?.removeView(view)
                    verification=android.app.Dialog(activity).apply {
                        setTitle("Verify access")
                        view.translationX=0f
                        setContentView(view,android.view.ViewGroup.LayoutParams(-1,-1))
                        setOnCancelListener { finish("{}") }
                        show()
                        window?.setLayout(-1,-1)
                    }
                }
                val file=data.optString("file")
                if(data.optBoolean("wait") || data.optBoolean("pending") || (list && data.optJSONArray("items")?.length()==0 && attempts<3)) {
                    attempts++
                    main.postDelayed({ inspect() },900)
                } else if(file.isNotEmpty()) {
                    val oceanFile=site=="oceanofpdf.com" && origin(file)?.matches(Regex("fs[0-9]+[.]oceanofpdf[.]com"))==true
                    if(origin(file)!=site && !oceanFile) { finish("{}"); return@evaluateJavascript }
                    val cookies=CookieManager.getInstance().getCookie(file)
                    val agent=view.settings.userAgentString
                    val referer=view.url?:url
                    Thread {
                        val files=mutableListOf(file)
                        if(site=="open.umn.edu") data.optJSONArray("alternates")?.let { links ->
                            for(i in 0 until links.length()) {
                                val link=links.optString(i)
                                if(origin(link)==site) files.add(link)
                            }
                        }
                        val doc=files.firstNotNullOfOrNull { link ->
                            runCatching { BookFile.load(activity, link, cookies, agent, referer) }.getOrNull()
                        }
                        main.post {
                            if(done && doc==null) return@post
                            if(doc==null && oceanFile && data.optBoolean("hasPdf") && !triedPdf) {
                                triedPdf=true
                                view.evaluateJavascript("window.bookPdfOnly=true; window.bookDownload=null") { inspect() }
                                return@post
                            }
                            if(doc?.has("pdf")==true) {
                                val name=doc.getString("pdf")
                                if(done || activity.isDestroyed || runCatching { BookFile.showPdf(activity,name,url) }.isFailure) {
                                    java.io.File(activity.cacheDir,name).delete()
                                    finish("{}")
                                    return@post
                                }
                            }
                            if(!done) {
                                finish((doc?:JSONObject().put("author",data.optString("author"))).toString())
                            }
                        }
                    }.start()
                } else finish(data.toString())
            }
        }
        var pending=false
        view.webViewClient=object: WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) =
                r.isForMainFrame && origin(r.url.toString())!=site
            override fun onPageFinished(v: WebView, loaded: String) {
                if(!done && !pending && origin(loaded)==site) {
                    pending=true
                    main.postDelayed({ inspect() },300)
                }
            }
        }
        view.loadUrl(url)
    }
}
