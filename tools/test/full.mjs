// 全流程自动走查（新剧情）：node tools/cdp.mjs "file://$PWD/index.html?skip=1&nosave=1" tools/test/full.mjs /tmp/full
// ACCUSE=铜生（默认）/ 绥娘 / 老冶 —— 卯时指认谁
import { mk } from './lib.mjs';
export async function run({ ev, shot, sleep, log, mark = () => { } }) {
  const { pump, drag, present, voiceDone, PACE } = mk({ ev, sleep });
  const V = ms => PACE ? voiceDone(ms) : Promise.resolve();
  const P = (n = 60) => pump(n, 1200);
  const S = () => ev(`(()=>{const s=BZ.debug.S; return JSON.stringify({ke:s.keUsed, loc:s.loc, ink:s.ink, f:{ts:s.flags.tsBack,sb:s.flags.shiboGone,mine:s.flags.mineEvent}, cards:s.cards.map(c=>BZ.DATA.CARDS[c].word).join(',')})})()`);
  const settle = async () => { for (let k = 0; k < 30 && await ev('BZ.debug.S.busy'); k++) { await sleep(500); await P(); } };
  const goto = async name => {
    await P(40); await settle();
    await ev(`document.querySelector('[data-act=map]').click()`); await sleep(400);
    log('goto', name, await ev(`(()=>{const p=[...document.querySelectorAll('.pin')].find(p=>p.textContent.includes(${JSON.stringify(name)})); if(!p) return 'nopin'; p.click(); return 'ok'})()`));
    await sleep(2000); await P(); await settle();
  };
  const circle = () => ev(`(()=>{const k=[...document.querySelectorAll('.talk .log .kw:not(.got), .cross .kw:not(.got)')]; k.forEach(x=>x.click()); return k.map(x=>x.textContent).join(',')})()`);
  const talk = async (id, topics) => {
    await settle();
    log('talk', id, await ev(`(()=>{const b=document.querySelector('#actors .fig-${id} img, #actors .fig-${id}'); if(!b) return 'nonpc'; b.click(); return 'ok'})()`));
    for (let k = 0; k < 40 && !(await ev(`!!document.querySelector('.talk')`)); k++) { await sleep(300); await P(5); }
    log('  话题:', await ev(`[...document.querySelectorAll('.talk .chips button')].map(b=>b.textContent).join(' | ')`));
    for (const t of topics) {
      await ev(`(()=>{const b=[...document.querySelectorAll('.talk .chips button')].find(b=>b.textContent.includes(${JSON.stringify(t)})); if(b) b.click()})()`);
      await sleep(500); await V(1800);
      if (await ev(`!!document.querySelector('.tellmark')`)) { await ev(`document.querySelector('.tellmark').click()`); await sleep(500); await V(1200); }
      log('  ', t, '圈:', await circle());
    }
  };
  const bye = async () => { await ev(`(()=>{const b=document.querySelector('.talk .bye'); if(b) b.click()})()`); await sleep(700); await P(); await settle(); };
  const look = async label => {
    await settle();
    log('look', label, await ev(`(()=>{const h=[...document.querySelectorAll('.hot, .act-btn')].find(h=>h.textContent.includes(${JSON.stringify(label)})); if(!h) return 'nohot'; h.click(); return 'ok'})()`));
    for (let k = 0; k < 20 && !(await ev('BZ.debug.S.busy')); k++) await sleep(300);
    await P(80); await settle();
  };
  const rubImg = () => ev(`(()=>{const i=[...document.querySelectorAll('.hot img')].find(i=>i.src.includes('rubbing')); return i ? i.src.split('/').pop() : 'none'})()`);

  await sleep(2000); await P(80);
  await ev('BZ.debug.S.extra = 3');      // 测试是按固定顺序把每处都跑一遍，比真人绕；多给 3 刻，免得没填完书页就天亮
  await talk('douzi', ['前天你去哪儿', '怎么出来']); await bye();
  await goto('猎屋');
  log('擦之前的拓片:', await rubImg());
  await look('拓片');
  log('擦之后的拓片:', await rubImg());
  await goto('溪边'); await look('石头'); await look('来处');
  await talk('aheng', ['看见了什么', '哭声']); await bye();
  await goto('南坡'); await look('提灯');
  await talk('suiniang', ['豆子是你救的']);
  await ev(`(()=>{const b=document.querySelector('.talk .crossbtn'); if(b) b.click()})()`); await sleep(900); await P(3);
  const ji = await ev(`[...document.querySelectorAll('.cxtray .trayslip')].findIndex(x=>x.textContent==='姐姐救我')`);
  await V(1500);
  if (ji >= 0) { log('  对质绥娘', await drag('.cxtray .trayslip', ji, '.cx-stmt', 0)); await sleep(2200); await ev(`(()=>{const b=document.querySelector('.cx-done')||document.querySelector('.cx-end'); if(b) b.click()})()`); await sleep(600); }
  await bye();
  await goto('祠堂'); await look('结绳');
  await goto('铜匠'); await look('铜块'); await look('铜片');
  await goto('铜矿'); await P(120); await settle();
  log(await S());
  // 白泽点拨三次：不能重复
  const hints = [];
  for (let h = 0; h < 3; h++) {
    await ev(`BZ.debug.openPen()`); await sleep(500);
    await ev(`[...document.querySelectorAll('.chips button')].find(b=>b.textContent.includes('点拨')).click()`); await sleep(3000); await V(1500);
    await P(10);
    hints.push(await ev(`[...document.querySelectorAll('.talk .log .a')].slice(-3).map(x=>x.textContent).join(' / ')`));
    await ev(`(()=>{const b=document.querySelector('.talk .bye'); if(b) b.click()})()`); await sleep(400);
  }
  hints.forEach((t, i) => log(`点拨${i + 1}:`, t));
  // 等到子时、丑时
  for (let k = 0; k < 8 && !(await ev('BZ.debug.S.flags.shiboGone')); k++) {
    const loc = await ev('BZ.debug.S.loc');
    await goto(loc === 'stream' ? '丘下村' : '溪边');      // 丑时的惨叫只在屋外听得见
  }
  log(await S());
  await goto('铜匠');
  await talk('tongsheng', ['水', '回来就好']); await bye();
  await talk('laoye', ['回来以后']); await bye();
  await goto('丘下村');
  await talk('douzi', ['铜生哥哥']); await bye();
  log(await S());
  // 推演
  await settle();
  mark('推演：字卡相合、写出形貌');
  await ev(`void BZ.debug.openBook('cards')`); await sleep(500);
  // 推论现在是自动合成的，看看都合出来没有
  log('自动合成的推论:', await ev(`BZ.debug.S.cards.filter(c=>BZ.DATA.CARDS[c].lun).map(c=>BZ.DATA.CARDS[c].word).join(',')`));
  await sleep(PACE ? 4000 : 400);
  await ev(`document.querySelector('.book .tabs button[data-t=page]').click()`); await sleep(400);
  for (const [slot, w] of Object.entries({ up: '玉', down: '铜', shape1: '羊身', shape2: '人面', eyes: '腋下', claw: '人爪' })) {
    const i = await ev(`[...document.querySelectorAll('.pagetray .trayslip')].findIndex(x=>x.textContent===${JSON.stringify(w)})`);
    const j = await ev(`[...document.querySelectorAll('.page2 .slot')].findIndex(x=>x.dataset.slot===${JSON.stringify(slot)})`);
    if (i < 0 || j < 0) { log('  书页缺', w); continue; }
    await drag('.pagetray .trayslip', i, '.page2 .slot', j); await sleep(350);
  }
  log(await S());
  await ev(`(()=>{const b=document.querySelector('.page2 .early'); if(b) b.click()})()`); await sleep(500);
  await P(20); await sleep(1000); await P(30);
  mark('卯时：村口指认、当众驳斥');
  await ev(`window.__choose=${JSON.stringify(process.env.ACCUSE || '铜生')}`);
  // 陈词：把这句话 accept 里手上有的卡拖到整句上
  for (let round = 0; round < 10; round++) {
    for (let k = 0; k < 20 && !(await ev(`!!document.querySelector('.debate')`)) && !(await ev('!!BZ.debug.S.flags.over')) && !(await ev(`!!document.querySelector('.namebox')`)); k++) await P(6, 600);
    if (!(await ev(`!!document.querySelector('.debate')`))) break;
    const txt = await ev(`document.querySelector('.db-stmt .txt').textContent`);
    if (round === 0) await shot('debate');
    await V(2200);
    const card = await ev(`(()=>{const t=${JSON.stringify(txt)}; const O=[...BZ.DATA.OBJECTIONS,...BZ.DATA.OBJECTIONS2].find(o=>t.includes(o.text.replace(/\\{\\{|\\}\\}/g,'').slice(0,6))); if(!O) return null; const tray=BZ.debug.S.cards.map(c=>BZ.DATA.CARDS[c].word); return O.accept.map(c=>BZ.DATA.CARDS[c].word).find(w=>tray.includes(w))})()`);
    if (!card) { log('  驳不了', txt); break; }
    log('  驳', txt.slice(0, 20), '←', card, await present(card));
    for (let k = 0; k < 40 && await ev(`(document.querySelector('.db-stmt .txt')||{}).textContent===${JSON.stringify(txt)} && !!document.querySelector('.debate')`); k++) await sleep(400);
    await sleep(600);
  }
  await P(60);
  for (let k = 0; k < 20 && !(await ev(`!!document.querySelector('.namebox')`)) && !(await ev('!!BZ.debug.S.flags.over')); k++) await P(6, 600);
  mark('呼名：写下它的名字');
  await ev(`(()=>{const n=document.querySelector('.namebox'); if(n) n.click()})()`); await sleep(400);
  await ev(`(()=>{const s=[...document.querySelectorAll('.picker .slip')].find(s=>s.textContent==='狍鸮'); if(s) s.click()})()`); await sleep(300);
  await ev(`(()=>{const b=document.querySelector('.callname'); if(b) b.click()})()`); await sleep(800);
  for (let k = 0; k < 14 && !(await ev('!!BZ.debug.S.flags.over')); k++) await pump(60, 2500);
  await shot('end');
  log('结局', JSON.stringify(await ev(`({truth:(BZ.debug.S.truth||[]).join(','), over:BZ.debug.S.flags.over, ink:BZ.debug.S.ink, end:(document.querySelector('.endcard')||{}).textContent})`)));
}
