import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const ink = Color(0xff090b0b),
    jade = Color(0xffccb387),
    gold = Color(0xffdbc594);
const host = 'comics-flocks.prahabrowser.workers.dev';
const tabs = ['', 'secret-wars', 'saved'];
void main() => runApp(
  MaterialApp(
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      brightness: Brightness.dark,
      scaffoldBackgroundColor: ink,
      colorScheme: ColorScheme.fromSeed(
        seedColor: jade,
        brightness: Brightness.dark,
      ).copyWith(primary: jade, surface: ink),
    ),
    home: const Library(),
  ),
);

class Library extends StatefulWidget {
  const Library({super.key});
  @override
  State<Library> createState() => _LibraryState();
}

class _LibraryState extends State<Library> {
  late final WebViewController web;
  int tab = 0;
  bool reading = false, ready = false, failed = false;
  final script = rootBundle.loadString('assets/edition.js');
  @override
  void initState() {
    super.initState();
    web = WebViewController();
    setup();
  }

  Future<void> setup() async {
    await web.setBackgroundColor(ink);
    await web.setJavaScriptMode(JavaScriptMode.unrestricted);
    if (web.platform is AndroidWebViewController) {
      await (web.platform as AndroidWebViewController).setOnShowFileSelector((
        _,
      ) async {
        final uri = await const MethodChannel(
          'flock/files',
        ).invokeMethod<String>('pick');
        return uri == null ? <String>[] : [uri];
      });
    }
    await web.addJavaScriptChannel(
      'FlockUI',
      onMessageReceived: (msg) {
        if (!mounted) return;
        final active = msg.message == 'reader';
        if (active != reading) {
          SystemChrome.setEnabledSystemUIMode(
            active ? SystemUiMode.immersiveSticky : SystemUiMode.edgeToEdge,
          );
        }
        setState(() {
          reading = active;
          if (tabs.contains(msg.message)) tab = tabs.indexOf(msg.message);
        });
      },
    );
    await web.setNavigationDelegate(
      NavigationDelegate(
        onNavigationRequest: (n) {
          final u = Uri.tryParse(n.url);
          if (!n.isMainFrame || (u?.scheme == 'https' && u?.host == host)) {
            return NavigationDecision.navigate;
          }
          if (u?.scheme == 'https') {
            const MethodChannel(
              'flock/files',
            ).invokeMethod<void>('external', n.url);
          }
          return NavigationDecision.prevent;
        },
        onWebResourceError: (e) {
          if (e.isForMainFrame == true && mounted) {
            setState(() => failed = true);
          }
        },
        onPageFinished: (url) async {
          if (Uri.tryParse(url)?.host != host) return;
          await web.runJavaScript(await script);
          if (mounted) setState(() => ready = true);
        },
      ),
    );
    await load();
  }

  Future<void> load() async {
    setState(() {
      ready = false;
      failed = false;
    });
    await web.loadRequest(Uri.https(host, '/').replace(fragment: tabs[tab]));
  }

  void select(int i) {
    setState(() => tab = i);
    web.runJavaScript("location.replace('#${tabs[i]}');window.scrollTo(0,0)");
  }

  Future<void> back() async {
    if (await web.runJavaScriptReturningResult(
          "(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true})()",
        ) ==
        true) {
      return;
    }
    if (tab != 0) {
      select(0);
      return;
    }
    if (Uri.tryParse(await web.currentUrl() ?? "")?.path != "/" &&
        await web.canGoBack()) {
      await web.goBack();
      return;
    }
    SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) back();
    },
    child: Scaffold(
      appBar: reading
          ? null
          : AppBar(
              toolbarHeight: 52,
              backgroundColor: ink,
              titleSpacing: 18,
              title: const Row(
                children: [
                  Icon(Icons.auto_stories_rounded, color: gold, size: 25),
                  SizedBox(width: 10),
                  Text(
                    'COMIC FLOCK',
                    style: TextStyle(
                      fontFamily: "serif",
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 2.2,
                    ),
                  ),
                ],
              ),
              actions: [
                IconButton(
                  tooltip: 'Reload',
                  onPressed: load,
                  icon: const Icon(
                    Icons.refresh_rounded,
                    color: Color(0xffa3aaa7),
                  ),
                ),
              ],
            ),
      body: SafeArea(
        top: reading,
        bottom: reading,
        child: Stack(
          fit: StackFit.expand,
          children: [
            WebViewWidget(controller: web),
            if (!ready || failed)
              ColoredBox(
                color: ink,
                child: Center(
                  child: failed
                      ? FilledButton.icon(
                          onPressed: load,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Connection failed · Retry'),
                        )
                      : const CircularProgressIndicator(color: jade),
                ),
              ),
          ],
        ),
      ),
      bottomNavigationBar: reading
          ? null
          : NavigationBar(
              height: 61,
              backgroundColor: const Color(0xff0d1010),
              indicatorColor: const Color(0xff363128),
              selectedIndex: tab,
              onDestinationSelected: ready ? select : null,
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.explore_outlined),
                  label: 'Discover',
                ),
                NavigationDestination(
                  icon: Icon(Icons.shield_outlined),
                  label: 'Secret Wars',
                ),
                NavigationDestination(
                  icon: Icon(Icons.bookmarks_outlined),
                  label: 'My shelf',
                ),
              ],
            ),
    ),
  );
}
