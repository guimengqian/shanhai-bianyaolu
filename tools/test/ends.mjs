// 结局走查（新剧情）：node tools/cdp.mjs "file://$PWD/index.html?finale=1&page=full&nosave=1" "$PWD/tools/test/ends.mjs" /tmp/ends
// END=zheng（指认铜生、叫狍鸮）/ yuan（指认绥娘）/ cuo（指认老冶）/ shi（指认铜生后一直叫错 → 墨尽失名）
import { mk } from './lib.mjs';
export async function run({ ev, shot, sleep, log }) {
  const { pump, drag, present } = mk({ ev, sleep });
  const END = process.env.END || 'zheng';
  await ev(`localStorage.setItem('baize_coda_seen','1')`);   // 结局走查只验流程，尾声让它可跳，跑快些（尾声本身另有专门走查）
  await ev(`window.__choose=${JSON.stringify({ zheng: '铜生', shi: '铜生', yuan: '绥娘', cuo: '老冶' }[END])}`);
  await sleep(2500);
  const over = () => ev('!!BZ.debug.S.flags.over');
  for (let round = 0; round < 10 && !(await over()); round++) {
    for (let k = 0; k < 30 && !(await ev(`!!document.querySelector('.debate, .namebox')`)) && !(await over()); k++) await pump(6, 600);
    if (!(await ev(`!!document.querySelector('.debate')`))) break;
    const txt = await ev(`document.querySelector('.db-stmt .txt').textContent`);
    const card = await ev(`(()=>{const t=${JSON.stringify(txt)}; const O=[...BZ.DATA.OBJECTIONS,...BZ.DATA.OBJECTIONS2].find(o=>t.includes(o.text.replace(/\\{\\{|\\}\\}/g,'').slice(0,6))); const tray=BZ.debug.S.cards.map(c=>BZ.DATA.CARDS[c].word); return O.accept.map(c=>BZ.DATA.CARDS[c].word).find(w=>tray.includes(w))})()`);
    log('  驳', txt.slice(0, 18), '←', card, await present(card));
    for (let k = 0; k < 40 && await ev(`(document.querySelector('.db-stmt .txt')||{}).textContent===${JSON.stringify(txt)} && !!document.querySelector('.debate')`); k++) await sleep(400);
    await sleep(600);
  }
  const call = async name => {
    for (let k = 0; k < 30 && !(await ev(`!!document.querySelector('.namebox')`)) && !(await over()); k++) await pump(4, 600);
    if (await over()) return;
    await ev(`document.querySelector('.namebox').click()`); await sleep(400);
    await ev(`[...document.querySelectorAll('.picker .slip')].find(s=>s.textContent===${JSON.stringify(name)}).click()`); await sleep(300);
    await ev(`document.querySelector('.callname').click()`); await sleep(800);
  };
  if (END === 'zheng') await call('狍鸮');
  if (END === 'shi') for (let t = 0; t < 4 && !(await over()); t++) { await call('蛊雕'); await pump(40, 1500); }
  for (let k = 0; k < 12 && !(await over()); k++) await pump(60, 2500);
  await shot('end_' + END);
  log('结局', END, JSON.stringify(await ev(`({truth:(BZ.debug.S.truth||[]).join(','), over:BZ.debug.S.flags.over, ink:BZ.debug.S.ink, end:(document.querySelector('.endcard')||{}).textContent})`)));
}
