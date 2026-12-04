// 录一整局给人看：标题 → 开卷 → 序章（完整放）→ 主线（同 full.mjs，按 PACE 节奏）→ 正名结局 → 收束动画
// PACE=1 REC=/tmp/rec node tools/cdp.mjs "http://localhost:8766/index.html?nosave=1" ./tools/test/playthrough.mjs /tmp/rec/shots
// 然后：python3 tools/rec_mix.py /tmp/rec 输出.mp4
import { mk } from './lib.mjs';
import { run as full } from './full.mjs';
const PLACE = { '猎屋': '猎屋：石伯', '溪边': '溪边：阿蘅', '南坡': '南坡织屋：绥娘', '祠堂': '祠堂', '铜匠': '铜匠铺：老冶、铜生', '铜矿': '铜矿口', '丘下村': '回到丘下村' };
export async function run(ctx) {
  const { ev, sleep, mark, log } = ctx;
  const { pump } = mk({ ev, sleep });
  mark('卷首');
  await sleep(3500);
  await ev(`document.querySelector('.title-menu .start').click()`);
  mark('序章：神逸水');
  for (let k = 0; k < 400; k++) {
    await pump(40, 1500);
    if (await ev(`!!(BZ.World && BZ.World.active) && !document.querySelector('.cine') && !BZ.debug.S.busy && !BZ.debug.S.inPrologue`)) break;
  }
  mark('丘下村');
  const seen = new Set();
  await full(Object.assign({}, ctx, {
    log: (...a) => {
      if (a[0] === 'goto') { const n = PLACE[a[1]] || a[1]; if (!seen.has(n)) { seen.add(n); mark(n); } else mark(n + '（再访）'); }
      log(...a);
    },
  }));
  mark('结局');
  for (let k = 0; k < 60 && !(await ev(`!!document.querySelector('.endcard')`)); k++) await pump(20, 1500);
  await sleep(6000);
}
