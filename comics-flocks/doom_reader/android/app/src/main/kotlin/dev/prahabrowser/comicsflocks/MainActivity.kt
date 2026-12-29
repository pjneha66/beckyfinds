package dev.prahabrowser.comicsflocks

import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val library by lazy { BookLibrary(this) }
    private val vpn by lazy { ComicVpn(this) }
    private var pending: MethodChannel.Result? = null
    private fun orbotIntent() = packageManager.getLaunchIntentForPackage("org.torproject.android")
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger, "flock/files").setMethodCallHandler { call, result ->
            when (call.method) {
                "library" -> library.request(call.arguments as String, result)
                "torStatus" -> result.success(ComicTor.status)
                "torToggle" -> ComicTor.toggle(applicationContext, result)
                "orbotInstalled" -> result.success(orbotIntent() != null)
                "orbot" -> {
                    val target = orbotIntent() ?: Intent(Intent.ACTION_VIEW, Uri.parse("https://orbot.app/en/download/"))
                    result.success(runCatching { startActivity(target) }.isSuccess)
                }
                "vpn" -> { vpn.show(); result.success(null) }
                "pick" -> {
                    pending?.success(null)
                    pending = result
                    startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }, 802)
                }
                "external" -> {
                    val url = Uri.parse(call.arguments as String)
                    if (url.scheme == "https") runCatching { startActivity(Intent(Intent.ACTION_VIEW,url)) }
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
    }
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 803 || requestCode == 804) {
            vpn.result(requestCode, resultCode, data)
            return
        }
        if (requestCode != 802) return super.onActivityResult(requestCode,resultCode,data)
        pending?.success(if(resultCode == RESULT_OK) data?.data?.toString() else null)
        pending = null
    }
}
