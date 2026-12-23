// out/preview.mp4 (약 30초, 60fps)와 out/look.jpg를 한 장씩 계산해 만든다. 인자: 없음 = 전부, 구간 번호(0~4) | look
import { open, ROOT } from './cdp.mjs'; import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const W = path.join(ROOT, '.work', 'pv'); mkdirSync(W, { recursive: true }); mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const arg = process.argv[2];
const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const hide = c => c.ev(`S.hold=true;document.getElementById('panel').hidden=true;document.getElementById('g').style.display='none'`);
const paint = c => c.ev(`render();new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
if (!arg) {
  await Promise.all(['0', '1', '2', '3', '4', 'look'].map(a => new Promise((r, x) => spawn(process.execPath, [fileURLToPath(import.meta.url), a], { stdio: 'inherit' }).on('exit', k => k ? x(new Error('구간 ' + a)) : r()))));
  ff([0, 1, 2, 3, 4].flatMap(i => ['-i', `${W}/${i}.mp4`]).concat(['-filter_complex', '[0][1][2][3][4]concat=n=5:v=1', '-c:v', 'libx264', '-crf', '29', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(ROOT, 'out/preview.mp4')]));
} else if (arg === 'look') {
  const c = await open(); await hide(c); let n = 0;
  for (const [p, ts] of [[0, [0, 1.3, 3.2]], [1, [2.6, 4.4, 7.5]], [2, [6.6, 8.4, 11]]]) {
    await c.ev(`usePreset(${p});S.w=[0,1,2].map(i=>+(i===S.color));restart(0)`);
    for (const t of ts) { await c.ev(`(async()=>{while(S.t<${t})step(1/60);await dev.queue.onSubmittedWorkDone()})()`); await paint(c); writeFileSync(`${W}/k${n++}.jpg`, await c.shot()); }
  }
  for (const [sh, col] of [[1, 1], [2, 0], [3, 2], [4, 1], [5, 0], [6, 1]]) { // 아래 두 줄: 모양 여섯 가지
    await c.ev(`usePreset(0);S.color=${col};S.w=[0,1,2].map(i=>+(i===S.color));setShape(${sh});for(let k=0;k<720;k++)advance(1/60)`); await paint(c); writeFileSync(`${W}/k${n++}.jpg`, await c.shot());
  }
  await c.close(); ff(['-i', `${W}/k%d.jpg`, '-frames:v', '1', '-vf', 'scale=1280:-1,tile=3x5:padding=8', '-q:v', '2', path.join(ROOT, 'out/look.jpg')]);
} else {
  const i = +arg, c = await open(); await hide(c);
  await c.ev(`document.getElementById('g').style.display='';wake=()=>{};clearTimeout(idle);document.getElementById('gc').style.display='none'`);
  // 장면: [프리셋, 시작 시각, 길이(초), 그 뒤 이어서 바꿀 모양과 색]. 0~2 영상 속 모습(2에서 오른쪽 끌기로 축을 기울인다), 3~4 모양이 이어지며 바뀌는 모습. 1은 빛을 끈 채 시작해 서서히 켠다
  const [pr, t0, len, seq] = [[0, 0, 3.1, []], [1, 1.8, 3.5, []], [2, 6, 4.4, []], [0, 3, .6, [[1, 1, 2.9], [2, 0, 3.8]]], [2, 8, .4, [[3, 2, 2.3], [4, 1, 2.3], [5, 0, 2.3], [6, 1, 4.2]]]][i];
  await c.ev(`usePreset(${pr});S.w=[0,1,2].map(i=>+(i===S.color));restart(${t0})`);
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', `${W}/${i}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const shoot = async () => { await paint(c); if (!enc.stdin.write(await c.shot())) await new Promise(r => enc.stdin.once('drain', r)); };
  const roll = async (sec, each) => { for (let f = 0; f < sec * 60; f++) { await each?.(f); await c.ev(`(async()=>{advance(1/60);await dev.queue.onSubmittedWorkDone()})()`); await shoot(); } };
  const R = { button: 'right', buttons: 2 };
  const tilt = (from, n, x, y, dx, dy) => async f => { const k = f - from; if (k === 0) await c.mouse('mousePressed', x, y, R); if (k > 0 && k <= n) { const s = k / n, e = s * s * (3 - 2 * s); await c.mouse('mouseMoved', x + dx * e, y + dy * e, R); } if (k === n + 12) await c.mouse('mouseReleased', x + dx, y + dy, { button: 'right', buttons: 0 }); };
  await roll(len, i === 2 ? tilt(90, 150, 700, 620, 330, -60) : i === 1 ? f => c.ev(`S.light=S.bloom=${Math.min(1, Math.max(0, (f - 45) / 60))}`) : null);
  for (const [sh, col, sec] of seq) { await c.ev(`S.color=${col};setShape(${sh})`); await roll(sec, sh === 2 ? tilt(135, 80, 900, 500, 110, 0) : null); }
  enc.stdin.end(); await new Promise(r => enc.on('exit', r)); console.log(i, c.logs.filter(l => !l.includes('powerPreference'))); await c.close();
}
