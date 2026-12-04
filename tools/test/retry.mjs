// 补线走查：开局只问豆子，直接卯时 → 一路无言以对到失名 → 回到夜里，按清单把漏掉的线索全补齐 → 再赴卯时 → 正名
import { mk } from './lib.mjs';
export async function run({ ev, shot, sleep, log }) {
  const { pump, present } = mk({ ev, sleep });
  const settle = async () => { for (let k = 0; k < 40 && await ev('BZ.debug.S.busy || !document.querySelector("#dialog").classList.contains("hidden") || !!document.querySelector(".cine, .itemget, .choices, .tb-ok")'); k++) await pump(20, 600); };
  await sleep(2000); await pump(80, 1200);
  await ev(`localStorage.setItem('baize_coda_seen','1')`);   // 本走查只验补线流程，尾声让它可跳（尾声另有专门走查 coda.mjs）
  ev(`BZ.debug.finale()`);
  for (let k = 0; k < 150 && !(await ev(`!!document.querySelector('.endcard')`)); k++) {
    if (await ev(`!!document.querySelector('.db-skip')`)) { await ev(`document.querySelector('.db-skip').click()`); await sleep(150); await ev(`document.querySelector('.db-skip').click()`); await sleep(2500); }
    else await pump(6, 800);
  }
  log('第一次结局', await ev(`(document.querySelector('.endcard .l2')||{}).textContent`));
  await ev(`document.querySelector('.endcard .retry').click()`); await sleep(3500); await settle();
  for (let round = 0; round < 30; round++) {
    if (!(await ev(`!!document.querySelector('.retrybox')`))) { await ev(`document.querySelector('#hud-goal').click()`); await sleep(600); }
    const n = await ev(`document.querySelectorAll('.rt-go').length`);
    if (!n) break;
    const what = await ev(`document.querySelector('.rt-item .rt-where').innerText.replace(/\\n/g,' ')`);
    await ev(`document.querySelector('.rt-go').click()`); await sleep(2500); await settle();
    const g = await ev('BZ.World.guiding');
    if (g && !g.startsWith('go_')) {
      const kind = await ev(`(()=>{const L=BZ.DATA.LOCATIONS[BZ.debug.S.loc], hh=(L.hots||[]).find(h=>h.id===${JSON.stringify(g)}); const h=hh&&[...document.querySelectorAll('.hot')].find(e=>e.textContent.includes(hh.label)); if(h){h.click();return 'hot'} if(${JSON.stringify(g)}==='lamp'){ const a=document.querySelector('.act-btn'); if(a){a.click();return 'hot'} } const f=document.querySelector('#actors .fig-${g}'); if(f){f.click();return 'npc'} return 'none'})()`);
      if (kind === 'hot') for (let k = 0; k < 30 && !(await ev('BZ.debug.S.busy')); k++) await sleep(300);   // 先走过去
      if (kind === 'npc') {
        for (let k = 0; k < 20 && !(await ev(`!!document.querySelector('.talk')`)); k++) { await sleep(300); await pump(5); }
        for (let t = 0; t < 6; t++) {
          const ok = await ev(`(()=>{const b=[...document.querySelectorAll('.talk .chips button')].filter(b=>!b.disabled)[${t}]; if(!b) return false; b.click(); return true})()`);
          if (!ok) break;
          await sleep(700);
          await ev(`(()=>{const m=document.querySelector('.tellmark'); if(m) m.click()})()`); await sleep(300);
          await ev(`[...document.querySelectorAll('.talk .log .kw:not(.got)')].forEach(x=>x.click())`); await sleep(300);
        }
        await ev(`(()=>{const b=document.querySelector('.talk .bye'); if(b) b.click()})()`); await sleep(800);
      }
      await settle();
    }
    log(`补 ${round + 1}:`, what, '→ 还差', await ev(`document.querySelector('#hud-goal').textContent`), '刻', await ev('BZ.debug.S.keUsed'));
  }
  log('真相', await ev(`(BZ.debug.S.truth||[]).join(',')`));
  await ev(`Object.assign(BZ.debug.S.page, BZ.DATA.PAGE.answers)`);
  if (!(await ev(`!!document.querySelector('.retrybox')`))) { await ev(`document.querySelector('#hud-goal').click()`); await sleep(600); }
  await ev(`document.querySelector('.rt-dawn').click()`); await sleep(1500);
  await ev(`window.__choose='铜生'`);
  for (let round = 0; round < 12 && !(await ev('!!BZ.debug.S.flags.over')); round++) {
    for (let k = 0; k < 30 && !(await ev(`!!document.querySelector('.debate, .namebox')`)) && !(await ev('!!BZ.debug.S.flags.over')); k++) await pump(6, 600);
    if (!(await ev(`!!document.querySelector('.debate')`))) break;
    const txt = await ev(`document.querySelector('.db-stmt .txt').textContent`);
    const c = await ev(`(()=>{const t=document.querySelector('.db-stmt .txt').textContent; const O=[...BZ.DATA.OBJECTIONS,...BZ.DATA.OBJECTIONS2].find(o=>t.includes(o.text.replace(/\\{\\{|\\}\\}/g,'').slice(0,6))); return O && O.accept.map(c=>BZ.DATA.CARDS[c].word).find(w=>BZ.debug.S.cards.map(c=>BZ.DATA.CARDS[c].word).includes(w))})()`);
    if (!c) { log('  驳不了', txt); break; }
    log('  驳', txt.slice(0, 16), '←', c, await present(c));
    for (let k = 0; k < 40 && await ev(`(document.querySelector('.db-stmt .txt')||{}).textContent===${JSON.stringify(txt)} && !!document.querySelector('.debate')`); k++) await sleep(400);
    await sleep(600);
  }
  for (let k = 0; k < 30 && !(await ev(`!!document.querySelector('.namebox')`)) && !(await ev('!!BZ.debug.S.flags.over')); k++) await pump(6, 600);
  await ev(`(()=>{const n=document.querySelector('.namebox'); if(n) n.click()})()`); await sleep(400);
  await ev(`(()=>{const s=[...document.querySelectorAll('.picker .slip')].find(s=>s.textContent==='狍鸮'); if(s) s.click()})()`); await sleep(300);
  await ev(`(()=>{const b=document.querySelector('.callname'); if(b) b.click()})()`); await sleep(800);
  for (let k = 0; k < 14 && !(await ev('!!BZ.debug.S.flags.over')); k++) await pump(60, 2500);
  await shot('end');
  log('结局', await ev(`JSON.stringify({over:BZ.debug.S.flags.over, truth:(BZ.debug.S.truth||[]).length, end:(document.querySelector('.endcard .l2')||{}).textContent})`));
}
