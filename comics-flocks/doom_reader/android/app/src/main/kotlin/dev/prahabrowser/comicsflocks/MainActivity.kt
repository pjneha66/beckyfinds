package dev.prahabrowser.comicsflocks

import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pending: MethodChannel.Result? = null
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger, "flock/files").setMethodCallHandler { call, result ->
            when (call.method) {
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
        if (requestCode != 802) return super.onActivityResult(requestCode,resultCode,data)
        pending?.success(if(resultCode == RESULT_OK) data?.data?.toString() else null)
        pending = null
    }
}
