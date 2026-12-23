// 보이는 전체 화면 창에서 1920x1080, 영상 모습 3개 20초씩과 모양 6개 10초씩(합 2분, 끊지 않고) 실시간 fps와 GPU 시간을 잰다. 다른 GPU 작업과 함께 돌리지 말 것.
import { open } from './cdp.mjs';
const c = await open({ headed: true });
await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await c.ev(`wake=()=>{};clearTimeout(idle);for(const e of document.querySelectorAll('#g g'))e.classList.remove('idle')`); // 선, 손잡이, 조절판이 모두 보이는 채로 잰다
for (const [pr, sh, sec] of [[0, 0, 20], [1, 0, 20], [2, 0, 20], [0, 1, 10], [0, 2, 10], [0, 3, 10], [0, 4, 10], [0, 5, 10], [0, 6, 10]]) {
  await c.ev(sh ? `setShape(${sh})` : `usePreset(${pr})`);
  console.log(sh ? '모양 ' + sh : '프리셋 ' + (pr + 1), JSON.stringify(await c.ev(`new Promise(r=>{const d=[];let l=0,s=0;const f=t=>{if(!s)s=t;if(l)d.push(t-l);l=t;if(t-s<${sec}e3)return requestAnimationFrame(f);d.sort((a,b)=>a-b);
    r({canvas:canvas.width+'x'+canvas.height,frames:d.length,fps:+(d.length*1000/d.reduce((a,b)=>a+b)).toFixed(1),p99ms:+d[d.length*.99|0].toFixed(1),max:+d.at(-1).toFixed(1),over17ms:d.filter(x=>x>17.5).length})};requestAnimationFrame(f)})`)));
}
await c.ev('S.hold=true');
console.log('끝난 뒤 깨진 값', await c.ev(`(async()=>{const n=S.count,b=dev.createBuffer({size:n*16,usage:9}),e=dev.createCommandEncoder();e.copyBufferToBuffer(bufs[0],0,b,0,n*16);dev.queue.submit([e.finish()]);await b.mapAsync(1);return new Float32Array(b.getMappedRange()).reduce((s,v)=>s+!isFinite(v),0)})()`));
for (const [n, sh] of [[3e5, 0], [3e5, 1], [3e5, 2], [3e5, 3], [3e5, 4], [3e5, 5], [3e5, 6], [6e5, 6], [1e6, 6], [2e6, 6]])
  console.log((n / 1e4) + '만', '모양', sh, 'GPU+제출 한 장', await c.ev(`(async()=>{S.count=${n};usePreset(0);setShape(${sh});for(let i=0;i<200;i++)step(1/60);await dev.queue.onSubmittedWorkDone();const t=performance.now();for(let k=0;k<5;k++){for(let i=0;i<20;i++){step(1/60);render()}await dev.queue.onSubmittedWorkDone()}return ((performance.now()-t)/100).toFixed(2)})()`), 'ms');
// 효과별 시간: 하나씩 끄고 잰다. 순서를 번갈아 7번 재서 가운데 값을 쓴다
await c.ev(`window.plain=false;{const o=GPURenderPassEncoder.prototype.draw;GPURenderPassEncoder.prototype.draw=function(v,n){if(plain&&v===4){if(!n)return;n=S.count}return o.call(this,v,n)}}`); // plain: 블랙홀의 두 번째 상과 구멍을 빼고 그린다
for (const [name, set] of [['소용돌이', 'usePreset(0);restart(3)'], ['블랙홀', 'usePreset(0);setShape(6)']])
  console.log('효과별(ms)', name, JSON.stringify(await c.ev(`(async()=>{S.count=3e5;${set};for(let i=0;i<300;i++)step(1/60);const M={모두:[1,1,0],번짐끔:[1,0,0],빛끔:[0,1,0],둘다끔:[0,0,0],블랙홀효과끔:[1,1,1]},R={};
    for(let k=0;k<8;k++)for(const m in M){[S.light,S.bloom,plain]=M[m];await dev.queue.onSubmittedWorkDone();const t=performance.now();for(let i=0;i<100;i++)render();await dev.queue.onSubmittedWorkDone();if(k)(R[m]??=[]).push((performance.now()-t)/100)}
    [S.light,S.bloom,plain]=[1,1,0];for(const m in R)R[m]=+R[m].sort((a,b)=>a-b)[3].toFixed(3);return R})()`)));
console.log('콘솔', JSON.stringify(c.logs.filter(l => !l.includes('powerPreference'))));
await c.close();
