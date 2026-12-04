// 版式走查：把各个面板挨个打开，找出超出画面、被容器切掉的字和按钮（含右上角的 ×）
// node tools/cdp.mjs "http://localhost:8766/index.html?skip=1&nosave=1" $PWD/tools/test/layout.mjs /tmp/layout   （MOBILE=844x390 测手机）
import { mk } from './lib.mjs';
const AUDIT = `(label)=>{
  const st=document.getElementById('stage').getBoundingClientRect(), k=1600/st.width, out=[];
  const vis=e=>{ for(let a=e;a&&a!==document.body;a=a.parentElement){const c=getComputedStyle(a); if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05) return false;} return true; };
  for(const e of document.querySelectorAll('#stage *')){
    if(e.closest('#scene, #actors, #toast, .cine, #hud-time .incense, #inklayer, svg, canvas')) continue;
    const isX=e.classList.contains('close-x');
    const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join('');
    if(!isX && !own && e.tagName!=='BUTTON') continue;
    const r=e.getBoundingClientRect(); if(r.width<3||r.height<3||!vis(e)) continue;
    const tag=(isX?'[×] ':'')+(own||e.textContent||'').trim().slice(0,22)+' <'+(e.className||e.tagName)+'>';
    const p=v=>Math.round(v*k);
    // 在能滚动的框里：那是滚动内容，看框本身就行
    let inScroll=false; for(let a=e.parentElement;a&&a.id!=='stage';a=a.parentElement){ const c=getComputedStyle(a); if(c.overflowY==='auto'||c.overflowY==='scroll'||c.overflowX==='auto'||c.overflowX==='scroll'){ inScroll=true; break; } }
    if(inScroll) continue;
    if(r.left<st.left-2||r.top<st.top-2||r.right>st.right+2||r.bottom>st.bottom+2){ out.push('出画面 '+tag+' ['+p(r.left-st.left)+','+p(r.top-st.top)+','+p(r.right-st.left)+','+p(r.bottom-st.top)+']'); continue; }
    for(let a=e.parentElement;a&&a.id!=='stage';a=a.parentElement){
      const c=getComputedStyle(a); if(c.overflowX==='visible'&&c.overflowY==='visible') continue;
      const ar=a.getBoundingClientRect(), scrollY=c.overflowY==='auto'||c.overflowY==='scroll', scrollX=c.overflowX==='auto'||c.overflowX==='scroll';
      const cutX=(r.left<ar.left-2||r.right>ar.right+2)&&!scrollX, cutY=(r.top<ar.top-2||r.bottom>ar.bottom+2)&&!scrollY;
      if(cutX||cutY){ out.push('被切 '+tag+' ← '+(a.className||a.id||a.tagName).toString().slice(0,30)); break; }
    }
    // 单行文字被截断（ellipsis/nowrap 撑不下）
    if(own && e.scrollWidth>e.clientWidth+3 && getComputedStyle(e).overflowX!=='visible' && getComputedStyle(e).whiteSpace==='nowrap') out.push('字挤 '+tag);
  }
  return JSON.stringify({label, n:out.length, out:[...new Set(out)].slice(0,40)});
}`;
export async function run({ ev, shot, sleep, log }) {
  const { pump } = mk({ ev, sleep });
  await sleep(2000); await pump(80, 1200);
  await ev(`window.__audit=${AUDIT}`);
  await ev(`BZ.debug.S.cards = Object.keys(BZ.DATA.CARDS); BZ.debug.S.truth=['kuang','douzi','huxue']; BZ.debug.S.truthSeen=['kuang']; BZ.debug.S.visited={road:1,hunter:1,stream:1}`);
  const closeAll = () => ev(`(async()=>{ for(let k=0;k<6;k++){ const x=[...document.querySelectorAll('#layer .close-x, #layer .bye, #layer .tb-ok, #layer .itemget .btn, #layer .or-close')].pop(); if(!x) break; x.click(); await new Promise(r=>setTimeout(r,250)); } document.querySelectorAll('#layer > *').forEach(e=>{ if(!e.classList.contains('debatewrap')) e.remove() }) })()`);
  const A = async (label, open, wait = 700) => { await closeAll(); await sleep(200); await ev(open); await sleep(wait); const r = JSON.parse(await ev(`__audit(${JSON.stringify(label)})`)); log(r.n ? '✗' : '✓', label, r.n ? '\n    ' + r.out.join('\n    ') : ''); if (r.n) await shot(label); };
  await A('村里（HUD）', `0`);
  await A('地图', `BZ.debug.openMap()`);
  for (const t of ['page', 'scrolls', 'cards', 'truth', 'codex', 'yishou']) await A('异兽志·' + t, `void BZ.debug.openBook(${JSON.stringify(t)})`);
  await A('已收集', `void BZ.debug.openCollected()`);
  for (const t of ['save', 'load', 'log', 'replay']) await A('菜单·' + t, `void BZ.debug.openMenu(${JSON.stringify(t)})`);
  await A('菜单·确认框', `(()=>{ BZ.debug.openMenu('save'); setTimeout(()=>document.querySelector('.gm-side [data-t=restart]').click(),200) })()`, 900);
  await A('设置', `BZ.debug.openSettings()`);
  await A('问笔', `BZ.debug.openPen()`);
  await A('对谈·豆子', `BZ.debug.talk('douzi', true)`, 1500);
  await A('对质·绥娘', `void BZ.debug.crossExam('suiniang')`, 1500);
  await A('真相拼图', `void BZ.debug.truthBoard('douzi')`);
  await A('补线清单', `(()=>{ BZ.debug.S.retry=1; BZ.debug.openRetry(); })()`);
  await ev(`BZ.debug.S.retry=0`);
  await A('获得物品', `void BZ.debug.itemGet('《山海辨妖录》','书','<b>本卷</b>：被神逸水洗空的那一页。把字卡<b>拖进</b>空格，写出它的形貌。<br><b>残卷</b>：《山海经》残页，可资比对。')`);
  await A('选择框', `void BZ.debug.choice('天还没亮。现在就召集众人，当面呼名吗？', [{t:'现在就去', s:'不耗时辰'}, {t:'再等等'}])`);
  await A('图鉴页', `void BZ.debug.openCodexPage('paoxiao', {rec:'卷一 · 丘下村。'})`);
  await A('结局卡', `BZ.debug.endCard('卷一 · 冤名','被写下，就是被定义。','重读此卷，看清了，再落笔。')`);
  await A('神喻卷', `void BZ.debug.playOracle(BZ.debug.oracleTarget())`, 5000);
  await A('副录·九尾狐', `void BZ.debug.fuluPage()`, 1200);
  await A('提示·合成', `BZ.debug.lunFlash('铜牌','不眨眼','披皮','真铜生死在矿底；回来的那个——它戴着铜生的脸。')`, 1500);
  await A('提示·真相', `BZ.debug.truthPing('pipi')`, 900);
  await A('提示·逸兽', `void BZ.debug.meme('gugu','答应好的事，到时候总不来。')`, 900);
  await ev(`document.querySelectorAll('.memepop, .lunflash, .truthping').forEach(e=>e.remove())`);
  // 小游戏：一个一个开起来量，量完直接收掉
  const MINIS = { rub: '{}', moonstone: '{}', jigsaw: "{firstTime:true,text:'铜穴有兽'}", soot: '{firstTime:true}', idiom: '{firstTime:true}', yarrow: '{}', untangle: '{firstTime:true}',
    chase: '{}', breath: '{}', listen: '{}', trace: "{text:'狍鸮'}", call: "{name:'狍鸮',beast:true}",
    lamp: "{bg:'scenes/weave.svg',title:'提 灯 照 屋',sub:'照见可疑之物就点它',radius:170,items:[{id:'hair',rect:[600,300,200,160],label:'织机'}],exitLabel:'放下油灯'}" };
  for (const [m, o] of Object.entries(MINIS)) {
    await closeAll();
    await ev(`void BZ.Mini.${m}(${o})`); await sleep(1600);
    await ev(`(()=>{const g=document.querySelector('.mini .mini-tip, .mini-guide button, .mini .guide button'); })()`);
    const r = JSON.parse(await ev(`__audit(${JSON.stringify('小游戏·' + m)})`));
    log(r.n ? '✗' : '✓', '小游戏·' + m, r.n ? '\n    ' + r.out.join('\n    ') : '');
    if (r.n) await shot('mini_' + m);
    await ev(`(async()=>{ try{ BZ.Mini._active && BZ.Mini._active.solve(); }catch(e){} await new Promise(r=>setTimeout(r,1500)); for(let k=0;k<8;k++){ const b=document.querySelector('.mini button.btn, .mini .btn'); if(!b) break; b.click(); await new Promise(r=>setTimeout(r,400)); } document.querySelectorAll('.mini').forEach(e=>e.remove()); BZ.Mini._active=null; })()`);
    await sleep(800);
  }
  // 公审（右边一栏字卡）
  await closeAll();
  await ev(`void BZ.debug.debate()`); await sleep(1800);
  { const r = JSON.parse(await ev(`__audit('公审')`)); log(r.n ? '✗' : '✓', '公审', r.n ? '\n    ' + r.out.join('\n    ') : ''); if (r.n) await shot('debate'); }
  await ev(`document.querySelectorAll('#layer > *').forEach(e=>e.remove())`);
  // 过场控制条
  await ev(`void BZ.Cine.play('prologue', document.getElementById('stage'))`); await sleep(2500);
  await ev(`(()=>{const c=document.querySelector('.cine'); c && c.classList.add('ctl')})()`); await sleep(400);
  { const r = JSON.parse(await ev(`(()=>{ const c=document.querySelector('.cine'); const st=document.getElementById('stage').getBoundingClientRect(); const bad=[...c.querySelectorAll('.cn-ctl *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>2 && (r.left<st.left-2||r.right>st.right+2||r.bottom>st.bottom+2)}).map(e=>e.className||e.tagName); return JSON.stringify({n:bad.length,out:bad}) })()`)); log(r.n ? '✗' : '✓', '过场控制条', r.n ? r.out.join(', ') : ''); }
  await ev(`(()=>{const b=document.querySelector('.cc-skip'); b&&b.click()})()`); await sleep(1500);
  // 封面
  await ev(`localStorage.setItem('baize_save', JSON.stringify({v:2,at:Date.now(),S:Object.assign({}, BZ.debug.S, {busy:false})}))`);
  await ev(`BZ.debug.titleScreen()`); await sleep(1500);
  { const r = JSON.parse(await ev(`__audit('封面')`)); log(r.n ? '✗' : '✓', '封面', r.n ? '\n    ' + r.out.join('\n    ') : ''); if (r.n) await shot('cover'); }
}
