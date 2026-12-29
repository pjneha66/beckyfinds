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
        break;
      case 'fadedpage.com':
        for(const a of all('a[href*="showbook.php?pid="]')) if(label(a)) add(a);
        break;
      case 'classics.mit.edu':
        for(const a of links) {
          if(/\/Browse\/browse-[A-Z]/.test(a.pathname)) add(a,label(a),'list');
          else if(path.includes('browse-') && /^\/[A-Z][^/]+\/[^/]+\.html$/.test(a.pathname) && !a.pathname.startsWith('/Browse/')) add(a);
        }
        break;
      case 'globalgreyebooks.com':
        for(const a of all('.book-title a[href*="book-page"]')) add(a);
        break;
      case 'gutenberg.net.au':
        for(const a of links) {
          if(path==='/plusfifty.html' && /plusfifty-[an]-/.test(a.pathname)) add(a,'Authors '+label(a),'list');
          if(/^\/ebooks\d*\/.*\.(html?|txt)$/i.test(a.pathname)) add(a,clean(a.closest('li')?.innerText || a.parentElement.innerText).split(/--|==|Text|HTML/)[0] || label(a));
        }
        break;
      case 'open.umn.edu':
        for(const a of all('a[href*="/opentextbooks/textbooks/"]')) if(label(a) && !a.pathname.endsWith("/submit")) add(a,label(a).replace(/^Read more about /i,''));
        break;
    }
    return {items};
  }
  switch(site) {
    case 'oceanofpdf.com': {
      const a=links.find(a=>/\.epub($|[?#])/i.test(a.href))||links.find(a=>/\.pdf($|[?#])/i.test(a.href));
      if(a) return file(a,/\.pdf($|[?#])/i.test(a.href)?'pdf':'epub');
      if(window.bookDownload) return window.bookDownload;
      const author=document.body.innerText.match(/Author Name:\s*([^\n]+)/i)?.[1];
      const forms=all('form[method="post"]').filter(f=>f.action===location.origin+'/Fetching_Resource.php' && /\.(epub|pdf)$/i.test(f.elements.filename?.value));
      const form=forms.find(f=>/\.epub$/i.test(f.elements.filename.value))||forms[0];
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
          setTimeout(()=>{window.bookDownload={file:link.href,author}},Number(refresh[1])*1000);
        }).catch(()=>{window.bookDownload={author}});
      return window.bookDownload;
    }
    case 'globalgreyebooks.com': case 'fadedpage.com':
      return file(links.find(a=>/\.epub$/i.test(a.href)),'epub');
    case 'open.umn.edu': {
      const epub=links.find(a=>label(a)==='EPUB');
      return epub?file(epub,'epub'):file(links.find(a=>label(a)==='PDF'),'pdf');
    }
    case 'standardebooks.org': return body(first('main')||document.body);
    case 'classics.mit.edu':
      for(const a of links) if(/\.\d+\.html$/.test(a.pathname) && a.pathname!==path) add(a);
      if(items.length && !/\.\d+\.html$/.test(path)) return {items};
      return body(document.body);
    case 'gutenberg.net.au': return body(document.body);
    case 'en.wikisource.org': case 'en.m.wikisource.org': {
      const root=first('.mw-parser-output');
      if(!root) return {};
      for(const a of all('a[href]',root)) if(a.pathname.startsWith(path+'/') && !a.classList.contains('new')) add(a);
      if(first('a[href*="Category:Versions_pages"]')) {
        for(const a of all('li a[href]',root)) if(!a.pathname.includes(':')) add(a);
        return {items};
      }
      if(items.length>1) return {items};
      for(const e of all('table, .noprint, .ws-noexport, .mw-editsection, .pagenum',root)) e.remove();
      return body(root);
    }
  }
  return {};
})
