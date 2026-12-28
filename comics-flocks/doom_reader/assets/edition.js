(()=>{
const by=id=>document.getElementById(id), reader=by('reader'), pages=by('reader-pages');
if(!reader||by('latveria'))return;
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
#reader{background:#030706;border:0;border-radius:0;color:white}
#reader .reader-bar{background:#0a1915;color:white;gap:6px;padding:8px}
#reader .reader-bar :is(button,select){font-size:13px;padding:8px;min-height:40px}
#reader-title{font:700 15px system-ui}
#reader-pages{background:#030706;filter:brightness(var(--light,1)) sepia(var(--warm,0)) contrast(var(--contrast,1))}
#reader-status{color:#d6e5df;background:#0c1c17}
#tools{background:#10231e;border-top:1px solid #36554a;padding:12px;color:white}
#tools label{display:flex;align-items:center;gap:10px;min-height:40px;font-size:14px}
#tools input[type=range]{flex:1;min-width:40px;accent-color:#70e1ae}
#reader.chrome-hidden #tools{display:none}
#reader .reader-footer{overflow-x:auto}
#reader .reader-bar button:disabled{opacity:.46}
#reader .reader-bar select{max-width:24vw}
#reader .reader-heading{flex:1;min-width:0}
#reader-credit{display:none}
#tune{color:#e7c681!important}
@media(max-height:480px){#tools{position:absolute;bottom:62px;left:0;right:0;z-index:15}}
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
#reader .reader-bar,#tools{background:#0c0e0f;border-color:#272b29}
#reader .reader-bar{padding:6px 12px;gap:8px}
#reader .reader-bar button,#reader .reader-bar select{background:transparent;border:0;color:#e5d0a7;font:500 14px system-ui;padding:5px}
#reader .reader-bar select{background:#1b1e1e;color:#e4e6e2;padding-inline:8px}
#reader .reader-bar #prev-page,#reader .reader-bar #next-page,#reader form button{font:normal 27px/1 system-ui;min-width:38px}
#reader-title{font:600 13px system-ui;text-transform:none;letter-spacing:0}
#reader-pages{background:#030404}
#tools{padding:14px 22px 18px}
#tools label{font:500 13px system-ui;min-height:44px}
#tools input[type=range],#scrub{accent-color:#dabb83}
#tools output{font:12px monospace;color:#d9c399}
#tools button{background:none;border:0;color:#dec79d;padding:6px 0}
#scrub{margin:0 16px;width:calc(100% - 32px);height:24px;flex:none}
#reader.chrome-hidden #scrub{display:none}
`;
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
for(const [button,label] of [[reader.querySelector('form button'),'×'],[by('prev-page'),'‹'],[by('next-page'),'›']]){
 button.ariaLabel=button.textContent;button.textContent=label;
}
const jump=by('reader-page'),scrub=document.createElement('input');
scrub.type='range';scrub.id='scrub';scrub.min='0';scrub.ariaLabel='Slide to page';
reader.querySelector('footer').before(scrub);
scrub.onchange=()=>{
 jump.selectedIndex=Number(scrub.value);
 jump.dispatchEvent(new Event('change',{bubbles:true}));
};
setInterval(()=>{
 if(!reader.open||scrub.matches(':active'))return;
 scrub.hidden=jump.length<2;
 scrub.max=String(Math.max(0,jump.length-1));
 scrub.value=jump.selectedIndex;
},350);
const sync=()=>FlockUI.postMessage(reader.open?'reader':location.hash.slice(1));
new MutationObserver(sync).observe(reader,{attributes:true,attributeFilter:['open']});
addEventListener('hashchange',sync);sync();
const tools=document.createElement('section');
tools.id='tools';tools.hidden=true;
const toggle=document.createElement('button');
toggle.id='tune';toggle.textContent='Aa';toggle.ariaLabel='Page lighting and contrast';
reader.querySelector('header').append(toggle);
toggle.onclick=()=>{tools.hidden=!tools.hidden;toggle.setAttribute('aria-expanded',String(!tools.hidden))};
reader.addEventListener('close',()=>{tools.hidden=true});
pages.after(tools);
for(const [key,title,min,max,initial] of [['light','Brightness',40,125,100],['warm','Warmth',0,70,0],['contrast','Contrast',80,140,100]]){
 const label=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
 slider.type='range';slider.min=min;slider.max=max;slider.value=localStorage.getItem('flock.'+key)??initial;
 slider.oninput=()=>{
  pages.style.setProperty('--'+key,slider.value/100);
  localStorage.setItem('flock.'+key,slider.value);
  value.textContent=slider.value+'%';
 };
 slider.oninput();label.append(title,slider,value);tools.append(label);
}
const reset=document.createElement('button');reset.textContent='Original colors';
reset.onclick=()=>tools.querySelectorAll('input').forEach((el,i)=>{el.value=[100,0,100][i];el.oninput()});
tools.append(reset);
let hold;
function releaseZoom(){
 if(!hold)return;
 clearTimeout(hold.timer);
 if(hold.active){
  hold.img.style.removeProperty("transform");
  hold.img.style.removeProperty("transform-origin");
 }
 hold=null;
}
function focusPoint(x,y){
 const {img,rect}=hold;
 const clamp=(n,max)=>Math.min(max,Math.max(0,n));
 img.style.transformOrigin=clamp(x-rect.left,rect.width)+"px "+clamp(y-rect.top,rect.height)+"px";
}
pages.addEventListener("touchstart",e=>{
 releaseZoom();
 const img=e.target.closest(".reader-sheet img:not(.zoomed)");
 if(!img||e.touches.length!==1||!img.naturalWidth)return;
 const {clientX:x,clientY:y}=e.touches[0];
 hold={img,x,y,timer:setTimeout(()=>{
  hold.active=true;
  hold.rect=img.getBoundingClientRect();
  focusPoint(x,y);
  img.style.transform="scale(2.5)";
 },350)};
},{passive:true});
pages.addEventListener("touchmove",e=>{
 if(!hold)return;
 const {clientX:x,clientY:y}=e.touches[0];
 if(!hold.active){
  if(Math.hypot(x-hold.x,y-hold.y)>8)releaseZoom();
  return;
 }
 e.preventDefault();
 focusPoint(x,y);
},{passive:false});
pages.addEventListener("pointermove",e=>{
 if(hold?.active)e.stopImmediatePropagation();
},true);
pages.addEventListener("touchend",e=>{
 if(hold?.active)e.preventDefault();
 releaseZoom();
},{passive:false});
pages.addEventListener("touchcancel",releaseZoom);
pages.addEventListener("contextmenu",e=>{
 if(e.target.closest(".reader-sheet img"))e.preventDefault();
});
reader.addEventListener("close",releaseZoom);
window.addEventListener("blur",releaseZoom);
})();
