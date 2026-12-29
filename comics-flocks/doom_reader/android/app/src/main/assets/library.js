// Executed only in an isolated, short-lived catalog WebView. Return data, never markup.
(mode => {
  const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
  const first = s => document.querySelector(s);
  const site = location.hostname.replace(/^www\./,'');
  const path = location.pathname;
  const clean = s => (s||'').replace(/\s+/g,' ').trim();
  const label = a => clean(a.textContent || a.title || a.querySelector('img')?.alt);
  const items = [];
  const seen = new Set();
  function add(a,title=label(a),kind='read',author='',cover='') {
    if(!a || !title || !a.href.startsWith('https:') || seen.has(a.href) || items.length>=100) return;
    seen.add(a.href);
    items.push({title:clean(title).slice(0,240),author:clean(author).slice(0,150),url:a.href,kind,cover:cover.startsWith('https:')?cover:''});
  }
  function body(root) {
    if(!root) return {};
    const text=root.innerText.trim();
    return text.length>150 ? {text:text.slice(0,4000001)} : {};
  }
  const links=all('a[href]');
  const file = (a,format) => a ? {file:a.href,format} : {};
  if(/just a moment|security verification|attention required/i.test(document.title)) return {wait:true};
  if(mode==='list') {
    switch(site) {
      case 'openlibrary.org': {
        const docs=JSON.parse(document.body.innerText).docs;
        for(const work of docs) for(const edition of work.editions?.docs||[]) {
          if(edition.ebook_access!=='public' || !/^\/books\/OL\d+M$/.test(edition.key)) continue;
          for(const identifier of edition.ia||[]) if(/^[a-z0-9][a-z0-9_.-]{0,149}$/i.test(identifier))
            items.push({identifier,key:edition.key.slice(7),title:edition.title||work.title,author:work.author_name?.join(', ')});
        }
        break;
      }
      case 'oceanofpdf.com':
        for(const a of all('article h2 a, .entry-title a, h2 a[href*="download"], article a[rel=bookmark]')) {
          const root=a.closest('article')||a.parentElement.parentElement;
          const [title,author]=label(a).replace(/^(?:\[.*?\]\s*)+/,'').replace(/ Download$/i,'').split(/ by /i);
          add(a,title,'read',author||root.querySelector('a[href*="/authors/"]:not([href*="-download"])')?.innerText,root.querySelector('img')?.src);
        }
        break;
      case 'standardebooks.org':
        for(const row of all('li[about^="/ebooks/"]')) {
          const a=row.querySelector('p a[property="schema:url"]');
          if(a) add(a,label(a),'read',row.querySelector('.author')?.innerText,row.querySelector('img')?.src);
        }
        break;
      case 'gutenberg.org':
        for(const a of all('li.booklink a.link')) add(a,a.querySelector('.title')?.textContent,'read',a.querySelector('.subtitle')?.textContent,a.querySelector('img')?.src);
        break;
      case 'en.wikisource.org': case 'en.m.wikisource.org':
        for(const a of all('.mw-search-result-heading a')) if(!a.pathname.includes(':')) add(a);
        if(!items.length && path.startsWith('/wiki/') && !path.includes(':')) add(location,first('h1')?.innerText||document.title);
        break;
      case 'fadedpage.com':
        for(const a of all('a[href*="showbook.php?pid="]')) if(label(a)) add(a);
        break;
      case 'classics.mit.edu':
        for(const a of links) {
          if(/\/Browse\/browse-[A-Z]/.test(a.pathname)) add(a,label(a),'list');
          else if(path.includes('browse-') && a.getAttribute('onmouseover')?.includes("status='Read ") &&
              !/From the Perseus Project/i.test(a.nextElementSibling?.textContent||'')) add(a);
        }
        break;
      case 'globalgreyebooks.com':
        for(const a of all('.book-title a[href$="-ebook.html"]')) add(a);
        break;
      case 'gutenberg.net.au':
        for(const a of links) {
          if(path==='/plusfifty.html' && /plusfifty-[an]-/.test(a.pathname)) add(a,'Authors '+label(a),'list');
          if(/^\/ebooks\d*\/.*\.(html?|txt)$/i.test(a.pathname)) add(a,clean(a.closest('li')?.innerText || a.parentElement.innerText).split(/--|==|Text|HTML/)[0] || label(a));
        }
        break;
      case 'open.umn.edu':
        for(const a of all('a[href*="/opentextbooks/textbooks/"]')) if(label(a) && !a.pathname.endsWith("/submit")) add(a,label(a).replace(/^Read more about /i,''));
        add(first('a[rel="next"][href*="textbooks?page="]'),'Next page','list');
        break;
    }
    return {items};
  }
  if(site==='saylordotorg.github.io') {
    const chapter=first('.chapter, .section');
    if(chapter) return body(first('#book-content') || chapter);
    for(const a of all('h3 a[href]')) if(/^Chapter \d+/i.test(label(a)) && a.origin===location.origin) add(a);
    return {items};
  }
  if(site.endsWith('.libretexts.org')) {
    const root=first('.mt-content-container');
    if(!root) return {};
    for(const a of all('a[href]',root)) {
      if(a.hostname===site && a.pathname.startsWith(path+'/') && !a.pathname.slice(path.length+1).includes('/')) add(a);
    }
    return items.length ? {items} : body(root);
  }
  switch(site) {
    case 'oceanofpdf.com': {
      const a=links.find(a=>/\.epub($|[?#])/i.test(a.href))||links.find(a=>/\.pdf($|[?#])/i.test(a.href));
      if(a) return file(a,/\.pdf($|[?#])/i.test(a.href)?'pdf':'epub');
      if(window.bookDownload) return window.bookDownload;
      const author=document.body.innerText.match(/Author Name:\s*([^\n]+)/i)?.[1];
      const forms=all('form[method="post"]').filter(f=>f.action===location.origin+'/Fetching_Resource.php' && /\.(epub|pdf)$/i.test(f.elements.filename?.value));
      const pdf=forms.find(f=>/\.pdf$/i.test(f.elements.filename.value));
      const form=window.bookPdfOnly ? pdf : forms.find(f=>/\.epub$/i.test(f.elements.filename.value))||pdf;
      if(!form) return {author};
      window.bookDownload={pending:true};
      fetch(form.action,{method:'POST',body:new URLSearchParams(new FormData(form)),redirect:'error'})
        .then(async res=>{
          if(!res.ok || !res.headers.get('content-type')?.includes('text/html')) throw Error();
          const html=await res.text();
          const refresh=html.match(/<meta\s+http-equiv=["']refresh["']\s+content=["'](\d+);\s*url=(https:\/\/[^"']+)["']/i);
          if(!refresh) throw Error();
          const link=new URL(refresh[2].replaceAll('&amp;','&'));
          if(!/^fs\d+\.oceanofpdf\.com$/.test(link.hostname) || !/\.(epub|pdf)$/i.test(link.pathname)) throw Error();
          setTimeout(()=>{window.bookDownload={file:link.href,author,hasPdf:!!pdf && form!==pdf}},Number(refresh[1])*1000);
        }).catch(()=>{
          if(pdf && form!==pdf) {
            window.bookPdfOnly=true;
            window.bookDownload=null;
          } else window.bookDownload={author};
        });
      return window.bookDownload;
    }
    case 'globalgreyebooks.com': case 'fadedpage.com':
      return file(links.find(a=>/\.epub$/i.test(a.href)),'epub');
    case 'open.umn.edu': {
      const epub=links.find(a=>label(a)==='EPUB');
      const pdf=links.find(a=>label(a)==='PDF');
      const online=links.find(a=>label(a)==='Online');
      const formats=[epub,pdf,online].filter(a=>a && a.origin===location.origin && a.pathname.startsWith('/opentextbooks/formats/'));
      return formats.length ? {file:formats[0].href,alternates:formats.slice(1).map(a=>a.href)} : {};
    }
    case 'standardebooks.org': return body(first('main')||document.body);
    case 'classics.mit.edu':
      if(/only provided via/i.test(document.body.innerText)) return {};
      for(const a of links) if(/\.\d+\.html$/.test(a.pathname) && a.pathname!==path) add(a);
      if(items.length && !/\.\d+\.html$/.test(path)) return {items};
      for(const e of all('table,blockquote')) {
        if(e.querySelector('a[href*="/Buy/"],a[href$=".pl.txt"]') && e.innerText.length<1500) e.remove();
      }
      return body(document.body);
    case 'gutenberg.net.au': return body(document.body);
    case 'en.wikisource.org': case 'en.m.wikisource.org': {
      const root=first('.mw-parser-output');
      if(!root) return {};
      const versions=first('[href*="Category:Versions_pages"],[href*="Category:Mainspace_disambiguation_pages"],a[href*="Wikisource:STYLE#Disambiguation"]');
      for(const e of all('.noprint, .ws-noexport, .mw-editsection, .pagenum',root)) e.remove();
      for(const a of all('a[href]',root)) if(a.pathname.startsWith(path+'/') && !a.classList.contains('new')) add(a);
      if(versions || /may refer to:/i.test(root.innerText.slice(0,1200))) {
        for(const row of all('li',root)) {
          const a=row.querySelector('a[href]:not(.new)');
          if(a && a.pathname!==path && a.pathname.startsWith('/wiki/') && !/^\/wiki\/(Author|Category|File|Help|Page|Special|Index|Wikisource|Portal):/.test(a.pathname))
            add(a,clean(row.innerText).slice(0,140));
        }
        return {items};
      }
      if(items.length>1) return {items};
      for(const e of all('table.header, table.navbox',root)) e.remove();
      return body(root);
    }
  }
  return {};
})
