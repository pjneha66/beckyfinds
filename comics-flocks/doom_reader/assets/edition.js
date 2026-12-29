(()=>{
const by=id=>document.getElementById(id), reader=by('reader'), pages=by('reader-pages');
if(!reader||by('latveria'))return;
const manga=location.hostname.startsWith('manga-flocks.');
const style=document.createElement('style');
style.id='latveria';
style.textContent=`
:root{color-scheme:dark;--panel:#10231e;--text:#edf5f2;--subtle:#acc2ba;--accent:#6ae5ad;--border:#36554a;--bg:#07110f}
body{background:radial-gradient(ellipse at top left,#14382c,transparent 480px),#07110f;color:var(--text)}
#search-form,#find-issue{background:#10241e;border:1px solid #38564b;color:#edf5f2}
#query,#find-issue{color:#edf5f2}
#query::placeholder,#find-issue::placeholder{color:#b6c9c2}
#find-issue{width:100%;padding:14px;font-size:16px}
#matches{display:block;margin-top:8px;color:#acc2ba;font-size:13px}
.masthead,.credits{display:none}
body:has(#saved:target) main>section:not(#saved):not(#resume){display:none}
main.shell{padding-bottom:36px}
.hero,#secret-wars>h1{background:linear-gradient(120deg,#174938,#0b241d 65%,#213732);border:1px solid #507061;border-radius:20px;box-shadow:0 14px 32px #0004}
#secret-wars>h1{padding:24px 18px;font:900 32px system-ui;letter-spacing:-1px;margin:10px 0 22px;color:#f1f6f4}
.hero h1 span,.kicker::before,.kicker,#wars-gallery h2{color:#e3c583}
#wars-gallery h2{font-size:1.2rem;letter-spacing:-.02em}
.grid,#wars-gallery .grid{gap:22px 14px}
.card,.card-title,.hero h1,.reader-heading{color:#edf5f2}
.card-title{font-size:.87rem;line-height:1.35;font-weight:600}
.cover,.cover img{border-radius:8px}
.cover{box-shadow:0 7px 14px #0008,0 0 0 1px #ffffff1a}
.card:active{transform:scale(.97)}
button:not(.card),select,input,dialog{background:#10241e;color:#ecf7f2;border:1px solid #38564b;box-shadow:none;border-radius:13px}
button.primary,button[aria-pressed=true],#next-page{background:#79deb1;color:#061e15;font-weight:750}
:root{--bg:#090b0b;--panel:#101414;--border:#343b38;--text:#f4f2ed;--subtle:#a7aeab;--accent:#dfc18e}
body{background:#090b0b}
main.shell{width:calc(100% - 36px);margin:auto}
#secret-wars{margin-top:0}
#secret-wars>.kicker{display:none}
#secret-wars>h1,.hero{margin:0 -18px 20px;width:100vw;border:0;border-radius:0;box-shadow:none;background:linear-gradient(90deg,#0c1d18,#183428);position:relative;isolation:isolate;overflow:hidden}
#secret-wars>h1{font:normal clamp(54px,15vw,92px)/.85 Bangers,Impact,sans-serif;letter-spacing:.01em;text-transform:uppercase;white-space:pre-line;padding:34px 21px 28px;color:#f2efe5;text-shadow:0 2px 10px #0008}
#secret-wars>h1 img{position:absolute;z-index:-2;right:0;top:0;width:78%;height:100%;object-fit:cover;object-position:50% 53%}
#secret-wars>h1:before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#091612 2%,#091612 22%,#091612cc 36%,transparent 77%),linear-gradient(0deg,#090b0b,transparent 38%)}
#secret-wars>h1 small,.hero .kicker{display:block;color:#dfc28d;font:600 10px/1.4 system-ui;letter-spacing:2.3px;margin:0 0 16px}
#secret-wars>h1 em{display:block;color:#d4d8d4;font:500 13px system-ui;text-transform:none;letter-spacing:.2px;margin-top:15px}
.hero h1{font:normal clamp(38px,12vw,68px)/.92 Bangers,sans-serif;letter-spacing:1px;text-transform:uppercase}
.hero h1 span{color:#d9be8c}
.hero-copy{padding:24px 20px}
#find-issue,#search-form{border:1px solid #303532;background:#151818;border-radius:8px;font-size:14px}
#find-issue{padding:13px 14px 13px 42px;background:#151818 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='19' height='19' fill='none' stroke='%23cdb687' stroke-width='1.6'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3Cpath d='M12 12L18 18'/%3E%3C/svg%3E") no-repeat 14px center}
#query::placeholder,#find-issue::placeholder{color:#9ea4a1}
#wars-gallery h2,.section h2{font:600 21px/1.25 serif;letter-spacing:-.4px;color:#f4f1e9;margin:24px 0 16px}
#wars-gallery h2{display:flex;align-items:center;gap:12px}
#wars-gallery h2:after{content:'';height:1px;flex:1;background:linear-gradient(90deg,#9f8352,transparent)}
#wars-gallery h2[hidden]{display:none}
#wars-gallery .grid,.grid{padding:0;gap:22px 16px}
.cover,.cover img{border-radius:3px}
.cover{box-shadow:0 8px 15px #0009}
#wars-gallery .card-source{display:none}
#wars-gallery .card-title{font:500 13px/1.4 system-ui;color:#dddeda;margin-top:6px}
#wars-gallery .card-title b{color:#cdb888;font:500 10px monospace;letter-spacing:1px;display:block;margin-bottom:3px}
button:not(.card),select,input,dialog{border-radius:6px;background:#171b1a;border-color:#343b38}
button.primary,button[aria-pressed=true],#next-page{background:#d7be90;color:#16110b}
#reader{--brass:#ebc994;--line:#ffffff1c;--dim:#acaeac;background:#050606;color:#f9f6f1;font:14px system-ui;overflow:hidden;isolation:isolate}
#reader :is(button,select){border:0;box-shadow:none;background:transparent;color:inherit;min-height:46px;border-radius:14px;font:500 14px system-ui;padding:0}
#reader button{display:inline-grid;place-items:center;min-width:46px}
#reader button:active{background:#ffffff15}
#reader button:disabled{opacity:.32}
#reader svg{width:22px;height:22px;display:block;flex:none}
#reader .reader-bar{border:0;padding:7px 12px;gap:4px;background:#090b0b;color:#edece7}
#reader header.reader-bar{border-bottom:1px solid var(--line)}
#reader .reader-heading{text-align:left;flex:1;padding-left:5px}
#reader .reader-heading:before{content:'COMIC FLOCK';display:block;color:var(--brass);font:700 10px/1.5 system-ui;letter-spacing:2.1px}
#reader-title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal;text-wrap:balance;font:600 15px/1.3 system-ui;letter-spacing:-.2px;margin:0;text-transform:none;color:inherit}
#reader-credit,#reader .reader-label-text{display:none}
#reader #tune{color:var(--brass)}
#reader-status{color:#ddd5c9;background:#101213;max-height:65%;overflow:auto}
#reader :is(#reader-status,.reader-sheet) button{padding:0 14px;background:#292b2b;color:var(--brass);margin:4px}
#reader-pages{background:#050606;container-type:size}
#reader-pages.paged .reader-sheet{height:100%;min-height:0}
#reader #reader-pages.paged .reader-sheet img{max-height:100cqh;max-width:100%;width:100%;height:100%;min-height:0;object-fit:contain}
#reader-pages .reader-sheet p{color:var(--dim);font:500 14px system-ui}
#reader-pages.scroll .reader-sheet{margin-bottom:3px}
#reader-pages,#magnifier img{filter:brightness(var(--light,1)) sepia(var(--warm,0)) contrast(var(--contrast,1))}
#reader #reader-pages:is(.paged,.book){touch-action:none}
#reader #reader-pages.scroll{touch-action:pan-y}
#reader.chrome-hidden .reader-bar,#reader [hidden]{display:none!important}
#reader .reader-footer{display:grid;grid-template-columns:1fr auto auto auto 1fr;grid-template-rows:26px auto;gap:0 4px;padding:0 15px 10px;border-top:1px solid var(--line);padding-bottom:max(10px,env(safe-area-inset-bottom))}
#reader input[type=range]{appearance:none;background:transparent;margin:0;padding:0;border:0;width:100%;height:36px;min-width:0;box-shadow:none;touch-action:none}
#reader input[type=range]::-webkit-slider-runnable-track{background:linear-gradient(to right,var(--brass) var(--fill),#383b3c var(--fill));height:3px;border-radius:4px}
#reader input[type=range]::-webkit-slider-thumb{appearance:none;width:13px;height:13px;border-radius:50%;background:var(--brass);margin-top:-5px;box-shadow:0 0 0 4px #eac48819}
#reader input[type=range]:active::-webkit-slider-thumb{box-shadow:0 0 0 8px #eac4882b}
#reader #scrub{grid-column:1/-1;height:28px}
#reader .picker{display:flex;position:relative;min-height:46px;align-items:center;justify-content:center;gap:3px;white-space:nowrap}
#reader .picker select{position:absolute;inset:0;width:100%;opacity:0}
#reader .picker:focus-within{outline:1px solid var(--brass)}
#reader .reader-page-label{font:600 15px system-ui;font-variant-numeric:tabular-nums;min-width:76px}
#reader .reader-page-label svg{width:14px;color:var(--brass)}
#reader :is(#layout,#enlarge){display:flex;flex-direction:column;gap:3px;color:#d2d2cc;align-items:center;font:500 11px system-ui;justify-content:center;min-width:46px}
#reader #layout{justify-self:start}
#reader #enlarge{justify-self:end}
#reader :is(#prev-page,#next-page){border-radius:50%;border:1px solid var(--line);background:#1d2021}
#reader #next-page:not(:disabled){background:var(--brass);color:#15120e}
#reader #tools{position:absolute;inset:auto 0 0;margin:0 auto;color:inherit;background:#16191a;width:min(100%,520px);max-height:90%;overflow:auto;border:1px solid #ffffff1c;border-bottom:none;border-radius:24px 24px 0 0;padding:12px 22px 22px}
#tools::backdrop{background:#0006}
#reader #tools header,#tools label{display:flex;align-items:center;justify-content:space-between;gap:12px}
#tools header{font:600 21px system-ui;letter-spacing:-.4px}
#tools header button{margin-right:-10px}
#tools label{min-height:46px;font-weight:500}
#tools label span{min-width:76px}
#tools output{min-width:44px;text-align:right;color:var(--brass);font:500 13px system-ui;font-variant-numeric:tabular-nums}
#tools .presets{display:flex;background:#090b0b;border-radius:14px;padding:4px;gap:3px;margin:12px 0}
#reader #tools .presets button{flex:1;min-height:42px;display:flex;justify-content:center;gap:6px;border-radius:10px;color:#ccc}
#reader #tools .presets [aria-pressed=true]{background:#36312a;color:var(--brass)}
#tools .presets svg{width:17px}
#reader #tools select{background:#242829;padding:0 12px}
#tools p{color:var(--dim);border-top:1px solid var(--line);margin:14px 0 0;padding-top:14px;font:13px/1.6 system-ui}
#reader #magnifier{position:absolute;inset:0;overflow:hidden;background:#050606;touch-action:none;z-index:5}
#magnifier .map{position:absolute;left:14px;bottom:14px;overflow:hidden;border:1px solid #eee9;border-radius:5px;box-shadow:0 3px 15px #0009;pointer-events:none}
#magnifier .map img{display:block;width:100%;height:100%}
#magnifier .map b{position:absolute;inset:0 auto auto 0;border:2px solid var(--brass);box-shadow:0 0 0 128px #050606a8}
#magnifier>img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;pointer-events:none}
#magnifier output,#reader #magnifier button{position:absolute;border:1px solid #ffffff29;background:#0c0d0de8;color:var(--brass);border-radius:30px}
#magnifier output{bottom:20px;left:50%;transform:translateX(-50%);padding:7px 16px;font-weight:600}
#reader #magnifier button{top:14px;right:14px}
@media(max-height:500px){
 #reader .reader-heading:before{display:none}
 #reader-title{-webkit-line-clamp:1}
 #reader header.reader-bar{padding-block:0}
 #reader .reader-footer{display:flex;padding:2px 12px;gap:10px}
 #reader #scrub{flex:1}
}
@media(max-width:355px){
 #reader .reader-footer{padding-inline:6px;gap:0}
 #reader .reader-page-label{min-width:60px;font-size:13px}
 #reader #tools{padding-inline:14px}
 #reader #tools .presets button{font-size:12px}
}
`;
if(manga){
 style.textContent+=`
 :root{--accent:#ffcb58;--panel:#11273b;--bg:#071725;--border:#2c475b;--text:#fff5df;--subtle:#bdced9}
 body{background:#071725}
 body:has(#catalog:target) main>section:not(#catalog){display:none}
 .hero{background:repeating-radial-gradient(circle at 40% 90%,transparent 0 24px,#ffffff09 25px 26px),linear-gradient(130deg,#173c55,#071725);border-bottom:2px solid #efb853}
 .hero .crew{width:54px;height:54px;display:block;margin-bottom:4px}
 .hero .kicker{display:none}
 .hero #hero-heading{font-size:clamp(31px,9vw,55px);margin:0 0 12px}
 #one-piece{display:flex;align-items:center;gap:7px;min-height:42px;border:1px solid #ffc96166;border-radius:22px;padding:0 14px;background:#9e2424;color:#ffebbd;font:700 12px system-ui;margin-top:14px}
 body:has(:is(#saved,#catalog):target) #one-piece{display:none}
 #one-piece svg{width:28px;height:28px;margin:0}
 #reader .reader-heading:before{color:#ffca60}
 #reader #next-page:not(:disabled){background:#bc342d;color:#fff4d3}
 #reader .reader-footer{border-top-color:#efb85344}
 .detail-head h2{color:#ffcf6d}
 .chapter-list button:hover{background:#1a425c}
 .hero .kicker:before{content:none}
 .hero h1{font-family:Anton,sans-serif;color:#fff4d5;font-size:10vw;line-height:1.04;text-shadow:2px 3px #071725}
 .hero-copy{padding:20px 12px}
 #picks,main button.primary,main .tabs [aria-pressed=true]{background:#b32d26;color:white}
 #search-form,button:not(.card),select,input,dialog{background:#10283c;border-color:#315067;color:#fff5df}
 .card-title,.chapter-list li button{color:#fff5df}
 #reader{--brass:#ffcd65}
 #reader .reader-heading:before{content:'MANGA FLOCKS'}
 #reader .reader-bar,#reader #tools{background:#0b2032}
 #reader-pages.book .reader-sheet{direction:ltr}
 #reader:has(.book) #prev-page{grid-column:4;grid-row:2}
 #reader:has(.book) #next-page{grid-column:2;grid-row:2}
 #reader:has(.book) :is(#prev-page,#next-page) svg{transform:rotate(180deg)}
 @media(max-height:500px){#reader:has(.book) #prev-page{order:3}#reader:has(.book) .reader-page-label{order:2}#reader:has(.book) #next-page{order:1}#reader:has(.book) #enlarge{order:4}}
 `;
 const flag='<svg class="crew" viewBox="0 0 64 64" aria-hidden="true"><path d="M9 12L55 54M55 12L9 54" stroke="#fff6de" stroke-width="6" stroke-linecap="round"/><g stroke="#08131e" stroke-width="2"><rect x="20" y="34" width="24" height="21" rx="10" fill="#fff6de"/><circle cx="32" cy="28" r="18" fill="#fff6de"/><path d="M13 23Q15 4 32 4T51 23Z" fill="#ffcf55"/><path d="M14 18H50" stroke="#d3342a" stroke-width="5"/><rect x="5" y="21" width="54" height="4" rx="2" fill="#ffcf55"/><path d="M21 45Q32 52 43 45M28 46V54M36 46V54" fill="none"/></g><circle cx="24" cy="32" r="5"/><circle cx="40" cy="32" r="5"/><circle cx="32" cy="39" r="2"/></svg>';
 by('hero-heading')?.insertAdjacentHTML('beforebegin',flag);
 const shortcut=document.createElement('button');
 shortcut.id='one-piece';shortcut.innerHTML=flag+'One Piece ↗';
 shortcut.onclick=()=>{
  by('source').value='weeb';
  by('query').value='One Piece';
  by('search-form').requestSubmit();
  by('catalog').scrollIntoView();
 };
 document.querySelector('.hero')?.after(shortcut);
 const picker=by('reader-page'),quality=by('reader-quality');
 picker.parentElement.replaceChildren(picker);
 quality.parentElement.replaceChildren('Image quality',quality);
}
document.head.append(style);
const gallery=by('wars-gallery');
if(gallery){
 const field=document.createElement('input'),matches=document.createElement('output');
 field.id='find-issue';field.type='search';field.placeholder='Find a title or reading order number';
 field.setAttribute('aria-label',field.placeholder);matches.id='matches';
 gallery.before(field,matches);
 field.oninput=()=>{
  const q=field.value.trim().toLowerCase();
  let shown=0;
  for(const grid of gallery.querySelectorAll('.grid')){
   let count=0;
   for(const card of grid.children){
    card.hidden=!card.querySelector('.card-title').textContent.toLowerCase().includes(q);
    if(!card.hidden)count++;
   }
   grid.previousElementSibling.hidden=grid.hidden=!count;
   shown+=count;
  }
  matches.textContent=q?shown+' matching '+(shown===1?'issue':'issues'):'';
 };
}
if(gallery){
 const title=by('wars-heading'), eyebrow=document.createElement('small'),meta=document.createElement('em');
 eyebrow.textContent='MARVEL   /   READING ORDER';
 meta.textContent='501 issues';
 title.replaceChildren(eyebrow,'Secret\nWars',meta);
 const decorate=()=>{
  const cards=[...gallery.querySelectorAll('.card')];
  if(!cards.length)return;
  observer.disconnect();
  const source=cards.find(c=>c.querySelector('.card-title').textContent.endsWith('· Secret Wars #6'))?.querySelector('img');
  if(source){
   const art=new Image();
   art.alt='';art.referrerPolicy='no-referrer';art.src=source.src;
   title.append(art);
  }
  for(const el of gallery.querySelectorAll('.card-title')){
   const [num,...rest]=el.textContent.split(' · ');
   if(!rest.length)continue;
   const b=document.createElement('b');b.textContent=num+' ';
   el.replaceChildren(b,rest.join(' · '));
  }
 };
 const observer=new MutationObserver(decorate);
 observer.observe(gallery,{childList:true});decorate();
}
const icons={
 back:'M20 12H4m7-7-7 7 7 7',
 prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',
 close:'M6 6l12 12M6 18 18 6',
 tune:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
 focus:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 paged:'M5 3h14v18H5zM9 7h6',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 scroll:'M5 2h14v5H5zM5 11h14v11H5z',
 zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
 original:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3v18',
 paper:'M12 3 3 8l9 5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
 night:'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z'
};
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
function decorateButton(button,name,label){
 button.ariaLabel=label;
 button.innerHTML=icon(name);
 return button;
}
function action(name,label,click){
 const button=decorateButton(document.createElement('button'),name,label);
 button.type='button';button.onclick=click;
 return button;
}
const header=reader.querySelector('header'), footer=reader.querySelector('footer');
decorateButton(header.querySelector('form button'),'back','Close comic');
decorateButton(by('prev-page'),'prev','Previous page');
decorateButton(by('next-page'),'next','Next page');
const mode=by('reader-mode'), jump=by('reader-page'),quality=by('reader-quality');
const layout=document.createElement('label'),layoutName=document.createElement('span');
layout.id='layout';layout.className='picker';layout.append(layoutName,mode);
const enlarge=action('zoom','Zoom into page',()=>{
 const images=[...pages.querySelectorAll('img')];
 const img=images.find(i=>i.closest('figure').dataset.index===jump.value)||images[0];
 if(img)zoomIn(img);
});
enlarge.id='enlarge';
const position=document.createElement('span'),picker=jump.parentElement;
picker.classList.add('picker');picker.prepend(position);position.insertAdjacentHTML('afterend',icon('down'));
const scrub=document.createElement('input');
scrub.type='range';scrub.id='scrub';scrub.min='0';scrub.ariaLabel='Slide to page';
footer.prepend(scrub,layout);footer.append(enlarge);
const change=el=>el.dispatchEvent(new Event('change',{bubbles:true}));
function fill(el){
 const percent=100*(el.value-el.min)/Math.max(1,el.max-el.min);
 el.style.setProperty('--fill',percent+'%');
}
scrub.oninput=()=>{
 const label=jump.options[scrub.value]?.text||'—';
 position.textContent=label;
 scrub.setAttribute('aria-valuetext',label);
 fill(scrub);
};
scrub.onchange=()=>{jump.selectedIndex=Number(scrub.value);change(jump)};
scrub.onpointercancel=()=>requestAnimationFrame(updateBar);
function updateBar(){
 if(!reader.open)return;
 const current=mode.value||'paged';
 if(layoutName.dataset.mode!==current){
  layoutName.dataset.mode=current;
  layoutName.innerHTML=icon(current)+({paged:'Page',book:'Book',scroll:'Scroll'})[current];
 }
 enlarge.disabled=!pages.querySelector('img');
 quality.parentElement.hidden=quality.disabled;
 if(scrub.matches(':active'))return;
 scrub.disabled=jump.disabled||jump.length<2;
 scrub.max=String(Math.max(0,jump.length-1));
 scrub.value=jump.selectedIndex;
 scrub.oninput();
 if(jump.disabled)position.textContent='—';
}
// Android Back dismisses the active layer before leaving the comic.
window.flockReaderBack=()=>{
 if(view){releaseZoom();return true}
 if(tools.open){tools.close();return true}
 if(reader.open){reader.close();return true}
 return false;
};
const sync=()=>{
 FlockUI.postMessage(reader.open?'reader':location.hash.slice(1));
 updateBar();
};
new MutationObserver(sync).observe(reader,{attributes:true,attributeFilter:['open']});
const barObserver=new MutationObserver(()=>{
 if(view&&!view.img.isConnected)releaseZoom();
 updateBar();
});
for(const el of [jump,quality,by('prev-page'),by('next-page'),pages]){
 barObserver.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','class']});
}
// Scroll layout updates the selected option asynchronously as sheets enter view.
pages.addEventListener('scroll',()=>{
 if(!pages.classList.contains('scroll'))return;
 if(jump.selectedIndex!==Number(scrub.value))updateBar();
},{passive:true});
pages.addEventListener('scrollend',updateBar);
jump.addEventListener('change',updateBar);
addEventListener('hashchange',sync);
const tools=document.createElement('dialog');
tools.id='tools';tools.ariaLabel='Reading settings';
tools.innerHTML='<header>Reading settings</header><div class="presets"></div>';
tools.querySelector('header').append(action('close','Close settings',()=>tools.close()));
reader.append(tools);
tools.onclick=e=>{if(e.target===tools&&e.clientY<tools.getBoundingClientRect().top)tools.close()};
const toggle=action('tune','Reading settings',()=>tools.showModal());
toggle.id='tune';
header.append(action('focus','Hide controls',()=>reader.classList.add('chrome-hidden')),toggle);
const presets={Original:[100,0,100],Paper:[96,26,104],Night:[63,35,95]};
const sliders=[];
function setLevels(){
 for(const button of tools.querySelectorAll('.presets button')){
  const active=presets[button.ariaLabel].every((n,i)=>n===Number(sliders[i].value));
  button.setAttribute('aria-pressed',String(active));
 }
}
for(const [key,title,min,max,initial] of [['light','Brightness',40,125,100],['warm','Warmth',0,70,0],['contrast','Contrast',80,140,100],['zoom','Zoom',15,40,25]]){
 const label=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
 slider.type='range';slider.min=min;slider.max=max;
 slider.value=localStorage.getItem('flock.'+key)??initial;
 slider.oninput=()=>{
  if(key==='zoom'){
   value.textContent=(slider.value/10).toFixed(1)+'×';
   enlarge.innerHTML=icon('zoom')+value.textContent;
  }else{
   reader.style.setProperty('--'+key,slider.value/100);
   value.textContent=slider.value+'%';
  }
  fill(slider);setLevels();
  localStorage.setItem('flock.'+key,slider.value);
 };
 sliders.push(slider);slider.oninput();label.innerHTML='<span>'+title+'</span>';label.append(slider,value);tools.append(label);
}
for(const [name,levels] of Object.entries(presets)){
 const button=action(name.toLowerCase(),name,()=>levels.forEach((n,i)=>{sliders[i].value=n;sliders[i].oninput()}));
 button.append(name);tools.querySelector('.presets').append(button);
}
setLevels();
if(!manga)quality.parentElement.querySelector('span').className='';
tools.append(quality.parentElement);
tools.insertAdjacentHTML('beforeend','<p>Tap the center to hide controls. Hold to inspect a panel, or double-tap to zoom and drag. Pinch to adjust.</p>');
sync();
const lens=document.createElement('div');
lens.id='magnifier';lens.hidden=true;
const photo=new Image(),scaleText=document.createElement('output');
const closeZoom=action('close','Exit zoom',releaseZoom);
const map=document.createElement('div'),thumbnail=new Image(),viewport=document.createElement('b');
map.className='map';map.ariaHidden='true';map.append(thumbnail,viewport);
lens.append(photo,map,scaleText,closeZoom);reader.append(lens);
let view,hold,tap,gesture,swiped,start;
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
function paint(){
 const w=view.w*view.scale,h=view.h*view.scale;
 const limit=(pos,size,extent)=>size<extent?(extent-size)/2:clamp(pos,extent-size,0);
 view.x=limit(view.x,w,lens.clientWidth);view.y=limit(view.y,h,lens.clientHeight);
 photo.style.transform='translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')';
 const box=viewport.style;
 box.width=Math.min(100,100*lens.clientWidth/w)+'%';
 box.height=Math.min(100,100*lens.clientHeight/h)+'%';
 box.left=Math.max(0,-100*view.x/w)+'%';
 box.top=Math.max(0,-100*view.y/h)+'%';
 scaleText.textContent=view.scale.toFixed(1)+'×';
}
function zoomIn(img,x,y,temporary=false){
 if(!img.naturalWidth||!img.isConnected)return;
 clearTimeout(tap);tap=null;
 const rect=img.getBoundingClientRect();
 const ratio=Math.min(rect.width/img.naturalWidth,rect.height/img.naturalHeight);
 const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
 if(!w||!h)return;
 const left=rect.left+(rect.width-w)/2,top=rect.top+(rect.height-h)/2;
 const factor=Math.min(72/w,106/h);
 map.style.width=w*factor+'px';map.style.height=h*factor+'px';
 thumbnail.src=photo.src=img.currentSrc;photo.alt=img.alt;
 photo.style.width=w+'px';photo.style.height=h+'px';
 lens.hidden=false;closeZoom.hidden=temporary;
 const scale=Number(sliders[3].value)/10;
 view={img,w,h,scale,temporary,left,top};
 focus(x??left+w/2,y??top+h/2);
 if(!temporary)closeZoom.focus({preventScroll:true});
}
function focus(x,y){
 view.x=lens.clientWidth/2-(x-view.left)*view.scale;
 view.y=lens.clientHeight/2-(y-view.top)*view.scale;
 paint();
}
function releaseZoom(){
 clearTimeout(hold);clearTimeout(tap);
 tap=gesture=view=null;
 lens.hidden=true;photo.removeAttribute('src');thumbnail.removeAttribute('src');
}
function fingers(touches){
 const a=touches[0],b=touches[1]||a;
 return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY)};
}
reader.addEventListener('touchstart',e=>{
 clearTimeout(hold);
 if(e.target.closest('button')||tools.open)return;
 const img=e.target.closest('.reader-sheet img');
 const {x,y,d}=fingers(e.touches);
 if(!view&&!img)return;
 if(!view&&!d){
  start={x,y};swiped=false;
  hold=setTimeout(()=>zoomIn(img,x,y,true),340);
  return;
 }
 if(!view){
  zoomIn(img,x,y);
  if(!view)return;
  view.scale=1;view.x=view.left;view.y=view.top;paint();
 }
 if(d){view.temporary=false;closeZoom.hidden=false}
 gesture={x,y,d,scale:view.scale,left:view.x,top:view.y};
},{passive:true});
reader.addEventListener('touchmove',e=>{
 if(!view&&!start)return;
 const {x,y,d}=fingers(e.touches);
 if(!view){
  if(Math.hypot(x-start.x,y-start.y)>8){clearTimeout(hold);swiped=true}
  return;
 }
 e.preventDefault();
 if(view.temporary)return focus(x,y);
 if(!gesture)return;
 const g=gesture;
 view.scale=clamp(g.d&&d?g.scale*d/g.d:g.scale,1,6);
 view.x=x-(g.x-g.left)*view.scale/g.scale;
 view.y=y-(g.y-g.top)*view.scale/g.scale;
 paint();
},{passive:false});
function endTouch(e){
 clearTimeout(hold);start=null;
 if(!view||e.target.closest('button'))return;
 e.preventDefault();
 if(e.touches.length){
  gesture={...fingers(e.touches),scale:view.scale,left:view.x,top:view.y};return;
 }
 if(view.temporary||view.scale<=1.01||e.type==='touchcancel')return releaseZoom();
 const point=e.changedTouches[0];
 if(gesture&&!gesture.d&&Math.hypot(point.clientX-gesture.x,point.clientY-gesture.y)<8){
  if(tap)return releaseZoom();
  tap=setTimeout(()=>{tap=null},270);
 }
 gesture=null;
}
for(const type of ['touchend','touchcancel'])reader.addEventListener(type,endTouch,{passive:false});
pages.addEventListener('pointermove',e=>{if(view)e.stopImmediatePropagation()},true);
pages.addEventListener('contextmenu',e=>{if(e.target.closest('img'))e.preventDefault()});
// Resolve taps before the web reader can turn a page on the first half of a double tap.
pages.addEventListener('click',e=>{
 if(e.target.closest('button')||jump.disabled)return;
 e.stopImmediatePropagation();
 if(swiped||view){swiped=false;return}
 const img=e.target.closest('img');
 if(tap&&img){zoomIn(img,e.clientX,e.clientY);return}
 clearTimeout(tap);
 const x=e.clientX/pages.clientWidth;
 tap=setTimeout(()=>{
  tap=null;
  if(mode.value==='scroll'||(x>=.28&&x<=.72))reader.classList.toggle('chrome-hidden');
  else by((x<.28)!==(manga&&mode.value==='book')?'prev-page':'next-page').click();
 },255);
},true);
reader.addEventListener('close',()=>{tools.close();releaseZoom()});
reader.addEventListener('cancel',e=>{if(view){e.preventDefault();releaseZoom()}});
window.addEventListener('blur',releaseZoom);
window.addEventListener('resize',()=>{if(view)releaseZoom()});
})();
