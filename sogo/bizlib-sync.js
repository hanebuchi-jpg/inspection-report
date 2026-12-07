/* OKcore ⇐ BizLib 同期（BizLibのタブの中で動かす）
   使い方（BizLibにログインしたタブで）：
     const s=await (await fetch('https://hanebuchi-jpg.github.io/inspection-report/sogo/bizlib-sync.js?'+Date.now())).text(); (0,eval)(s);
     OKBZ_RUN({ticket, from, today, months, roots});   // 引数は OKcore の OKBZ.begin() の答え
   進み具合は window.__bz（phase: list → tc → rep → done / error）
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

  window.OKBZ_RUN=async function(a){
    const P=window.__bz={phase:'list',done:0,total:0,t0:Date.now(),stats:{people:0,punches:0,leaves:0,shiftCells:0,shiftRemoved:0,newPatterns:0,reports:0,skippedEmpty:0,unmatched:[],noPattern:[],errors:[]},err:''};
    const post=async b=>{ for(let i=0;i<3;i++){ try{ const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:a.ticket,...b})}); const j=await r.json().catch(()=>({error:'HTTP '+r.status})); if(!r.ok||j.error) throw new Error(j.error||('HTTP '+r.status)); return j; }catch(e){ if(i===2||/合言葉/.test(e.message)) throw e; await sleep(3000); } } };
    const add=j=>{ for(const [k,v] of Object.entries(j||{})){ if(Array.isArray(v)) v.forEach(x=>{ if(!P.stats[k].includes(x)&&P.stats[k].length<60) P.stats[k].push(x); }); else if(typeof v==='number') P.stats[k]=(P.stats[k]||0)+v; } };
    try{
      if(!a||!a.ticket) throw new Error('合言葉（ticket）がありません');
      const roots=a.roots||['1013','1047']; const months=a.months||[];
      let ppl=[]; if(a.only!=='rep') for(const ym of months) for(const r of roots){ P.note=`一覧 ${ym} ${r}`; ppl.push(...await people(r,ym)); }
      P.phase='tc'; P.total=ppl.length;
      let buf=[]; const flush=async()=>{ if(!buf.length) return; const b=buf; buf=[]; add(await post({action:'tc',items:b})); };
      // 読む順番：月ごと（同じ月をまとめて送る）
      for(const ym of months){ const list=ppl.filter(p=>p.ym===ym); const got=[];
        await pool(list,6,async p=>{ try{ got.push(await card(p)); }catch(e){ if(/ログイン/.test(e.message)) throw e; P.stats.errors.push(p.name+' '+ym+'：'+e.message); } P.done++; });
        for(let i=0;i<got.length;i+=25){ buf=got.slice(i,i+25); await flush(); } }
      // タイムカードをパートの会社（root=1047）で開くとBizLibの表示会社が切り替わるので、本社（1013）に戻す。業務報告も本社で読む
      const home=async()=>{ const [y,m]=a.today.split('-').map(Number); await getHtml(`/timecards/all/${y}/${m}/1?root=1013`); };
      await home();
      P.phase='rep';
      for(let s=a.from; s<=a.today; ){ let e=new Date(Date.parse(s+'T00:00:00Z')+6*864e5).toISOString().slice(0,10); if(e>a.today) e=a.today;
        P.note=`業務報告 ${s}〜${e}`; const rows=await reports(s,e);
        for(let i=0;i<rows.length;i+=150) add(await post({action:'rep',items:rows.slice(i,i+150)}));
        P.stats.repRead=(P.stats.repRead||0)+rows.length;
        s=new Date(Date.parse(e+'T00:00:00Z')+864e5).toISOString().slice(0,10); }
      if(!(P.stats.repRead>0)) P.stats.errors.push('業務報告が0件でした（BizLibの表示会社を確認）');
      P.stats.sec=Math.round((Date.now()-P.t0)/1000);
      await post({action:'end',stats:P.stats}); P.phase='done';
    }catch(e){ P.err=e.message||String(e); P.phase='error'; try{ const [y,m]=a.today.split('-').map(Number); await getHtml(`/timecards/all/${y}/${m}/1?root=1013`); }catch(_){ } try{ await post({action:'end',error:P.err,stats:P.stats}); }catch(_){ } }
    return P; };
})();
