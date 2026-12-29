import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const books = bool.fromEnvironment('BOOKS');
const manga = bool.fromEnvironment('MANGA');
const brand = books
    ? 'Book Flock'
    : manga
    ? 'Manga Flocks'
    : 'Comic Flock';
const ink = books
        ? Color(0xff0e3029)
        : manga
        ? Color(0xff071725)
        : Color(0xff090b0b),
    jade = Color(0xffccb387),
    gold = Color(0xffdbc594);
const host = books
    ? 'book-flock.prahabrowser.workers.dev'
    : manga
    ? 'manga-flocks.prahabrowser.workers.dev'
    : 'comics-flocks.prahabrowser.workers.dev';
const tabs = books
    ? ['', 'sources', 'shelf']
    : ['', manga ? 'catalog' : 'secret-wars', 'saved'];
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
  final script = rootBundle.loadString(
    books ? 'assets/books.js' : 'assets/edition.js',
  );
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
    if (books) {
      await web.addJavaScriptChannel(
        'BookLibrary',
        onMessageReceived: (message) async {
          final data = jsonDecode(message.message);
          if (data is! Map || data['id'] is! int || data['url'] is! String) {
            return;
          }
          final uri = Uri.tryParse(data['url']);
          if (uri == null || sourceName(uri) == null) return;
          String response = '{}';
          try {
            response =
                await const MethodChannel(
                  'flock/files',
                ).invokeMethod<String>('library', message.message) ??
                '{}';
          } on PlatformException {
            // The reader reports a missing edition if extraction fails.
          }
          if (mounted) {
            await web.runJavaScript(
              'window.bookResult?.(${data['id']},${jsonEncode(response)})',
            );
          }
        },
      );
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
          if (books) return NavigationDecision.prevent;
          if (u != null && sourceName(u) != null) {
            if (mounted && ModalRoute.of(context)?.isCurrent == true) {
              Navigator.push(
                context,
                MaterialPageRoute<void>(builder: (_) => SourceReader(u)),
              );
            }
            return NavigationDecision.prevent;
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
    await web.loadRequest(
      Uri.https(host, '/', {'androidReader': '1'}).replace(fragment: tabs[tab]),
    );
  }

  Future<void> showVpn() async {
    const channel = MethodChannel('flock/files');
    final status = await channel.invokeMethod<String>('torStatus');
    final installed =
        await channel.invokeMethod<bool>('orbotInstalled') ?? false;
    if (!mounted) return;
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      backgroundColor: const Color(0xff101714),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Built-in Tor · $status',
                style: const TextStyle(
                  fontSize: 22,
                  color: gold,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Routes new $brand web requests through Tor for this session. Other apps and external browsers are unaffected. Some sites block Tor. If connection fails, disconnect to resume normal browsing.',
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: () => Navigator.pop(ctx, 'tor'),
                child: Text(
                  status == 'Off' ? 'Connect to Tor' : 'Disconnect Tor',
                ),
              ),
              if (status == 'Off') ...[
                const SizedBox(height: 16),
                const Text(
                  'Optional external VPN • In Orbot, select only $brand and start the VPN.',
                ),
                TextButton(
                  onPressed: () => Navigator.pop(ctx, 'orbot'),
                  child: Text(
                    installed ? 'Open Orbot' : 'Get Orbot from orbot.app',
                  ),
                ),
                TextButton(
                  onPressed: () => Navigator.pop(ctx, 'vpn'),
                  child: const Text('WireGuard settings'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
    if (!mounted || choice == null) return;
    if (choice == 'tor') {
      final messenger = ScaffoldMessenger.of(context);
      if (status == 'Off') {
        messenger.showSnackBar(
          const SnackBar(
            content: Text('Connecting to Tor… Tap the key again to cancel.'),
          ),
        );
      }
      final state = await channel.invokeMethod<String>('torToggle');
      if (!mounted || state == 'Stopping') return;
      messenger.hideCurrentSnackBar();
      messenger.showSnackBar(SnackBar(content: Text('Tor · $state')));
      if (state == 'Connected' || state == 'Off') await web.reload();
    } else if (choice == 'vpn') {
      await channel.invokeMethod<void>('vpn');
    } else {
      final opened = await channel.invokeMethod<bool>('orbot');
      if (mounted && opened != true) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Could not open Orbot. Visit orbot.app in your browser.',
            ),
          ),
        );
      }
    }
  }

  void select(int i) {
    setState(() => tab = i);
    web.runJavaScript("location.replace('#${tabs[i]}');window.scrollTo(0,0)");
  }

  Future<void> back() async {
    if (await web.runJavaScriptReturningResult(
          "window.flockReaderBack?.() || (()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true})()",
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
                  Icon(
                    books
                        ? Icons.search
                        : manga
                        ? Icons.sailing_rounded
                        : Icons.auto_stories_rounded,
                    color: gold,
                    size: 25,
                  ),
                  SizedBox(width: 10),
                  Text(
                    books
                        ? 'BOOK FLOCK'
                        : manga
                        ? 'MANGA FLOCKS'
                        : 'COMIC FLOCK',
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
                  tooltip: '$brand VPN',
                  onPressed: showVpn,
                  icon: const Icon(Icons.vpn_key_outlined, color: gold),
                ),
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
              backgroundColor: books || manga ? ink : const Color(0xff0d1010),
              indicatorColor: books
                  ? const Color(0xff386454)
                  : manga
                  ? const Color(0xffa52c29)
                  : const Color(0xff363128),
              selectedIndex: tab,
              onDestinationSelected: ready ? select : null,
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.explore_outlined),
                  label: 'Discover',
                ),
                NavigationDestination(
                  icon: Icon(
                    books
                        ? Icons.public
                        : manga
                        ? Icons.travel_explore
                        : Icons.shield_outlined,
                  ),
                  label: books
                      ? 'Sources'
                      : manga
                      ? 'Browse'
                      : 'Secret Wars',
                ),
                NavigationDestination(
                  icon: Icon(Icons.bookmarks_outlined),
                  label: books ? 'Library' : 'My shelf',
                ),
              ],
            ),
    ),
  );
}

