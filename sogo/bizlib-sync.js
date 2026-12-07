/* OKcore ⇐ BizLib 同期（BizLibのタブの中で動かす）
   使い方（BizLibにログインしたタブで）：
     const s=await (await fetch('https://hanebuchi-jpg.github.io/inspection-report/sogo/bizlib-sync.js?'+Date.now())).text(); (0,eval)(s);
     OKBZ_RUN({ticket, from, today, months, roots});   // 引数は OKcore の OKBZ.begin() の答え
   進み具合は window.__bz（phase: list → tc → sch → rep → done / error）
   BizLibからは読むだけ。書き込みは OKcore の bizlib-sync（合言葉つき）にだけ送る。 */
(function(){
  const API='https://lebibpyvyjondqzxakgk.supabase.co/functions/v1/bizlib-sync';
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const txt=el=>{ if(!el) return ''; const c=el.cloneNode(true); c.querySelectorAll('br').forEach(b=>b.replaceWith('\n')); c.querySelectorAll('style,script').forEach(x=>x.remove()); return c.textContent.split('\n').map(l=>l.replace(/^[ \t\r]+|[ \t\r]+$/g,'')).join('\n').replace(/\n{3,}/g,'\n\n').trim(); };
  async function getHtml(url,opt){ for(let i=0;i<3;i++){ try{ const r=await fetch(url,{credentials:'include',...(opt||{})}); if(!r.ok) throw new Error('HTTP '+r.status); const h=await r.text(); if(/name="data\[User\]\[password\]"|ログインID/.test(h)&&!/timecard|report/i.test(r.url)) throw new Error('BizLibにログインしていません'); return h; }catch(e){ if(i===2||/ログイン/.test(e.message)) throw e; await sleep(2000*(i+1)); } } }
  const dom=h=>new DOMParser().parseFromString(h,'text/html');
  async function pool(list,n,fn){ let i=0; const run=async()=>{ while(i<list.length){ const k=i++; await fn(list[k],k); } }; await Promise.all(Array.from({length:Math.min(n,list.length)},run)); }

  // 月の一覧（その月に表示される人と、その人のページのID）
  async function people(root,ym){ const [y,m]=ym.split('-').map(Number);
    const d=dom(await getHtml(`/timecards/all/${y}/${m}/1?root=${root}`)); const out=new Map();
    d.querySelectorAll(`a[href*="/timecards/index/${y}/${m}/"]`).forEach(a=>{ const u=(a.getAttribute('href').match(/\/timecards\/index\/\d+\/\d+\/(\d+)/)||[])[1]; if(!u||out.has(u)) return; const tr=a.closest('tr'); const name=(tr&&tr.children[0]?tr.children[0].textContent:a.textContent).replace(/[ \t\r\n]+/g,' ').trim(); out.set(u,{uid:u,name,root:String(root),ym}); });
    return [...out.values()]; }
  // 1人×1か月のタイムカード
  const tm=s=>{ const a=/^(\d{1,2}:\d\d)(?:\((\d{1,2}:\d\d)\))?/.exec(s||''); return a?[a[1],a[2]||'']:['','']; };
  async function card(p){ const [y,m]=p.ym.split('-').map(Number);
    const d=dom(await getHtml(`/timecards/index/${y}/${m}/${p.uid}?root=${p.root}`));
    const tb=[...d.querySelectorAll('table')].find(t=>{ const c=t.querySelector('th,td'); return c&&c.textContent.trim()==='日付'; }); if(!tb) throw new Error('タイムカードの表が見つかりません：'+p.name);
    const head=[...tb.querySelector('tr').children].map(c=>c.textContent.trim()); const ix=k=>head.indexOf(k);
    const iIn=ix('出勤'),iOut=ix('退勤'),iWork=ix('就業'),iBr=ix('休憩'),iNote=ix('備考');
    const days=[];
    tb.querySelectorAll('tr').forEach(tr=>{ const c=[...tr.children].map(x=>x.textContent.replace(/[ \t\r\n]+/g,' ').trim()); const dm=/^(\d{4})\/(\d\d)\/(\d\d)/.exec(c[0]||''); if(!dm) return;
      const date=`${dm[1]}-${dm[2]}-${dm[3]}`; const [i1,i2]=tm(c[iIn]); const [o1,o2]=tm(c[iOut]);
      const leave=!i1&&c[iIn]?c[iIn].replace(/\s*取消\s*$/,'').trim():'';
      const note=c[iNote]||''; const code=((note.match(/シフト：([^(（\s]+)/)||[])[1]||'').trim();
      days.push({d:date,in:i1,inA:i2,out:o1,outA:o2,work:c[iWork]||'',mark:c[iBr]||'',code,leave}); });
    return {...p,days}; }
  // 業務報告（期間の全員分。参照用の画面から、報告ID・担当者つきで読む）
  async function reports(s,e){ const f=document.querySelector('select[name="data[Search][layout]"]')?.form; let action=f?f.getAttribute('action'):'/reports/feed_index';
    const fd=f?new FormData(f):new FormData(); const o={'_method':'POST','data[Search][customer_id]':'','data[Search][comment]':'','data[Submit][do_search]':'1','data[Search][user_id]':'0','data[Search][user_id2]':'0','data[Search][user_id_all]':'1','data[Search][date_start]':s,'data[Search][date_end]':e,'data[Search][order_set]':'asc','data[Search][layout]':'small','edit':'検索'}; for(const [k,v] of Object.entries(o)) fd.set(k,v);
    const d=dom(await getHtml(action,{method:'POST',body:fd})); const rows=[];
    d.querySelectorAll('[onclick*="reportTopDetail"]').forEach(a=>{ const id=((a.getAttribute('onclick')||'').match(/reportTopDetail\("?(\d+)"?\)/)||[])[1]; const tr=a.closest('tr'); if(!id||!tr) return; const c=[...tr.children];
      const dt=txt(c[0]); const dm=/(\d{4}-\d\d-\d\d)/.exec(dt)||[]; const t=dt.match(/(\d{1,2}:\d\d)/g)||[];
      const cont=txt(c[4]).split('\n'); let title=''; if(/^タイトル：/.test(cont[0]||'')) title=cont.shift().replace(/^タイトル：/,'').trim();
      rows.push({id,date:dm[1]||'',start:t[0]||'',end:t[1]||'',cust:txt(c[1]),staff:txt(c[2]).replace(/[○◯●◎✓✔]/g,'').replace(/[ \t\r\n]+/g,' ').trim(),cat:txt(c[3]),title,body:cont.join('\n').trim()}); });
    return rows; }
  // スケジュール（全員分。BizLibのカレンダーが読んでいる一覧をそのまま読む。参加者ごとに1行ずつ来るので予定IDでまとめる）
  async function schedules(s,eEx){
    const r=await fetch(`/jsfeeds/feed_all/1/1/0/4/0/0/1?start=${s}&end=${eEx}`,{credentials:'include'}); if(!r.ok) throw new Error('予定の一覧 HTTP '+r.status);
    let t=await r.text(); if(!/^\s*\[/.test(t)) throw new Error('予定の一覧が読めません（BizLibにログインしていない可能性）');
    t=t.replace(/("user":\[)([^\]]*)\]/g,(m,a,b)=>a+b.split(',').map(x=>x.trim().replace(/"/g,'')).filter(Boolean).map(x=>'"'+x+'"').join(',')+']'); // 長い数字のIDが丸められないように文字列にする
    const by=new Map(); const plain=h=>txt(dom('<div>'+String(h||'').replace(/<br\s*\/?>/gi,'\n')+'</div>').body.firstChild);
    for(const o of JSON.parse(t)){ if(o.act!=='schedule') continue; const id=(String(o.id||'').match(/^(\d+)schedule(?:_\d+)?$/)||[])[1]; if(!id) continue;
      let g=by.get(id);
      if(!g){ const cid=String(o.customer_id||''); g={id,title:String(o.title_edit||o.title||'').trim(),start:String(o.start||''),end:String(o.end||''),all:o.allDay===true||o.all_day_flag===true,detail:plain(o.detail_edit||o.detail),cust:cid&&cid!=='0'?String(o.customer_name||'').trim():'',members:[],_u:Array.isArray(o.user)?o.user.map(String):[],_n:String(o.user_name||'').split(/ +/).map(x=>x.trim()).filter(Boolean)}; by.set(id,g); }
      const uid=String(o.resourceId||o.user_id||''); if(!uid||g.members.some(m=>m.uid===uid)) continue;
      const k=g._u.indexOf(uid); g.members.push({uid,name:k>=0&&g._n.length===g._u.length?g._n[k]:(g._u.length<=1?g._n.join(' '):'')}); }
    return [...by.values()].map(({_u,_n,...g})=>g); }

  window.OKBZ_RUN=async function(a){
    const P=window.__bz={phase:'list',done:0,total:0,t0:Date.now(),stats:{people:0,punches:0,leaves:0,shiftCells:0,shiftRemoved:0,newPatterns:0,reports:0,skippedEmpty:0,schRead:0,events:0,eventsRemoved:0,unmatched:[],noPattern:[],errors:[]},err:''};
    const post=async b=>{ for(let i=0;i<3;i++){ try{ const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:a.ticket,...b})}); const j=await r.json().catch(()=>({error:'HTTP '+r.status})); if(!r.ok||j.error) throw new Error(j.error||('HTTP '+r.status)); return j; }catch(e){ if(i===2||/合言葉/.test(e.message)) throw e; await sleep(3000); } } };
    const add=j=>{ for(const [k,v] of Object.entries(j||{})){ if(Array.isArray(v)) v.forEach(x=>{ if(!P.stats[k].includes(x)&&P.stats[k].length<60) P.stats[k].push(x); }); else if(typeof v==='number') P.stats[k]=(P.stats[k]||0)+v; } };
    try{
      if(!a||!a.ticket) throw new Error('合言葉（ticket）がありません');
      const roots=a.roots||['1013','1047']; const months=a.months||[];
      const want=k=>!a.only||a.only===k;
      let ppl=[]; if(want('tc')) for(const ym of months) for(const r of roots){ P.note=`一覧 ${ym} ${r}`; ppl.push(...await people(r,ym)); }
      P.phase='tc'; P.total=ppl.length;
      let buf=[]; const flush=async()=>{ if(!buf.length) return; const b=buf; buf=[]; add(await post({action:'tc',items:b})); };
      // 読む順番：月ごと（同じ月をまとめて送る）
      for(const ym of months){ const list=ppl.filter(p=>p.ym===ym); const got=[];
        await pool(list,6,async p=>{ try{ got.push(await card(p)); }catch(e){ if(/ログイン/.test(e.message)) throw e; P.stats.errors.push(p.name+' '+ym+'：'+e.message); } P.done++; });
        for(let i=0;i<got.length;i+=25){ buf=got.slice(i,i+25); await flush(); } }
      // タイムカードをパートの会社（root=1047）で開くとBizLibの表示会社が切り替わるので、本社（1013）に戻す。業務報告も本社で読む
      const home=async()=>{ const [y,m]=a.today.split('-').map(Number); await getHtml(`/timecards/all/${y}/${m}/1?root=1013`); };
      await home();
      // 今月と来月のスケジュール（BizLibから転記した予定だけを置き換える。OKcoreで入れた予定はそのまま）
      if(want('sch')){ P.phase='sch';
        const [y,m]=a.today.split('-').map(Number); const s=`${y}-${String(m).padStart(2,'0')}-01`; const e2=new Date(Date.UTC(y,m+1,1)).toISOString().slice(0,10);
        P.note=`予定 ${s}〜${e2}`;
        try{ const items=await schedules(s,e2); P.stats.schRead=items.length; add(await post({action:'sch',from:s,to:e2,items})); }
        catch(e){ if(/ログイン|合言葉/.test(e.message)) throw e; P.stats.errors.push('予定：'+e.message); } }
      P.phase='rep';
      if(want('rep')) for(let s=a.from; s<=a.today; ){ let e=new Date(Date.parse(s+'T00:00:00Z')+6*864e5).toISOString().slice(0,10); if(e>a.today) e=a.today;
        P.note=`業務報告 ${s}〜${e}`; const rows=await reports(s,e);
        for(let i=0;i<rows.length;i+=150) add(await post({action:'rep',items:rows.slice(i,i+150)}));
        P.stats.repRead=(P.stats.repRead||0)+rows.length;
        s=new Date(Date.parse(e+'T00:00:00Z')+864e5).toISOString().slice(0,10); }
      if(want('rep')&&!(P.stats.repRead>0)) P.stats.errors.push('業務報告が0件でした（BizLibの表示会社を確認）');
      P.stats.sec=Math.round((Date.now()-P.t0)/1000);
      await post({action:'end',stats:P.stats}); P.phase='done';
    }catch(e){ P.err=e.message||String(e); P.phase='error'; try{ const [y,m]=a.today.split('-').map(Number); await getHtml(`/timecards/all/${y}/${m}/1?root=1013`); }catch(_){ } try{ await post({action:'end',error:P.err,stats:P.stats}); }catch(_){ } }
    return P; };
})();
