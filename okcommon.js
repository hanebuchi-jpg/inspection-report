/* O&K 報告書アプリ共通部品（更新のお知らせ・版の表示・マニュアルの入口）
   使い方：各アプリのHTMLで <script src="okcommon.js"></script> のあとに OKC.init({sw:"sw.js"}) を呼ぶ。
   版の番号は sw.js の VERSION。公開のたびに必ず上げること（上げないと更新が届きません）。 */
(function(){
"use strict";
var OKC=window.OKC=window.OKC||{};
OKC.MANUALS=OKC.MANUALS||{};
var CFG={sw:"sw.js",commonJs:"okcommon.js",manualJs:"okmanual.js",name:"アプリ"},
    LOADED=null,LATEST=null,REG=null,SHOWN=null,DISMISSED=null,LISTEN=[],LASTCHK=0,CHECKING=false,BAR=null,OFFLINE=false;

/* ---------- 見た目（okc-＝更新バー、okm-＝マニュアル） ---------- */
var CSS=[
":root{--okc-pri:var(--brand,var(--accent,#1f4e5f));--okc-on:var(--brand-ink,var(--accent-ink,#fff));--okc-sf:var(--surface,#fff);--okc-ink:var(--ink,#18242e);--okc-mu:var(--muted,#5b6872);--okc-ln:var(--line,#d3dade);--okc-soft:var(--chip,var(--accent-soft,#e3e9ec));--okc-or:#e8a33d;--okc-ok:var(--ok,#2e7d4f);--okc-ng:var(--ng,var(--danger,#c0392b))}",
".okc-bar{position:fixed;left:0;right:0;bottom:0;z-index:99999;display:flex;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom));pointer-events:none}",
".okc-bar[hidden]{display:none}",
".okc-bar-in{pointer-events:auto;max-width:560px;width:100%;background:var(--okc-pri);color:var(--okc-on);border-radius:14px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.35);display:flex;align-items:center;gap:12px;flex-wrap:wrap;font:14px/1.5 var(--f-body,var(--font,system-ui,sans-serif))}",
".okc-bar-tx{flex:1 1 200px;min-width:0}.okc-bar-tx b{display:block;font-size:15px}.okc-bar-tx small{opacity:.85;font-size:12px}",
".okc-bar button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:10px 16px;min-height:44px;cursor:pointer}",
".okc-go{background:#fff;color:#12303b}.okc-later{background:transparent;color:inherit;border:1px solid rgba(255,255,255,.55)!important}",
".okc-go:disabled{opacity:.7}",
/* マニュアル入口 */
".okm-wrap{margin:18px 0 28px;font-family:var(--f-body,var(--font,system-ui,sans-serif));color:var(--okc-ink)}",
".okm-head{background:var(--okc-pri);color:var(--okc-on);border-radius:16px 16px 0 0;padding:16px 16px 14px}",
".okm-head h2{margin:0;font-size:20px;line-height:1.3;color:inherit;font-family:var(--f-display,inherit)}",
".okm-head p{margin:4px 0 0;font-size:13px;opacity:.9}",
".okm-body{background:var(--okc-sf);border:1px solid var(--okc-ln);border-top:0;border-radius:0 0 16px 16px;padding:14px}",
/* 更新パネル */
".okm-upd{border:2px solid var(--okc-ln);border-radius:14px;padding:12px 14px;background:var(--okc-sf);display:flex;gap:12px;align-items:center;flex-wrap:wrap}",
".okm-upd.new{border-color:var(--okc-or);background:color-mix(in srgb,var(--okc-or) 14%,var(--okc-sf))}",
".okm-upd .ic{font-size:28px;line-height:1}",
".okm-upd .tx{flex:1 1 180px;min-width:0}.okm-upd .tx b{font-size:16px;display:block}.okm-upd .tx span{font-size:13px;color:var(--okc-mu)}",
".okm-upd .ver{display:inline-block;background:var(--okc-soft);border-radius:99px;padding:1px 10px;font-weight:700;font-size:13px;color:var(--okc-ink)}",
".okm-upd button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:10px 16px;min-height:44px;background:var(--okc-pri);color:var(--okc-on);cursor:pointer}",
".okm-upd button.sub{background:var(--okc-soft);color:var(--okc-ink)}",
/* 目次 */
".okm-toc{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 6px}",
".okm-toc button{font:inherit;font-size:13px;font-weight:700;border:1px solid var(--okc-ln);background:var(--okc-soft);color:var(--okc-ink);border-radius:99px;padding:7px 12px;min-height:36px;cursor:pointer}",
".okm-toc button b{color:var(--okc-or);margin-right:4px}",
/* 章 */
".okm-sec{border:1px solid var(--okc-ln);border-radius:14px;margin:10px 0;background:var(--okc-sf);overflow:hidden}",
".okm-sec>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:13px 14px;font-weight:700;font-size:17px;min-height:52px}",
".okm-sec>summary::-webkit-details-marker{display:none}",
".okm-sec>summary .n{flex:none;width:30px;height:30px;border-radius:50%;background:var(--okc-pri);color:var(--okc-on);display:grid;place-items:center;font-size:15px}",
".okm-sec>summary .t{flex:1;min-width:0}",
".okm-sec>summary::after{content:'＋';flex:none;font-size:20px;color:var(--okc-mu)}",
".okm-sec[open]>summary::after{content:'－'}",
".okm-sec[open]>summary{border-bottom:1px solid var(--okc-ln);background:var(--okc-soft)}",
".okm-in{padding:6px 14px 16px;font-size:15px;line-height:1.75}",
".okm-in h4{margin:20px 0 6px;font-size:16px;padding-left:10px;border-left:5px solid var(--okc-or);line-height:1.4}",
".okm-in p{margin:8px 0}",
".okm-in a{color:var(--okc-pri)}",
/* 手順 */
".okm-steps{list-style:none;counter-reset:s;margin:10px 0;padding:0}",
".okm-steps>li{counter-increment:s;position:relative;margin:0 0 10px;padding:10px 12px 10px 52px;background:var(--okc-soft);border-radius:12px;min-height:48px}",
".okm-steps>li::before{content:counter(s);position:absolute;left:12px;top:10px;width:28px;height:28px;border-radius:50%;background:var(--okc-pri);color:var(--okc-on);display:grid;place-items:center;font-weight:700;font-size:15px}",
".okm-steps ul{margin:6px 0 0;padding-left:1.2em}",
".okm-list{margin:8px 0;padding-left:1.3em}.okm-list li{margin:3px 0}",
/* ボタン名 */
".okm-btn{display:inline-block;border:1px solid var(--okc-ln);border-bottom-width:2px;background:var(--okc-sf);border-radius:8px;padding:0 8px;font-weight:700;font-size:.92em;line-height:1.6;white-space:nowrap;color:var(--okc-ink)}",
".okm-btn.p{background:var(--okc-pri);color:var(--okc-on);border-color:var(--okc-pri)}",
".okm-tab{display:inline-block;background:var(--okc-pri);color:var(--okc-on);border-radius:8px 8px 0 0;padding:0 9px;font-weight:700;font-size:.92em;line-height:1.6;white-space:nowrap}",
/* 補足 */
".okm-note,.okm-warn{border-radius:12px;padding:10px 12px 10px 12px;margin:12px 0;font-size:14px;line-height:1.7;border-left:6px solid}",
".okm-note{background:color-mix(in srgb,var(--okc-ok) 12%,var(--okc-sf));border-color:var(--okc-ok)}",
".okm-warn{background:color-mix(in srgb,var(--okc-ng) 10%,var(--okc-sf));border-color:var(--okc-ng)}",
".okm-note>span,.okm-warn>span{display:inline-block;font-weight:700;font-size:12px;border-radius:99px;padding:0 9px;margin-right:6px;color:#fff;background:var(--okc-ok)}",
".okm-warn>span{background:var(--okc-ng)}",
/* 流れ図 */
".okm-flow{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:12px 0}",
".okm-flow>span{background:var(--okc-soft);border:1px solid var(--okc-ln);border-radius:10px;padding:6px 10px;font-weight:700;font-size:14px;text-align:center}",
".okm-flow>span.on{background:var(--okc-pri);color:var(--okc-on);border-color:var(--okc-pri)}",
".okm-flow>i{font-style:normal;color:var(--okc-mu);font-weight:700}",
/* カード */
".okm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}",
".okm-card{border:1px solid var(--okc-ln);border-radius:12px;padding:10px 12px;background:var(--okc-sf)}",
".okm-card .ic{font-size:26px;line-height:1.1}",
".okm-card b{display:block;margin-top:4px;font-size:15px}",
".okm-card span{display:block;font-size:13px;color:var(--okc-mu);line-height:1.55;margin-top:2px}",
".okm-cards.two{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}",
/* タブ見本 */
".okm-tabs{display:flex;gap:3px;margin:12px 0 0;overflow-x:auto;padding-bottom:1px}",
".okm-tabs span{flex:1 0 auto;background:var(--okc-soft);border:1px solid var(--okc-ln);border-bottom:0;border-radius:10px 10px 0 0;padding:7px 12px;font-weight:700;font-size:14px;color:var(--okc-mu);text-align:center;white-space:nowrap}",
".okm-tabs span.on{background:var(--okc-pri);color:var(--okc-on);border-color:var(--okc-pri)}",
/* 表 */
".okm-tbl{width:100%;border-collapse:separate;border-spacing:0;margin:10px 0;font-size:14px;line-height:1.6;border:1px solid var(--okc-ln);border-radius:12px;overflow:hidden}",
".okm-tbl th{background:var(--okc-soft);text-align:left;padding:8px 10px;font-size:13px}",
".okm-tbl td{padding:9px 10px;border-top:1px solid var(--okc-ln);vertical-align:top}",
".okm-tbl td:first-child{font-weight:700;white-space:nowrap}",
".okm-tbl.wrap td:first-child{white-space:normal}",
/* 図 */
".okm-fig{margin:12px 0;text-align:center}.okm-fig svg{max-width:100%;height:auto}.okm-fig figcaption{font-size:12px;color:var(--okc-mu);margin-top:4px}",
".okm-mock{border:2px solid var(--okc-ln);border-radius:14px;padding:10px;background:var(--okc-sf);margin:12px 0}",
".okm-mock .bar{background:var(--okc-pri);color:var(--okc-on);border-radius:10px;padding:9px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}",
".okm-mock .bar b{flex:1 1 140px}.okm-mock .bar i{font-style:normal;font-weight:700;background:#fff;color:#12303b;border-radius:8px;padding:5px 10px}",
".okm-trouble{display:grid;gap:8px;margin:10px 0}",
".okm-trouble>div{border:1px solid var(--okc-ln);border-radius:12px;overflow:hidden}",
".okm-trouble .q{background:var(--okc-soft);padding:8px 12px;font-weight:700}.okm-trouble .q::before{content:'？ ';color:var(--okc-or)}",
".okm-trouble .a{padding:8px 12px}",
"@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}"
].join("\n");
function injectCss(){
  if(document.getElementById("okc-css"))return;
  var s=document.createElement("style");s.id="okc-css";s.textContent=CSS;(document.head||document.documentElement).appendChild(s);
}

/* ---------- 版の確認 ---------- */
function parseVer(t){var m=/VERSION\s*=\s*["']([^"']+)["']/.exec(t||"");return m?m[1]:null}
function fetchLatest(){
  return fetch(CFG.sw,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("http "+r.status);return r.text()}).then(function(t){var v=parseVer(t);if(!v)throw new Error("no ver");return v});
}
function cachedVer(){
  if(!window.caches)return Promise.resolve(null);
  return caches.keys().then(function(ks){
    var best=null,bn=-1;
    ks.forEach(function(k){var m=/-v(\d+)$/.exec(k);if(m&&+m[1]>bn){bn=+m[1];best="v"+m[1]}});
    return best;
  }).catch(function(){return null});
}
function notify(){LISTEN.forEach(function(f){try{f(OKC.state())}catch(e){}})}
OKC.state=function(){return {loaded:LOADED,latest:LATEST,hasNew:!!(LOADED&&LATEST&&LOADED!==LATEST),checking:CHECKING,offline:OFFLINE}};
OKC.onChange=function(f){LISTEN.push(f);return function(){LISTEN=LISTEN.filter(function(x){return x!==f})}};

OKC.check=function(manual){
  if(CHECKING)return Promise.resolve();
  CHECKING=true;OFFLINE=false;notify();
  return fetchLatest().then(function(v){
    LATEST=v;LASTCHK=Date.now();
    if(!LOADED)LOADED=v;
    try{if(REG)REG.update().catch(function(){})}catch(e){}
  }).catch(function(){OFFLINE=true}).then(function(){
    CHECKING=false;notify();
    if(OKC.state().hasNew&&DISMISSED!==LATEST)showBar();
  });
};

/* ---------- 更新バー ---------- */
function showBar(){
  if(!document.body)return;
  if(!BAR){
    BAR=document.createElement("div");BAR.className="okc-bar";BAR.setAttribute("role","status");BAR.setAttribute("aria-live","polite");
    BAR.innerHTML='<div class="okc-bar-in"><div class="okc-bar-tx"><b>新しい版があります</b><small>押すと入れ替わります。写真や報告のデータは消えません。</small></div><button type="button" class="okc-go">今すぐ更新</button><button type="button" class="okc-later">あとで</button></div>';
    BAR.querySelector(".okc-go").onclick=function(){OKC.apply(this)};
    BAR.querySelector(".okc-later").onclick=function(){DISMISSED=LATEST;BAR.hidden=true};
    document.body.appendChild(BAR);
  }
  BAR.querySelector("b").textContent="新しい版があります（"+(LATEST||"")+"）";
  BAR.hidden=false;
}
OKC.apply=function(btn){
  if(btn){btn.disabled=true;btn.textContent="更新しています…"}
  var done=false;
  function go(){
    if(done)return;done=true;
    try{location.reload()}catch(e){location.href=location.href.split("#")[0]}
  }
  var page=location.href.split("#")[0];
  var jobs=[];
  try{jobs.push(fetch(page,{cache:"reload"}).catch(function(){}));}catch(e){}
  try{jobs.push(fetch(CFG.sw,{cache:"reload"}).catch(function(){}));}catch(e){}
  try{
    var base=CFG.sw.replace(/[^\/]*$/,"");
    jobs.push(fetch(base+CFG.commonJs,{cache:"reload"}).catch(function(){}));
    jobs.push(fetch(base+CFG.manualJs,{cache:"reload"}).catch(function(){}));
  }catch(e){}
  try{if(REG)jobs.push(REG.update().catch(function(){}))}catch(e){}
  Promise.all(jobs).then(go,go);
  setTimeout(go,6000);
};

/* ---------- 起動 ---------- */
OKC.init=function(o){
  o=o||{};for(var k in o)CFG[k]=o[k];
  injectCss();
  var ok=("serviceWorker" in navigator)&&(location.protocol==="https:"||location.hostname==="localhost"||location.hostname==="127.0.0.1");
  if(ok){
    navigator.serviceWorker.register(CFG.sw).then(function(reg){
      REG=reg;
      reg.addEventListener("updatefound",function(){setTimeout(function(){OKC.check()},1500)});
    }).catch(function(){});
  }
  /* いま開いている画面の版：まず最新を取りに行き、だめなら保存済みの版 */
  fetchLatest().then(function(v){LOADED=v;LATEST=v;LASTCHK=Date.now();notify()}).catch(function(){
    return cachedVer().then(function(v){if(v){LOADED=v;notify()}});
  });
  var later=function(ms){setTimeout(function(){OKC.check()},ms)};
  later(4000);
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&Date.now()-LASTCHK>60000)OKC.check()});
  window.addEventListener("online",function(){OKC.check()});
  setInterval(function(){if(document.visibilityState==="visible")OKC.check()},10*60*1000);
};

