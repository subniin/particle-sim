// 진짜 마우스 입력으로 모든 조작을 확인하고, 저장된 PNG와 영상을 남긴다. 인자: 내려받을 폴더
import { open, sleep } from './cdp.mjs'; import { mkdirSync, readdirSync } from 'node:fs'; import path from 'node:path';
const dl = path.resolve(process.argv[2] || '.work/dl'); mkdirSync(dl, { recursive: true });
const c = await open({ w: 1280, h: 720 }); let bad = 0;
await c.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
const T = (n, v, x = '') => { console.log(v ? 'OK ' : 'BAD', n, x); if (!v) bad++; };
const J = x => c.ev(`JSON.parse(JSON.stringify(${x}))`), at = id => c.ev(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
const click = async id => { const [x, y] = await at(id); await c.mouse('mousePressed', x, y); await c.mouse('mouseReleased', x, y); await sleep(120); };
const pull = async (x, y, dx, dy) => { await c.mouse('mousePressed', x, y); for (let i = 1; i <= 8; i++) await c.mouse('mouseMoved', x + dx * i / 8, y + dy * i / 8); await c.mouse('mouseReleased', x + dx, y + dy); await sleep(80); };
let a = await J('S'); await pull(200, 600, 120, -60); let b = await J('S'); T('왼쪽 끌기 시점 회전', a.yaw !== b.yaw && a.pitch !== b.pitch && !b.manual);
await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: 500, deltaX: 0, deltaY: -300 }); await sleep(100); T('휠 확대', (await J('S')).dist < b.dist);
// 오른쪽 끌기: 여러 시점과 축(뒤를 향한 축 포함)에서 축이 화면에서 끄는 쪽으로 기우는지
const pullR = async (x, y, dx, dy, mid) => { const o = { button: 'right', buttons: 2 }; await c.mouse('mousePressed', x, y, o); for (let i = 1; i <= 8; i++) await c.mouse('mouseMoved', x + dx * i / 8, y + dy * i / 8, o); if (mid) await mid(); await c.mouse('mouseReleased', x + dx, y + dy, { button: 'right', buttons: 0 }); await sleep(60); };
await c.ev(`window.menus=0;addEventListener('contextmenu',e=>{if(!e.defaultPrevented)menus++})`);
let p, q, wrong = [];
for (const [yaw, pitch] of [[.45, 1], [2.5, .2], [-1.7, -.8], [4, 1.5]]) for (const ax of ['[0,1,0]', '[.6,-.7,.3]', 'camera().f.map(v=>-v)']) for (const [dx, dy] of [[70, 0], [-70, 0], [0, 70], [0, -70], [50, -50]]) {
  await c.ev(`S.camTo=null;S.yaw=${yaw};S.pitch=${pitch};S.manual=true;S.axis=norm(${ax})`); const A = await J('S.axis'); await pullR(300, 400, dx, dy); const B = await J('S.axis');
  // 끄는 방향 성분이 늘어야 한다. 이미 그 방향으로 다 누워 있으면 제자리여도 된다
  const [u0, u1] = await c.ev(`(()=>{const k=camera(),d=norm(add(k.r.map(v=>v*${dx}),k.up,${-dy}));return [dot(${JSON.stringify(A)},d),dot(${JSON.stringify(B)},d)]})()`);
  if (!(u1 > u0 + .02 || u0 > .97)) wrong.push([yaw, pitch, ax, dx, dy, u0.toFixed(2), u1.toFixed(2)].join(' '));
}
T('오른쪽 끌기 방향 (시점 4 × 축 3 × 방향 5)', !wrong.length, wrong.slice(0, 4).join(' | '));
const lineOn = () => c.ev(`+getComputedStyle(document.getElementById('ga')).opacity`); let on = 0;
await pullR(300, 400, 40, 40, async () => { await sleep(500); on = await lineOn(); }); await sleep(500); T('끄는 동안만 축 선이 보임', on > .9 && (await lineOn()) < .1);
T('오른쪽 클릭 메뉴 막음', (await c.ev('menus')) === 0);
a = await J('S'); await pullR(300, 400, 60, 0); b = await J('S'); T('오른쪽 끌기는 시점을 안 바꿈', a.yaw === b.yaw && a.pitch === b.pitch && b.manual);
await c.ev('usePreset(0)');
p = await at('hc'); await pull(...p, 90, 40); q = await at('hc'); b = await J('S'); T('중심 끌기', Math.hypot(...b.center) > .2 && Math.hypot(q[0] - p[0] - 90, q[1] - p[1] - 40) < 3);
await click('pause'); a = await J('S.t'); await sleep(300); T('멈춤', a === await J('S.t')); await click('pause'); await sleep(300); T('계속', a < await J('S.t'));
const rate = async () => { const [t, w] = await c.ev('[S.t,performance.now()]'); await sleep(1000); const [u, v] = await c.ev('[S.t,performance.now()]'); return (u - t) / (v - w) * 1000; };
const f = await rate(); await click('slow'); const s = await rate(); T('느리게 (1/4)', Math.abs(s / f - .25) < .06, f.toFixed(2) + ' → ' + s.toFixed(2)); await click('slow');
await click('restart'); T('처음부터', (await J('S.t')) < .6);
for (const k of ['vortex', 'pull', 'turb', 'size', 'light', 'bloom']) { const [x, y] = await at(k); const o = await J('S.' + k); await c.mouse('mousePressed', x + 35, y); await c.mouse('mouseReleased', x + 35, y); await sleep(50); const n = await J('S.' + k); T('조절 ' + k, n !== o, o + ' → ' + n); }
// 빛 세기, 번짐을 왼쪽 끝(0)까지 끌면 꺼지고, 켠 그림과 실제로 다른지
const look = () => c.ev(`(async()=>{S.hold=true;render();const g=new OffscreenCanvas(320,180).getContext('2d');g.drawImage(canvas,0,0,320,180);S.hold=false;return [...g.getImageData(0,0,320,180).data]})()`);
const gap = (A, B) => A.reduce((s, v, i) => s + Math.abs(v - B[i]), 0) / A.length;
await c.ev(`S.paused=true;S.light=S.bloom=1`); await sleep(100); const lit = await look(); T('멈춘 그림은 그대로', gap(lit, await look()) === 0);
for (const k of ['bloom', 'light']) { const [x, y] = await at(k); await c.mouse('mousePressed', x, y); for (const d of [40, 80, 160]) await c.mouse('mouseMoved', x - d, y); await c.mouse('mouseReleased', x - 160, y); await sleep(80); const g = gap(lit, await look()); T(k + ' 0이면 꺼짐', (await J('S.' + k)) === 0 && g > .05, '그림 차이 ' + g.toFixed(2)); }
await c.ev(`S.paused=false;S.light=S.bloom=1`);
for (const [k, v] of [['count', '1000000'], ['color', '2']]) await c.ev(`(()=>{const e=document.getElementById('${k}');e.value='${v}';e.dispatchEvent(new Event('change'))})()`);
await sleep(400); T('입자 수 100만', (await J('S.count')) === 1e6 && (await c.ev('bufs[0].size')) === 16e6); T('색', (await J('S.w'))[2] > .5);
await c.ev(`(()=>{const e=document.getElementById('count');e.value='300000';e.dispatchEvent(new Event('change'))})()`);
for (let i = 0; i < 3; i++) { await c.ev(`document.getElementById('presets').children[${i}].click()`); await sleep(700); const s = await J('S'); T('프리셋 ' + (i + 1), s.preset === i && s.color === i && !s.manual && s.center.every(v => v === 0)); }
// 모양 바꾸기: 바꾼 뒤 0.1초 동안 입자가 튀지 않는지(자리 이동 중앙값), 색은 그대로인지, 돌아오는지
await c.ev(`window.pos=async()=>{const n=S.count,b=dev.createBuffer({size:n*16,usage:9}),e=dev.createCommandEncoder();e.copyBufferToBuffer(bufs[0],0,b,0,n*16);dev.queue.submit([e.finish()]);await b.mapAsync(1);const a=new Float32Array(b.getMappedRange()).slice();b.destroy();return a}`);
for (const i of [1, 2, 3, 4, 5, 6, 0]) {
  const mv = await c.ev(`(async()=>{S.hold=true;const c0=S.color,A=await pos();document.getElementById('shapes').children[${i}].click();for(let k=0;k<6;k++)advance(1/60);const B=await pos(),d=[];for(let j=0;j<A.length;j+=4)d.push(Math.hypot(A[j]-B[j],A[j+1]-B[j+1],A[j+2]-B[j+2]));d.sort((x,y)=>x-y);S.hold=false;return [d[d.length>>1],d[d.length*.9|0],S.shape,S.color===c0]})()`);
  await sleep(1500); T('모양 ' + i + '로 이어짐', mv[0] < .25 && mv[1] < .4 && mv[2] === i && mv[3], '0.1초 이동 중앙 ' + mv[0].toFixed(3) + ', 90% ' + mv[1].toFixed(3));
}
await click('hide'); T('숨기기', await c.ev(`getComputedStyle(document.getElementById('panel')).display==='none'`)); await click('show'); T('다시 열기', await c.ev(`getComputedStyle(document.getElementById('panel')).display!=='none'`));
await c.send('Emulation.setDeviceMetricsOverride', { width: 1601, height: 853, deviceScaleFactor: 1, mobile: false }); await sleep(300); // 홀수 크기 창에서도 녹화되는지
await click('png'); await click('rec'); await sleep(4000); T('녹화 중 표시', (await c.ev(`document.getElementById('rec').textContent`)).includes('녹화 끝')); await click('rec'); await sleep(1500);
const files = readdirSync(dl); T('파일 저장', files.some(f => f.endsWith('.png')) && files.some(f => /\.(mp4|webm)$/.test(f)), files.join(', '));
await c.send('Emulation.setDeviceMetricsOverride', { width: 700, height: 420, deviceScaleFactor: 1, mobile: false }); await sleep(300); T('창 크기 변경', (await c.ev('canvas.width+"x"+canvas.height')) === '700x420');
const l = c.logs.filter(l => !l.includes('powerPreference')); T('콘솔 오류 없음', !l.length, l.slice(0, 3).join(' | '));
await c.ev('dev.destroy()'); await sleep(300); T('장치 끊김 안내', await c.ev(`document.getElementById('msg').textContent.includes('끊겼습니다')`));
await c.close();
// 실패 안내: 창을 새로 열어 장치 없음, WebGPU 없음, 장치 끊김을 차례로 흉내 낸다
const d = await open({ w: 1280, h: 720, args: ['--disable-features=WebGPUService', '--disable-blink-features=WebGPU'] });
await d.ev(`(()=>{Object.defineProperty(Navigator.prototype,'gpu',{get:()=>undefined,configurable:true});return init()})()`); T('WebGPU 없음 안내', await d.ev(`!document.getElementById('msg').hidden && document.getElementById('msg').textContent.includes('WebGPU가 없거나')`)); 
await d.ev(`(()=>{Object.defineProperty(Navigator.prototype,'gpu',{get:()=>({requestAdapter:async()=>null}),configurable:true});return init()})()`); T('그래픽 장치 없음 안내', await d.ev(`document.getElementById('msg').textContent.includes('찾지 못했습니다')`));
await d.close();
process.exit(bad ? 1 : 0);
