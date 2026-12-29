package dev.prahabrowser.comicsflocks

import android.content.*
import android.os.*
import androidx.localbroadcastmanager.content.LocalBroadcastManager
import androidx.webkit.*
import io.flutter.plugin.common.MethodChannel
import org.torproject.jni.TorService

@Suppress("DEPRECATION")
object ComicTor : BroadcastReceiver(), ServiceConnection {
    private val main = Handler(Looper.getMainLooper())
    private val executor = java.util.concurrent.Executor { main.post(it) }
    private var service: TorService? = null
    private var bound = false
    private var ready = false
    private var pending: MethodChannel.Result? = null
    var status = "Off"
        private set
    private val timeout = Runnable { fail() }

    private fun finish(state: String) {
        main.removeCallbacks(timeout)
        status = state
        pending?.success(state)
        pending = null
    }

    private fun proxy(port: Int, done: Runnable) {
        val config = ProxyConfig.Builder().addProxyRule("http://127.0.0.1:$port").build()
        ProxyController.getInstance().setProxyOverride(config, executor, done)
    }

    private fun fail() {
        if (status == "Off" || status == "Stopping") return
        finish("Unavailable • web traffic blocked")
        proxy(1) {}
    }

    fun toggle(ctx: Context, result: MethodChannel.Result) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
            result.success("Update Android System WebView")
            return
        }
        if (status == "Stopping") return result.success(status)
        val bus = LocalBroadcastManager.getInstance(ctx)
        if (status != "Off") {
            finish("Stopping")
            bus.unregisterReceiver(this)
            if (bound) ctx.unbindService(this)
            bound = false
            ready = false
            service = null
            pending = result
            ProxyController.getInstance().clearProxyOverride(executor) { finish("Off") }
            return
        }
        pending = result
        status = "Connecting"
        // Block new requests until the first circuit is established.
        proxy(1) {
            if (pending !== result) return@proxy
            bus.registerReceiver(this, IntentFilter(TorService.ACTION_STATUS))
            TorService.getTorrc(ctx).writeText("SocksPort auto\nHTTPTunnelPort auto\n")
            bound = ctx.bindService(Intent(ctx, TorService::class.java), this, Context.BIND_AUTO_CREATE)
            if (bound) main.postDelayed(timeout, 90000) else fail()
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getStringExtra(TorService.EXTRA_STATUS)) {
            TorService.STATUS_ON -> { ready = true; connect() }
            TorService.STATUS_STOPPING, TorService.STATUS_OFF -> fail()
        }
    }

    override fun onServiceConnected(name: ComponentName, binder: IBinder) {
        service = (binder as TorService.LocalBinder).service
        connect()
    }

    override fun onServiceDisconnected(name: ComponentName) = fail()

    private fun connect() {
        val port = service?.httpTunnelPort ?: return
        if (!ready || status != "Connecting") return
        if (port <= 0) return fail()
        val request = pending
        proxy(port) { if (pending === request) finish("Connected") }
    }
}
