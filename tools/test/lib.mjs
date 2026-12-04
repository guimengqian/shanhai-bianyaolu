// 自动走查的公共步骤：pump() 一步步推进对白/选项/小游戏，drag() 模拟拖拽
// PACE=1：录屏用的"看得清"节奏——过场完整放、每句等配音念完、小游戏先亮相再解、拖卡慢慢拖
export function mk({ ev, sleep }) {
  const PACE = !!process.env.PACE;
  const stepJS = `(()=>{
    const cn=document.querySelector('.cine'); if(cn){ if(!window.__keepCine && !${PACE}) cn.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 'cine'}
    const tb=document.querySelector('.tb-ok'); if(tb){tb.click();return 'truth'}
    if (BZ.Mini && BZ.Mini._active) { const n=BZ.Mini._active.name; BZ.Mini._active.solve(); return 'mini '+n; }
    if(document.querySelector('.rite') && BZ.debug.rite){BZ.debug.rite();return 'rite'}
    const fl=document.querySelector('.fulu .fl-yao'); if(fl){fl.click();return 'fulu'}
    const cp=document.querySelector('.codexpage .close-x'); if(cp){cp.click();return 'codex'}
    const orc=document.querySelector('.or-close'); if(orc){orc.click();return 'oracle'}
    const cg=document.querySelector('.cx-guide button'); if(cg){cg.click();return 'guide'}
    if(document.querySelector('.endcard')) return 'nodlg';
    const ig=document.querySelector('.itemget .btn'); if(ig){ig.click();return 'item'}
    const gu=document.querySelector('.gua .go'); if(gu){if(!gu.disabled)gu.click();return 'gua '+gu.textContent}
    const want=window.__choose&&[...document.querySelectorAll('.choices button')].find(b=>b.textContent.includes(window.__choose)); if(want){want.click();return 'choose '+want.textContent}
    const ch=document.querySelector('.choices button'); if(ch){ch.click();return 'choice '+ch.textContent}
    const kw=[...document.querySelectorAll('#dialog:not(.hidden) .kw.v:not(.got)')][0]; if(kw){kw.click();return 'kw '+kw.textContent}
    const d=document.querySelector('#dialog'); if(d.className.includes('hidden')) return 'nodlg';
    if(${PACE}) return 'dlg:'+d.querySelector('.text').textContent;
    d.click(); d.click(); return 'adv: '+d.querySelector('.text').textContent.slice(0,24)})()`;
  // 录屏节奏：每一步之前先让观众看清
  const LOOK = { mini: 2600, choose: 1600, choice: 1600, truth: 5000, item: 3200, codex: 3500, oracle: 3500, fulu: 900, gua: 1400, kw: 800, rite: 2200, guide: 3000 };
  const peek = `(()=>{ if(document.querySelector('.cine')) return 'cine'; if(BZ.Mini&&BZ.Mini._active) return 'mini'; if(document.querySelector('.tb-ok')) return 'truth';
    if(document.querySelector('.rite')) return 'rite'; if(document.querySelector('.fulu .fl-yao')) return 'fulu'; if(document.querySelector('.codexpage .close-x')) return 'codex';
    if(document.querySelector('.or-close')) return 'oracle'; if(document.querySelector('.cx-guide button')) return 'guide'; if(document.querySelector('.itemget .btn')) return 'item';
    if(document.querySelector('.gua .go')) return 'gua'; if(document.querySelector('.choices button')) return 'choice'; if(document.querySelector('#dialog:not(.hidden) .kw.v:not(.got)')) return 'kw'; return '' })()`;
  async function voiceDone(minMs = 0) {
    const t0 = Date.now();
    await sleep(500);
    for (let k = 0; k < 120 && (await ev('!!(BZ.Voice&&BZ.Voice.speaking)') || Date.now() - t0 < minMs); k++) await sleep(200);
  }
  async function paceStep() {
    const kind = await ev(peek);
    if (LOOK[kind]) await sleep(LOOK[kind]);
    if (kind === 'kw') await voiceDone();
  }
  async function pump(max = 80, idleMs = 1500, verbose) {
    let idle = 0;
    for (let i = 0; i < max; i++) {
      if (PACE) await paceStep();
      const r = await ev(stepJS);
      if (verbose) console.log('  ', r);
      if (PACE && r === 'cine') { i--; await sleep(500); continue; }
      if (PACE && r.startsWith('dlg:')) {
        const t = r.slice(4);
        await voiceDone(Math.min(5000, 900 + t.replace(/\s/g, '').length * 120));
        await sleep(350);
        await ev(`(()=>{const d=document.querySelector('#dialog'); if(!d.className.includes('hidden')){ d.click(); d.click(); }})()`);
        idle = 0; await sleep(250); continue;
      }
      if (r === 'nodlg') { idle += 300; if (idle >= idleMs) return 'idle'; await sleep(300); continue; }
      idle = 0;
      await sleep(r.startsWith('mini') ? (PACE ? 2200 : 900) : 150);
    }
    return 'max';
  }
  const drag = (a, ai, b, bi) => ev(`(async()=>{
    const A=[...document.querySelectorAll(${JSON.stringify(a)})][${ai}], B=[...document.querySelectorAll(${JSON.stringify(b)})][${bi}];
    if(!A||!B) return 'notfound';
    const ra=A.getBoundingClientRect(), rb=B.getBoundingClientRect();
    const P=(t,x,y,el)=>(el||document.body).dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,pointerId:1,isPrimary:true}));
    const ax=ra.left+ra.width/2, ay=ra.top+ra.height/2, bx=rb.left+rb.width/2, by=rb.top+rb.height/2;
    P('pointerdown',ax,ay,A);
    const N=${PACE ? 30 : 8}; for(let i=1;i<=N;i++){ P('pointermove',ax+(bx-ax)*i/N,ay+(by-ay)*i/N); await new Promise(r=>setTimeout(r,${PACE ? 30 : 20})); }
    P('pointerup',bx,by); return 'dragged '+A.textContent+' -> '+(B.dataset.slot||B.className);
  })()`);
  // 卯时陈词：翻开「已收集」，点那一条出示
  // 卯时陈词：右边「已收集」一栏里点那一条出示
  const present = word => ev(`(async()=>{
    await new Promise(r=>setTimeout(r, ${PACE ? 1800 : 200}));
    const c=[...document.querySelectorAll('.db-cards .dbc[data-card]')].find(x=>x.querySelector('b').textContent===${JSON.stringify(word)});
    if(!c) return 'nocard';
    c.scrollIntoView({block:'nearest'}); c.click(); return 'presented '+${JSON.stringify(word)};
  })()`);
  return { pump, drag, present, voiceDone, PACE };
}
