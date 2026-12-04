"""把 cdp.mjs REC 录下的画面帧和声音事件合成一个带声音、带章节的 mp4。
用法：python3 tools/rec_mix.py <REC 目录> <输出.mp4>
需要 numpy 和系统 ffmpeg（含 libx264）。
声音按事件重建：配音/音效（Web Audio 片段，记了开始/停止）+ 配乐（每 0.1 秒记一次播放位置和音量，淡入淡出、压低都在里面）。
小游戏里现场合成的声音（振荡器、噪声）录不到。"""
import json, os, subprocess, sys, urllib.parse
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rec, out = sys.argv[1], sys.argv[2]
frames = json.load(open(f'{rec}/frames.json'))
marks = json.load(open(f'{rec}/marks.json'))
alog = json.load(open(f'{rec}/audio.json'))
t0, t1 = frames[0][0], frames[-1][0] + 0.5
n = int((t1 - t0) * SR) + SR
mix = np.zeros(n, np.float32)

cache = {}
def load(url):
    path = urllib.parse.unquote(urllib.parse.urlparse(url).path).lstrip('/')
    path = os.path.join(ROOT, path)
    if path not in cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
        cache[path] = np.frombuffer(raw, np.float32)
    return cache[path]

def level(url):
    if '/voice/' in url: return 1.0
    # 音效：和 js/audio.js 里各自的音量一致（直连输出，不过总线）
    return {'sfx_gong_big': .52, 'sfx_gong_small': .42, 'sfx_clap': .36, 'sfx_cry': .16}.get(url.split('/')[-1].split('.')[0], .4)

# 配音、音效
starts, stops = {}, {}
for e in alog.get('src', []):
    if 'stop' in e: stops.setdefault(e['id'], e['stop'])
    else: starts[e['id']] = e
vstarts = sorted(e['t'] for e in starts.values() if '/voice/' in e['u'])
for i, e in starts.items():
    a = load(e['u'])
    s = int((e['t'] - t0) * SR)
    seg = a[int(e.get('off', 0) * SR):]
    if i in stops: seg = seg[:max(0, int((stops[i] - e['t']) * SR))]
    if s < 0: seg = seg[-s:]; s = 0
    seg = seg[:max(0, n - s)].copy()
    fade = min(len(seg), int(0.03 * SR))          # 停止时有 25ms 渐弱
    if i in stops and fade: seg[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    if '/voice/' not in e['u']:        # 游戏里：有人开口，还在响的音效 0.3 秒内压到 18%
        vt = next((v for v in vstarts if e['t'] < v < e['t'] + len(seg) / SR), None)
        if vt is not None:
            k0 = int((vt - e['t']) * SR); k1 = min(len(seg), k0 + int(0.3 * SR))
            seg[k0:k1] *= np.linspace(1, 0.18, k1 - k0, dtype=np.float32); seg[k1:] *= 0.18
    mix[s:s + len(seg)] += seg * level(e['u'])

# 配乐：相邻两次采样之间，从文件里按播放位置取出这一小段，音量线性过渡
el = alog.get('el', [])
for k, (t, u, ct, vol) in enumerate(el):
    nxt = next((x for x in el[k + 1:k + 4] if x[1] == u), None)
    dur = min(0.25, nxt[0] - t) if nxt and nxt[0] - t < 0.3 else 0.1
    v1 = nxt[3] if nxt and nxt[0] - t < 0.3 else vol
    a = load(u); L = len(a)
    if not L: continue
    m = int(dur * SR); s = int((t - t0) * SR)
    if s < 0 or s + m > n: continue
    idx = (int(ct * SR) + np.arange(m)) % L
    mix[s:s + m] += a[idx] * np.linspace(vol, v1, m, dtype=np.float32)

pk = float(np.abs(mix).max()) or 1
if pk > 0.95: mix *= 0.95 / pk
pcm = (mix * 32767).astype('<i2')
wav = f'{rec}/mix.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', wav], input=pcm.tobytes(), check=True)

# 画面：帧只在画面变化时才有，按时间戳给每帧定时长
lst = f'{rec}/frames.txt'
with open(lst, 'w') as f:
    for k, (t, p) in enumerate(frames):
        d = (frames[k + 1][0] - t) if k + 1 < len(frames) else 0.5
        f.write(f"file '{p}'\nduration {max(0.001, d):.4f}\n")
    f.write(f"file '{frames[-1][1]}'\n")

# 章节
meta = f'{rec}/chapters.txt'
ms = [(max(0, int((t - t0) * 1000)), lab) for t, lab in marks if t - t0 < t1 - t0]
ms = [m for k, m in enumerate(ms) if k + 1 >= len(ms) or ms[k + 1][0] > m[0]]
with open(meta, 'w') as f:
    f.write(';FFMETADATA1\ntitle=山海异兽志 · 卷一 全流程实录\n')
    for k, (st, lab) in enumerate(ms):
        en = ms[k + 1][0] if k + 1 < len(ms) else int((t1 - t0) * 1000)
        f.write(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={st}\nEND={en}\ntitle={lab}\n')
with open(f'{rec}/章节.txt', 'w') as f:
    for st, lab in ms: f.write(f'{st // 60000:02d}:{st // 1000 % 60:02d}  {lab}\n')

subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-i', wav, '-i', meta, '-map', '0:v', '-map', '1:a', '-map_metadata', '2', '-map_chapters', '2',
                '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', out], check=True)
print('视频', out, f'{(t1 - t0) / 60:.1f} 分钟', f'{os.path.getsize(out) / 1e6:.0f} MB')
print(open(f'{rec}/章节.txt').read())
