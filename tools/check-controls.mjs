// 진짜 마우스 입력으로 모든 조작을 확인하고, 저장된 PNG와 영상을 남긴다. 인자: 내려받을 폴더
import { open, sleep } from './cdp.mjs'; import { mkdirSync, readdirSync } from 'node:fs'; import path from 'node:path';
const dl = path.resolve(process.argv[2] || '.work/dl'); mkdirSync(dl, { recursive: true });
const c = await open({ w: 1280, h: 720 }); let bad = 0;
await c.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
const T = (n, v, x = '') => { console.log(v ? 'OK ' : 'BAD', n, x); if (!v) bad++; };
const J = x => c.ev(`JSON.parse(JSON.stringify(${x}))`), at = id => c.ev(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
const click = async id => { const [x, y] = await at(id); await c.mouse('mousePressed', x, y); await c.mouse('mouseReleased', x, y); await sleep(120); };
const pull = async (x, y, dx, dy) => { await c.mouse('mousePressed', x, y); for (let i = 1; i <= 8; i++) await c.mouse('mouseMoved', x + dx * i / 8, y + dy * i / 8); await c.mouse('mouseReleased', x + dx, y + dy); await sleep(80); };
let a = await J('S'); await pull(200, 600, 120, -60); let b = await J('S'); T('드래그 시점 회전', a.yaw !== b.yaw && a.pitch !== b.pitch && !b.manual);
await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: 500, deltaX: 0, deltaY: -300 }); await sleep(100); T('휠 확대', (await J('S')).dist < b.dist);
let p = await at('ha'); a = await J('S'); await pull(...p, -70, 90); b = await J('S'); let q = await at('ha');
T('축 끌기', b.manual && a.axis.some((v, i) => Math.abs(v - b.axis[i]) > .05)); T('축 손잡이가 마우스를 따라감', Math.hypot(q[0] - p[0] + 70, q[1] - p[1] - 90) < 6, JSON.stringify([p, q]));
p = await at('hc'); await pull(...p, 90, 40); q = await at('hc'); b = await J('S'); T('중심 끌기', Math.hypot(...b.center) > .2 && Math.hypot(q[0] - p[0] - 90, q[1] - p[1] - 40) < 3);
await click('pause'); a = await J('S.t'); await sleep(300); T('멈춤', a === await J('S.t')); await click('pause'); await sleep(300); T('계속', a < await J('S.t'));
const rate = async () => { const [t, w] = await c.ev('[S.t,performance.now()]'); await sleep(1000); const [u, v] = await c.ev('[S.t,performance.now()]'); return (u - t) / (v - w) * 1000; };
const f = await rate(); await click('slow'); const s = await rate(); T('느리게 (1/4)', Math.abs(s / f - .25) < .06, f.toFixed(2) + ' → ' + s.toFixed(2)); await click('slow');
await click('restart'); T('처음부터', (await J('S.t')) < .6);
for (const k of ['vortex', 'pull', 'turb', 'size']) { const [x, y] = await at(k); const o = await J('S.' + k); await c.mouse('mousePressed', x + 35, y); await c.mouse('mouseReleased', x + 35, y); await sleep(50); const n = await J('S.' + k); T('조절 ' + k, n !== o, o + ' → ' + n); }
for (const [k, v] of [['count', '1000000'], ['color', '2']]) await c.ev(`(()=>{const e=document.getElementById('${k}');e.value='${v}';e.dispatchEvent(new Event('change'))})()`);
await sleep(400); T('입자 수 100만', (await J('S.count')) === 1e6 && (await c.ev('bufs[0].size')) === 16e6); T('색', (await J('S.w'))[2] > .5);
await c.ev(`(()=>{const e=document.getElementById('count');e.value='300000';e.dispatchEvent(new Event('change'))})()`);
for (let i = 0; i < 3; i++) { await c.ev(`document.getElementById('presets').children[${i}].click()`); await sleep(700); const s = await J('S'); T('프리셋 ' + (i + 1), s.preset === i && s.color === i && !s.manual && s.center.every(v => v === 0)); }
await c.ev(`usePreset(2)`); await sleep(2000); // 붉은 고리: 두 손잡이가 겹치지 않고 따로 잡히는지
p = await at('hc'); a = await J('S'); await pull(...p, 60, 30); b = await J('S'); T('프리셋 3 중심 끌기', Math.hypot(...b.center) > .1 && a.t > 7);
p = await at('ha'); a = await J('S'); await pull(...p, 70, -60); b = await J('S'); T('프리셋 3 축 끌기', a.center.every((v, i) => v === b.center[i]) && a.axis.some((v, i) => Math.abs(v - b.axis[i]) > .05));
await click('hide'); T('숨기기', await c.ev(`getComputedStyle(document.getElementById('panel')).display==='none'`)); await click('show'); T('다시 열기', await c.ev(`getComputedStyle(document.getElementById('panel')).display!=='none'`));
await c.send('Emulation.setDeviceMetricsOverride', { width: 1601, height: 853, deviceScaleFactor: 1, mobile: false }); await sleep(300); // 홀수 크기 창에서도 녹화되는지
await click('png'); await click('rec'); await sleep(4000); T('녹화 중 표시', (await c.ev(`document.getElementById('rec').textContent`)).includes('녹화 끝')); await click('rec'); await sleep(1500);
const files = readdirSync(dl); T('파일 저장', files.some(f => f.endsWith('.png')) && files.some(f => /\.(mp4|webm)$/.test(f)), files.join(', '));
await c.send('Emulation.setDeviceMetricsOverride', { width: 700, height: 420, deviceScaleFactor: 1, mobile: false }); await sleep(300); T('창 크기 변경', (await c.ev('canvas.width+"x"+canvas.height')) === '700x420');
const l = c.logs.filter(l => !l.includes('powerPreference')); T('콘솔 오류 없음', !l.length, l.slice(0, 3).join(' | '));
await c.close();
// 실패 안내: 창을 새로 열어 장치 없음, WebGPU 없음, 장치 끊김을 차례로 흉내 낸다
const d = await open({ w: 1280, h: 720, args: ['--disable-features=WebGPUService', '--disable-blink-features=WebGPU'] });
await d.ev(`(()=>{Object.defineProperty(Navigator.prototype,'gpu',{get:()=>undefined,configurable:true});return init()})()`); T('WebGPU 없음 안내', await d.ev(`!document.getElementById('msg').hidden && document.getElementById('msg').textContent.includes('WebGPU가 없거나')`)); 
await d.ev(`(()=>{Object.defineProperty(Navigator.prototype,'gpu',{get:()=>({requestAdapter:async()=>null}),configurable:true});return init()})()`); T('그래픽 장치 없음 안내', await d.ev(`document.getElementById('msg').textContent.includes('찾지 못했습니다')`));
await d.ev('dev.destroy()'); await sleep(300); T('장치 끊김 안내', await d.ev(`document.getElementById('msg').textContent.includes('끊겼습니다')`)); await d.close();
process.exit(bad ? 1 : 0);
