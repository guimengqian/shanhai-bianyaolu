// 尾声走查：四个结局的开头各验一遍；第一遍不可跳、看过之后可跳；跑完声音要收干净
// node tools/cdp.mjs "http://localhost:8766/index.html?skip=1&nosave=1" $PWD/tools/test/coda.mjs /tmp/coda
export async function run({ ev, shot, sleep, log }) {
  await sleep(2500);
  const box = () => ev(`(()=>{const b=document.querySelector('.cn-coda'); return b?[...b.children].map(p=>p.textContent).join(' / '):'none'})()`);
  // 第一遍：locked，不出控制条、不出跳过
  await ev(`localStorage.removeItem('baize_coda_seen')`);
  ev(`window.__d=0; BZ.Cine.play('coda', document.getElementById('stage'), 'zheng').then(()=>window.__d=1)`);
  await sleep(2500);
  log('第一遍锁定', await ev(`JSON.stringify({locked:!!document.querySelector('.cine.locked'), ctl:!!document.querySelector('.cn-ctl'), skip:document.querySelector('.cn-skip')&&getComputedStyle(document.querySelector('.cn-skip')).display})`));
  const seen = [];
  for (let i = 0; i < 40 && !(await ev('window.__d')); i++) {
    const t = await box();
    if (t !== 'none' && !seen.includes(t)) { seen.push(t); if (t.includes('你也在写')) await shot('big'); }
    await sleep(3000);
  }
  log('段数', seen.length, '｜末段', seen[seen.length - 1]);
  log('看完后', await ev(`JSON.stringify({done:!!window.__d, seen:localStorage.getItem('baize_coda_seen'), cine:!!document.querySelector('.cine'), dbg:BZ.Audio._dbg()})`));
  // 之后三个结局：可跳，只验开头接得上
  for (const K of ['yuan', 'cuo', 'shi']) {
    ev(`window.__d=0; BZ.Cine.play('coda', document.getElementById('stage'), ${JSON.stringify(K)}).then(()=>window.__d=1)`);
    await sleep(8000);
    log(K, await box());
    await shot(K);
    await ev(`(()=>{const b=document.querySelector('.cc-skip'); if(b) b.click()})()`);
    for (let k = 0; k < 30 && !(await ev('window.__d')); k++) await sleep(500);
    await sleep(600);
  }
  log('收尾', await ev(`JSON.stringify({cine:!!document.querySelector('.cine'), dbg:BZ.Audio._dbg()})`));
}