/* ---------- マニュアルの入口 ---------- */
OKC.manual=function(el,key,title){
  if(!el)return;
  injectCss();
  el.innerHTML="";
  var wrap=document.createElement("div");wrap.className="okm-wrap";
  wrap.innerHTML='<div class="okm-head"><h2>'+(title||"使い方マニュアル")+'</h2><p>図と手順で、はじめての人でも迷わないようにまとめています。</p></div><div class="okm-body"><div class="okm-upd" id="okmUpd"></div><div id="okmMain"></div></div>';
  el.appendChild(wrap);
  var upd=wrap.querySelector("#okmUpd");
  function paint(s){
    var ver=s.loaded||"（確認中）",html;
    if(s.checking){
      html='<div class="ic">🔄</div><div class="tx"><b>更新を確認しています…</b><span>この画面の版 <span class="ver">'+ver+'</span></span></div>';
    }else if(s.hasNew){
      upd.className="okm-upd new";
      html='<div class="ic">🆕</div><div class="tx"><b>新しい版があります</b><span>いまの版 <span class="ver">'+ver+'</span> → 新しい版 <span class="ver">'+s.latest+'</span></span></div><button type="button" id="okmGo">今すぐ更新</button>';
    }else{
      upd.className="okm-upd";
      html='<div class="ic">'+(s.offline?"📴":"✅")+'</div><div class="tx"><b>'+(s.offline?"電波がないため、確認できません":"最新の版です")+'</b><span>この画面の版 <span class="ver">'+ver+'</span></span></div><button type="button" class="sub" id="okmChk">更新を確認する</button>';
    }
    if(s.checking)upd.className="okm-upd";
    upd.innerHTML=html;
    var g=upd.querySelector("#okmGo"),c=upd.querySelector("#okmChk");
    if(g)g.onclick=function(){OKC.apply(this)};
    if(c)c.onclick=function(){OKC.check(true)};
  }
  paint(OKC.state());OKC.onChange(paint);
  var main=wrap.querySelector("#okmMain");
  function build(){
    var f=OKC.MANUALS[key];
    if(!f){main.innerHTML='<p class="okm-in">マニュアルを読み込めませんでした。電波のある場所で開き直してください。</p>';return}
    main.innerHTML=f();
    var secs=main.querySelectorAll(".okm-sec");
    main.querySelectorAll(".okm-toc button").forEach(function(b){
      b.onclick=function(){var t=main.querySelector("#"+b.dataset.go);if(t){t.open=true;t.scrollIntoView({behavior:"smooth",block:"start"})}};
    });
    if(secs[0])secs[0].open=false;
  }
  function load(){
    if(OKC.MANUALS[key]){build();return}
    main.innerHTML='<p class="okm-in">読み込んでいます…</p>';
    var s=document.createElement("script");s.src=CFG.sw.replace(/[^\/]*$/,"")+CFG.manualJs;
    s.onload=build;s.onerror=function(){main.innerHTML='<p class="okm-in">マニュアルを読み込めませんでした。電波のある場所で開き直してください。</p>'};
    document.head.appendChild(s);
  }
  if("IntersectionObserver" in window){
    var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();load()}},{rootMargin:"4000px 0px"});
    io.observe(wrap);
  }else load();
};
})();
