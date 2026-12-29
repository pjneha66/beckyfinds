package dev.prahabrowser.comicsflocks

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.VpnService
import android.widget.Toast
import com.wireguard.android.backend.GoBackend
import com.wireguard.android.backend.Tunnel
import com.wireguard.config.Config
import java.util.concurrent.Executors

internal class ComicVpn(private val activity: Activity) {
    private val appName = activity.applicationInfo.loadLabel(activity.packageManager)
    private companion object {
        val worker = Executors.newSingleThreadExecutor()
        var backend: GoBackend? = null
        var profile: Config? = null
        @Volatile var busy = false
        @Volatile var active = false
        val tunnel = object : Tunnel {
            override fun getName() = "FlockReader"
            override fun onStateChange(state: Tunnel.State) { active = state == Tunnel.State.UP }
        }
    }

    fun show() {
        if (busy) return message("VPN operation in progress")
        val dialog = AlertDialog.Builder(activity)
            .setTitle("$appName VPN")
            .setNegativeButton("Close", null)
        if (active) {
            dialog.setMessage("WireGuard is on for $appName only. Other apps and external browsers are outside this tunnel.")
                .setPositiveButton("Disconnect") { _, _ -> change(false) }
        } else {
            dialog.setMessage("Only $appName uses this VPN. Connecting replaces any current VPN in this Android profile. Use a trusted WireGuard .conf file. Its routes determine which destinations use the tunnel. The app keeps the profile in memory only.")
                .setNeutralButton("Import .conf") { _, _ ->
                    activity.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }, 803)
                }
            if (profile != null) dialog.setPositiveButton("Connect") { _, _ -> prepare() }
        }
        dialog.show()
    }

    fun result(code: Int, status: Int, data: Intent?) {
        if (status != Activity.RESULT_OK) return
        if (code == 804) {
            if (profile != null) change(true)
            return
        }
        val uri = data?.data ?: return
        busy = true
        worker.execute {
            val parsed = runCatching {
                require(uri.scheme == "content")
                val bytes = ByteArray(65537)
                var count = 0
                requireNotNull(activity.contentResolver.openInputStream(uri)).use { input ->
                    while (count < bytes.size) {
                        val n = input.read(bytes, count, bytes.size - count)
                        if (n <= 0) break
                        count += n
                    }
                }
                require(count < bytes.size)
                val pkg = activity.packageName
                val text = String(bytes, 0, count, Charsets.UTF_8).removePrefix("\uFEFF")
                    .lineSequence().map { it.substringBefore('#').trim() }
                    .filterNot { it.substringBefore('=').trim().lowercase() in setOf("includedapplications", "excludedapplications") }
                    .joinToString("\n") { if (it.equals("[Interface]", true)) "[Interface]\nIncludedApplications = $pkg" else it }
                Config.parse(text.byteInputStream()).also {
                    require(it.`interface`.includedApplications == setOf(pkg))
                    require(it.`interface`.excludedApplications.isEmpty())
                    require(it.peers.any { p -> p.endpoint.isPresent && p.allowedIps.isNotEmpty() })
                }
            }.getOrNull()
            activity.runOnUiThread {
                profile = parsed
                busy = false
                if (!activity.isDestroyed) {
                    if (parsed == null) message("Invalid WireGuard profile. Check the file, endpoint and routes.")
                    else show()
                }
            }
        }
    }

    private fun prepare() {
        val permission = VpnService.prepare(activity)
        if (permission == null) change(true) else activity.startActivityForResult(permission, 804)
    }

    private fun change(up: Boolean) {
        if (busy) return
        busy = true
        worker.execute {
            val result = runCatching {
                val engine = backend ?: GoBackend(activity.applicationContext).also { backend = it }
                if (up) engine.setState(tunnel, Tunnel.State.UP, requireNotNull(profile))
                else engine.setState(tunnel, Tunnel.State.DOWN, null)
            }
            busy = false
            activity.runOnUiThread {
                if (!activity.isDestroyed) message(when {
                    result.isFailure -> "VPN change failed. Check Android VPN settings and the profile."
                    active -> "$appName VPN enabled"
                    else -> "$appName VPN off"
                })
            }
        }
    }

    private fun message(text: String) = Toast.makeText(activity, text, Toast.LENGTH_LONG).show()
}
