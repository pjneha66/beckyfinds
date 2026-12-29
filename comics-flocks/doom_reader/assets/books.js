(() => {
  const id = name => document.getElementById(name);
  const dialog = id('book-dialog');
  if (!dialog || id('baker-street')) return;
  const style = document.createElement('style');
  style.id = 'baker-street';
  style.textContent = `
    :root {--page:#f5efdf;--accent:#174b3b;--line:#c2af88}
    .header, #directory, main.shell > section#sources:not(:target) {display:none}
    main.shell {--text:#122e27;padding-bottom:2rem}
    main.shell > [hidden], body[data-tab=sources] main.shell > :not(#sources),
    body[data-tab=shelf] main.shell > :not(#continue,#library,#new) {display:none!important}
    .hero {grid-template-columns:61% 39%;background:repeating-linear-gradient(90deg,#ffffff05 0 1px,transparent 1px 6px),linear-gradient(120deg,#103b30,#091e19);color:#fff3d6;border:1px solid #745834;outline:1px solid #be9b5e;outline-offset:-7px;border-radius:12px}
    .hero-copy {padding:1.5rem 0 1.5rem 1.3rem}
    .hero h1 {color:inherit;font:normal 9vw/.98 Georgia,serif;margin:.3em 0 .45em}
    .hero .kicker {color:#ecc987;letter-spacing:.12em;font-size:.64rem}
    .kicker:before {content:none}
    #case {background:#ddbc7c;color:#102c23;padding:.65rem 1rem;border-radius:5px;font-weight:bold}
    #feature {background:none;transform:none;margin:1.4rem 1.2rem 1.4rem 0;align-items:center;justify-content:center}
    #feature img {width:88%;max-height:180px;object-fit:contain;transform:rotate(6deg);box-shadow:0 8px 15px #0008}
    main .primary {background:#123b31}
    .discover {margin-top:1.4rem}
    .discover > label[hidden] {display:none}
    .discover .source-choice {width:100%;font-weight:bold;color:#123b31}
    #book-source {flex:1;min-width:0;padding:.65rem;background:#fffcf3;color:#123b31;border:1px solid var(--line);border-radius:8px;font:inherit}
    #sources input {width:100%;padding:.85rem;background:#fffcf3;border:1px solid var(--line);border-radius:8px;font:inherit}
    #sources a {display:block;padding:1rem .25rem;border-bottom:1px solid var(--line);font:bold 1.15rem Georgia,serif;text-decoration:none}
    #sources a:after {content:'›';float:right;color:#8c6025;font-size:1.45rem}
    #sources p {font-size:.9rem;color:#65553e;margin:.65rem 0}
    #book-dialog:not(.night) .reader-heading {background:#10372e;color:#fff3dc}
    #book-dialog:not(.night) .reader-heading button {color:#10372e;background:#f5efdf}
    #book-dialog.reading.night {background:#0d231e;--reader-button:#173c33;--reader-line:#476358;--reader-muted:#d2c29d}
    #book-dialog .reader-heading :is(h2,p) {color:inherit}
  `;
  document.head.append(style);
  document.querySelector('.hero-copy').innerHTML = '<p class="kicker">221B · Baker Street</p><h1>Sherlock<br>Holmes</h1><button id="case">Read the cases</button>';
  id('feature').innerHTML = '<img alt="" src="./covers/pg-1661.webp">';
  id('case').onclick = id('feature').onclick = () => document.querySelector('#classics [aria-label="The Adventures of Sherlock Holmes"]').click();

  const sources = id('sources');
  const query = document.createElement('input');
  query.type = 'search';
  query.placeholder = 'Search other libraries…';
  query.setAttribute('aria-label', 'Title or keywords');
  const note = document.createElement('p');
  note.textContent = 'Enter a title, then choose a source. Each opens its own site inside Book Flock.';
  sources.append(query, note);
  const catalogs = [
    ['OceanofPDF', 'oceanofpdf.com/', 'oceanofpdf.com/?s='],
    ['Wikisource', 'en.wikisource.org/wiki/Main_Page', 'en.wikisource.org/wiki/Special:Search?search='],
    ['Faded Page', 'www.fadedpage.com/', 'www.fadedpage.com/csearch.php?title='],
    ['Standard Ebooks', 'standardebooks.org/ebooks', 'standardebooks.org/ebooks?query='],
    ['Project Gutenberg', 'www.gutenberg.org/', 'www.gutenberg.org/ebooks/search/?query='],
    ['Open Library', 'openlibrary.org/', 'openlibrary.org/search?q='],
    ['Internet Archive', 'archive.org/details/texts', 'archive.org/search?query=mediatype%3Atexts%20AND%20'],
    ['MIT Classics', 'classics.mit.edu/Browse/index.html'],
    ['Global Grey', 'www.globalgreyebooks.com/index.html'],
    ['Gutenberg Australia', 'www.gutenberg.net.au/plusfifty.html'],
    ['Open Textbook Library', 'open.umn.edu/opentextbooks/textbooks']
  ];
  const form = id('search-form');
  const selector = document.createElement('label');
  selector.className = 'source-choice';
  selector.textContent = 'Source';
  const choice = document.createElement('select');
  choice.id = 'book-source';
  choice.add(new Option('Book Flock', ''));
  for (const [name, , search] of catalogs) {
    if (search) choice.add(new Option(name, search));
  }
  selector.append(choice);
  form.before(selector);
  function switchSource() {
    id('readable-only').closest('label').hidden = !!choice.value;
    id('search-results').hidden = !!choice.value || !id('search-status').textContent;
  }
  choice.onchange = switchSource;
  form.addEventListener('submit', event => {
    if (!choice.value) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const title = id('query').value.trim();
    if (title.length >= 2) location.assign('https://' + choice.value + encodeURIComponent(title));
  }, true);
  const links = catalogs.map(([name, home, search]) => {
    if (name === 'MIT Classics') {
      const heading = document.createElement('h3');
      heading.textContent = 'Browse collections';
      sources.append(heading);
    }
    const a = document.createElement('a');
    a.textContent = name;
    sources.append(a);
    return () => a.href = 'https://' + (search && query.value.trim() ? search + encodeURIComponent(query.value.trim()) : home);
  });
  query.oninput = () => links.forEach(update => update());
  query.oninput();
  id('query').addEventListener('input', e => {
    query.value = e.target.value;
    query.oninput();
  });
  function sync() {
    const tab = location.hash.slice(1);
    document.body.dataset.tab = tab;
    window.FlockUI.postMessage(dialog.open ? 'reader' : tab);
  }
  new MutationObserver(sync).observe(dialog, {attributes:true,attributeFilter:['open']});
  window.addEventListener('hashchange', () => {sync();window.scrollTo(0,0)});
  sync();
})();
