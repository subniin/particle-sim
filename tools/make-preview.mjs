// out/preview.mp4 (18초, 60fps)와 out/look.jpg를 한 장씩 계산해 만든다. 인자: 구간 번호(0,1,2) | look | join
import { open, ROOT } from './cdp.mjs'; import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const W = path.join(ROOT, '.work', 'pv'); mkdirSync(W, { recursive: true }); mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const arg = process.argv[2];
const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const hide = c => c.ev(`S.hold=true;document.getElementById('panel').hidden=true;document.getElementById('g').style.display='none'`);
const paint = c => c.ev(`render();new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
if (!arg) {
  await Promise.all(['0', '1', '2', 'look'].map(a => new Promise((r, x) => spawn(process.execPath, [fileURLToPath(import.meta.url), a], { stdio: 'inherit' }).on('exit', k => k ? x(new Error('구간 ' + a)) : r()))));
  ff([0, 1, 2].flatMap(i => ['-i', `${W}/${i}.mp4`]).concat(['-filter_complex', '[0][1][2]concat=n=3:v=1', '-c:v', 'libx264', '-crf', '27', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(ROOT, 'out/preview.mp4')]));
} else if (arg === 'look') {
  const c = await open(); await hide(c); let n = 0;
  for (const [p, ts] of [[0, [0, 1.3, 3.2]], [1, [2.6, 4.4, 7.5]], [2, [6.6, 8.4, 11]]]) {
    await c.ev(`usePreset(${p});S.w=[0,1,2].map(i=>+(i===S.color));restart(0)`);
    for (const t of ts) { await c.ev(`(async()=>{while(S.t<${t})step(1/60);await dev.queue.onSubmittedWorkDone()})()`); await paint(c); writeFileSync(`${W}/k${n++}.jpg`, await c.shot()); }
  }
  await c.close(); ff(['-i', `${W}/k%d.jpg`, '-frames:v', '1', '-vf', 'scale=1280:-1,tile=3x3:padding=8', '-q:v', '2', path.join(ROOT, 'out/look.jpg')]);
} else {
  const i = +arg, c = await open(); await hide(c);
  // 구간마다 시작 시각, 길이(초). 마지막 구간의 후반은 진짜 마우스로 축을 끈다
  const [t0, len] = [[0, 5], [1.6, 5.5], [5.2, 7.5]][i];
  await c.ev(`usePreset(${i});S.w=[0,1,2].map(i=>+(i===S.color));restart(${t0})`);
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', `${W}/${i}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let grab;
  for (let f = 0; f < len * 60; f++) {
    if (i === 2 && f === 170) { await c.ev(`document.getElementById('g').style.display='';wake=()=>{};clearTimeout(idle);document.getElementById('g').classList.remove('idle')`); await paint(c); grab = await c.ev(`[+document.getElementById('ha').getAttribute('cx'),+document.getElementById('ha').getAttribute('cy')]`); await c.mouse('mousePressed', ...grab); }
    if (grab && f > 190 && f <= 400) { const k = (f - 190) / 210, s = k * k * (3 - 2 * k), a = s * 4.2; await c.mouse('mouseMoved', grab[0] - 250 * Math.sin(a) * s, grab[1] - 190 * Math.sin(a * .75) * s); }
    if (grab && f === 401) await c.mouse('mouseReleased', ...grab);
    if (f || i) await c.ev(`(async()=>{${f < 24 && i === 0 ? '' : 'step(1/60);'}await dev.queue.onSubmittedWorkDone()})()`);
    await paint(c); if (!enc.stdin.write(await c.shot())) await new Promise(r => enc.stdin.once('drain', r));
  }
  enc.stdin.end(); await new Promise(r => enc.on('exit', r)); console.log(i, c.logs.filter(l => !l.includes('powerPreference'))); await c.close();
}