String? sourceName(Uri url) {
  if (url.scheme != 'https' || url.userInfo.isNotEmpty || url.port != 443) {
    return null;
  }
  if (books) {
    if (url.host.endsWith('.libretexts.org')) return 'Open Textbook Library';
    return switch (url.host) {
      'oceanofpdf.com' || 'www.oceanofpdf.com' => 'OceanofPDF',
      'en.wikisource.org' || 'en.m.wikisource.org' => 'Wikisource',
      'www.fadedpage.com' || 'fadedpage.com' => 'Faded Page',
      'classics.mit.edu' => 'MIT Classics',
      'www.globalgreyebooks.com' => 'Global Grey',
      'gutenberg.net.au' || 'www.gutenberg.net.au' => 'Gutenberg Australia',
      'open.umn.edu' || 'saylordotorg.github.io' => 'Open Textbook Library',
      'standardebooks.org' => 'Standard Ebooks',
      'www.gutenberg.org' || 'gutenberg.org' => 'Project Gutenberg',
      'openlibrary.org' => 'Open Library',
      'archive.org' => 'Internet Archive',
      _ => null,
    };
  }
  return switch (url.host) {
    'batcave.biz' || 'www.batcave.biz' => 'BatCave',
    'readcomicsonline.ru' ||
    'www.readcomicsonline.ru' ||
    'cdn.readcomicsonline.ru' => 'Read Comics Online',
    _ => null,
  };
}

// Keep third-party pages separate from the shelf's JavaScript channel and file picker.
class SourceReader extends StatefulWidget {
  const SourceReader(this.url, {super.key});
  final Uri url;
  @override
  State<SourceReader> createState() => _SourceReaderState();
}

class _SourceReaderState extends State<SourceReader> {
  final browser = WebViewController();
  int progress = 0;
  String? error;
  @override
  void initState() {
    super.initState();
    open();
  }

  Future<void> open() async {
    await browser.setJavaScriptMode(JavaScriptMode.unrestricted);
    await browser.enableZoom(true);
    final cookies = WebViewCookieManager().platform;
    final platform = browser.platform;
    if (!books &&
        cookies is AndroidWebViewCookieManager &&
        platform is AndroidWebViewController) {
      await cookies.setAcceptThirdPartyCookies(platform, true);
    }
    await browser.setNavigationDelegate(
      NavigationDelegate(
        onNavigationRequest: (n) {
          if (!n.isMainFrame) return NavigationDecision.navigate;
          final target = Uri.tryParse(n.url);
          return target != null && sourceName(target) == sourceName(widget.url)
              ? NavigationDecision.navigate
              : NavigationDecision.prevent;
        },
        onPageStarted: (_) {
          if (mounted) setState(() => error = null);
        },
        onPageFinished: (url) async {
          final title = await browser.getTitle();
          if (title?.toLowerCase().contains('403 forbidden') == true &&
              await browser.currentUrl() == url &&
              mounted) {
            setState(
              () => error = '${sourceName(widget.url)} denied access (403).',
            );
          }
        },
        onProgress: (value) {
          if (mounted) setState(() => progress = value);
        },
        onWebResourceError: (e) {
          if (mounted && e.isForMainFrame == true) {
            setState(() => error = 'Could not load this page.');
          }
        },
      ),
    );
    if (mounted) await browser.loadRequest(widget.url);
  }

  Future<void> external() async {
    final current = Uri.tryParse(await browser.currentUrl() ?? '');
    final url = current != null && sourceName(current) == sourceName(widget.url)
        ? current
        : widget.url;
    await const MethodChannel(
      'flock/files',
    ).invokeMethod<void>('external', url.toString());
  }

  Future<void> back() async {
    if (await browser.canGoBack()) {
      await browser.goBack();
    } else if (mounted) {
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) back();
    },
    child: Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Return to shelf',
          onPressed: () => Navigator.pop(context),
          icon: const Icon(Icons.close),
        ),
        title: Text(
          sourceName(widget.url)!,
          style: const TextStyle(color: gold, fontSize: 17),
        ),
        actions: [
          if (books)
            IconButton(
              tooltip: 'Open in browser',
              onPressed: external,
              icon: const Icon(Icons.open_in_new),
            ),
          IconButton(
            tooltip: 'Reload',
            onPressed: browser.reload,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            if (progress < 100 && error == null)
              LinearProgressIndicator(value: progress / 100),
            Expanded(
              child: Stack(
                children: [
                  WebViewWidget(controller: browser),
                  if (error != null)
                    Positioned.fill(
                      child: ColoredBox(
                        color: ink,
                        child: Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(error!),
                              TextButton(
                                onPressed: browser.reload,
                                child: const Text('Retry'),
                              ),
                              TextButton(
                                onPressed: external,
                                child: const Text('Open in browser'),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
