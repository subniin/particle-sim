// 빛을 끈 것(위)과 켠 것(아래)을 나란히 붙여 out/light.jpg로 남긴다: 영상 속 모습 4장면, 모양 1~5, 블랙홀 색 3가지
import { open, ROOT } from './cdp.mjs'; import { mkdirSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
const W = path.join(ROOT, '.work', 'lt'); mkdirSync(W, { recursive: true });
const c = await open({ w: 1000, h: 750 }); await c.ev(`S.hold=true;document.getElementById('panel').hidden=true;document.getElementById('g').style.display='none'`);
let n = 0; const file = (row, col) => `${W}/${String(row * 4 + col).padStart(2, '0')}.jpg`;
const show = async () => { for (const on of [0, 1]) { await c.ev(`S.light=S.bloom=${on};render();new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`); writeFileSync(file((n >> 2) * 2 + on, n & 3), await c.shot()); } n++; };
for (const [p, t] of [[0, 2], [1, 3.6], [2, 8.6], [2, 11]]) { await c.ev(`usePreset(${p});S.w=[0,1,2].map(i=>+(i===S.color));restart(${t})`); await show(); }
for (const [s, k] of [[1, 1], [2, 0], [3, 2], [4, 1], [5, 0], [6, 1], [6, 0], [6, 2]]) { await c.ev(`usePreset(0);S.color=${k};S.w=[0,1,2].map(i=>+(i===S.color));setShape(${s});for(let i=0;i<660;i++)advance(1/60)`); await show(); }
console.log(c.logs.filter(l => !l.includes('powerPreference'))); await c.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${W}/%02d.jpg`, '-frames:v', '1', '-vf', 'scale=640:-1,tile=4x6', '-q:v', '3', path.join(ROOT, 'out/light.jpg')]);
