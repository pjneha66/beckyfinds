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
    #sources button {width:100%;text-align:left;background:none;color:inherit;border:0;display:block;padding:1rem .25rem;border-bottom:1px solid var(--line);font:bold 1.15rem Georgia,serif;text-decoration:none}
    #sources button:after {content:'›';float:right;color:#8c6025;font-size:1.45rem}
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
  note.textContent = 'Enter a title, then choose a source. Available editions open in the Book Flock reader.';
  sources.append(query, note);
  const catalogs = [
    ['OceanofPDF', 'oceanofpdf.com/', 'oceanofpdf.com/?s='],
    ['Wikisource', 'en.wikisource.org/wiki/Main_Page', 'en.wikisource.org/wiki/Special:Search?search='],
    ['Faded Page', 'www.fadedpage.com/', 'www.fadedpage.com/csearch.php?title='],
    ['Standard Ebooks', 'standardebooks.org/ebooks', 'standardebooks.org/ebooks?query='],
    ['Project Gutenberg', 'www.gutenberg.org/', 'www.gutenberg.org/ebooks/search/?query='],
    ['Open Library', 'openlibrary.org/', 'openlibrary.org/search?q='],
    ['Internet Archive', 'archive.org/details/texts', 'archive.org/search?query=mediatype%3Atexts%20AND%20'],
    ['MIT Classics', 'classics.mit.edu/Browse/authors.html'],
    ['Global Grey', 'www.globalgreyebooks.com/recently-added.html'],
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
  let serial = 0;
  const requests = new Map();
  window.bookResult = (number, value) => {
    requests.get(number)?.(JSON.parse(value));
    requests.delete(number);
  };
  function extract(url, mode) {
    const number = ++serial;
    return new Promise(resolve => {
      const timer = setTimeout(() => window.bookResult(number, '{}'), 183000);
      requests.set(number, result => { clearTimeout(timer); resolve(result); });
      window.BookLibrary.postMessage(JSON.stringify({id:number,url,mode}));
    });
  }
  const network = window.fetch.bind(window);
  const response = data => Response.json(data,{status:data.error ? 404 : 200});
  const unavailable = 'This source did not provide a readable edition. Try another source.';
  let folder = null;
  let current = [];
  function show(items, name) {
    current = items.map(item => {
      const url = new URL(item.url);
      const base = {title:item.title, author:item.author||name, cover:item.cover, source:name, access:'read'};
      if (name==='Project Gutenberg') {
        const book = url.pathname.split('/').pop();
        return {...base,book,id:'pg:'+book};
      }
      const book = 'direct:'+item.url;
      return {...base,book,id:book,url:item.url,kind:item.kind};
    });
    return response({items:current});
  }
  // Open Library exposes the identifier of each edition's Internet Archive scan.
  // Keep that identifier all the way to the OCR file, including on resume.
  async function archiveList(query,name) {
    const open=name==='Open Library';
    const phrase='"'+query.replace(/["\\]/g,' ')+'"';
    const editions=new Map();
    let filter='(title:'+phrase+' OR creator:'+phrase+')';
    if(open) {
      const params=new URLSearchParams({
        q:phrase+' AND ebook_access:public',
        fields:'key,title,author_name,editions,editions.key,editions.title,editions.ia,editions.ebook_access',limit:40
      });
      const catalog=await extract('https://openlibrary.org/search.json?'+params,'list');
      if(!catalog.items) throw Error();
      for(const item of catalog.items) editions.set(item.identifier,item);
      if(!editions.size) return show([],name);
      filter='identifier:('+[...editions.keys()].map(id=>'"'+id+'"').join(' OR ')+')';
    }
    const params=new URLSearchParams({
      q:'mediatype:texts AND format:"DjVuTXT" AND NOT access-restricted-item:true AND '+filter,
      rows:40,output:'json'
    });
    if(!open) params.append('sort[]','downloads desc');
    for(const field of ['identifier','title','creator','imagecount','year','language']) params.append('fl[]',field);
    const result=await network('https://archive.org/advancedsearch.php?'+params);
    const docs=(await result.json()).response.docs;
    const rank=doc=>{
      const title=editions.get(doc.identifier)?.title||doc.title;
      return (String(title).trim().toLowerCase()===query.trim().toLowerCase()?0:2)+(Number(doc.imagecount)>=50?0:1);
    };
    docs.sort((a,b)=>rank(a)-rank(b));
    return show(docs.flatMap(doc=>{
      const key=doc.identifier;
      if(!/^[a-z0-9][a-z0-9_.-]{0,149}$/i.test(key)) return [];
      const edition=editions.get(key);
      if(open && !edition) return [];
      const cover='https://archive.org/services/img/'+key;
      const author=[edition?.author||[doc.creator].flat().join(', '),doc.year,doc.language,
        doc.imagecount && doc.imagecount+' scans'].filter(Boolean).join(' · ');
      return [{title:edition?.title||doc.title,author,
        url:open?'https://openlibrary.org/books/'+edition.key+'?scan='+key:'https://archive.org/details/'+key,cover}];
    }),name);
  }
  async function scanRequest(url) {
    // Retry transient failures only at the same edition URL.
    const response=await network(url).catch(()=>null);
    if(!response || response.status>=500) return network(url);
    return response;
  }
  async function readScan(key) {
    if(!/^[a-z0-9][a-z0-9_.-]{0,149}$/i.test(key)) throw Error();
    const meta=await (await scanRequest('https://archive.org/metadata/'+key)).json();
    if(meta.metadata.identifier!==key || String(meta.metadata['access-restricted-item'])==='true') throw Error();
    const file=meta.files.find(f=>f.format==='DjVuTXT' && !f.private && /_djvu\.txt$/i.test(f.name));
    if(!file || Number(file.size)>8000000) throw Error();
    const result=await scanRequest('https://archive.org/download/'+key+'/'+encodeURIComponent(file.name));
    if(!result.ok || result.headers.get('Content-Type')?.includes('html')) throw Error();
    return {text:(await result.text()).trim()};
  }
  function browse(items,name) {
    dialog.close();
    folder = {items,name};
    location.hash='';
    if (id('query').value.trim().length<2) id('query').value=name;
    form.requestSubmit();
    id('search-results').scrollIntoView();
  }
  // Feed external catalogs through the existing search, pagination and progress code.
  window.fetch = async (input, options) => {
    if (typeof input!=='string') return network(input,options);
    const url = new URL(input,location.href);
    const book = url.searchParams.get('book')||'';
    if (url.pathname==='/api/search') {
      current=[];
      if (folder) {
        const {items,name}=folder;
        folder=null;
        return show(items,name);
      }
      if (choice.value) {
        const name=choice.selectedOptions[0].text;
        if (name==='Open Library'||name==='Internet Archive') {
          try { return await archiveList(url.searchParams.get('q'),name); }
          catch { return response({items:[],unavailable:[name]}); }
        }
        const data=await extract('https://'+choice.value+encodeURIComponent(url.searchParams.get('q')), 'list');
        if (!data.items) return response({items:[],unavailable:[name]});
        return show(data.items,name);
      }
    }
    if (url.pathname.startsWith('/api/read/') && book.startsWith('direct:')) {
      const link=book.slice(7);
      const name=current.find(item=>item.book===book)?.source || id('book-meta').textContent;
      const url=new URL(link);
      let data;
      if (url.hostname==='archive.org'||url.hostname==='openlibrary.org') {
        const key=url.hostname==='archive.org'?url.pathname.split('/').pop():url.searchParams.get('scan');
        data=await readScan(key).catch(()=>({}));
      } else {
        data=await extract(link+(url.hostname==='standardebooks.org'?'/text/single-page':''),'read');
        if(data.chapterUrl) data=await extract(data.chapterUrl,'read');
      }
      if (data.text?.length>150 && data.text.length<=4000000) return response({text:data.text});
      if (dialog.open && data.items?.length) browse(data.items,name);
      if (dialog.open && data.pdf) dialog.close();
      return response({error:unavailable});
    }
    return network(input,options);
  };
  function switchSource() {
    id('readable-only').closest('label').hidden=!!choice.value;
    id('readable-only').checked=false;
    id('source-filter').value='all';
    id('search-results').hidden=true;
  }
  choice.onchange=switchSource;
  form.addEventListener('submit', () => {
    if (choice.value || folder) id('source-filter').value='all';
    setTimeout(() => {if(choice.value || current.length) id('search-catalog').hidden=true},0);
  },true);
  const results=id('results');
  new MutationObserver(() => {
    for (const [index,button] of Array.from(results.children).entries()) {
      const item=current[index];
      if (item?.kind==='list') {
        button.querySelector('.book-access').textContent='View works';
        button.addEventListener("click",async event=>{
          event.stopImmediatePropagation();
          await list(item.source,item.url);
        },true);
      }
    }
  }).observe(results,{childList:true});
  async function list(name,url) {
    location.hash='';
    id('search-results').hidden=false;
    id('search-status').textContent='Loading '+name+'…';
    results.replaceChildren();
    id('search-results').scrollIntoView();
    const data=await extract(url,'list');
    if(!data.items?.length) {
      id('search-status').textContent='No readable works available here from '+name+'.';
      return;
    }
    browse(data.items||[],name);
  }
  for(const [name,home,search] of catalogs) {
    if(name==='MIT Classics') {
      const heading=document.createElement('h3');
      heading.textContent='Browse collections';
      sources.append(heading);
    }
    const a=document.createElement('button');
    a.textContent=name;
    a.onclick=()=>{
      if(!search) {choice.value='';switchSource();list(name,'https://'+home);return}
      choice.value=search;
      switchSource();
      id('query').value=query.value;
      location.hash='';
      if(query.value.trim().length>=2) form.requestSubmit();
      else setTimeout(()=>id('query').focus(),100);
    };
    sources.append(a);
  }
  id('query').addEventListener('input',e=>query.value=e.target.value);
  function sync() {
    const tab = location.hash.slice(1);
    document.body.dataset.tab = tab;
    window.FlockUI.postMessage(dialog.open ? 'reader' : tab);
  }
  new MutationObserver(sync).observe(dialog, {attributes:true,attributeFilter:['open']});
  window.addEventListener('hashchange', () => {sync();window.scrollTo(0,0)});
  sync();
})();
