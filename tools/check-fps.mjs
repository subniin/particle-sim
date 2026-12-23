// 보이는 전체 화면 창에서 1920x1080, 영상 모습 3개 25초씩과 모양 5개 12초씩(합 2분 15초, 끊지 않고) 실시간 fps와 GPU 시간을 잰다. 다른 GPU 작업과 함께 돌리지 말 것.
import { open } from './cdp.mjs';
const c = await open({ headed: true });
await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await c.ev(`wake=()=>{};clearTimeout(idle);for(const e of document.querySelectorAll('#g g'))e.classList.remove('idle')`); // 선, 손잡이, 조절판이 모두 보이는 채로 잰다
for (const [pr, sh, sec] of [[0, 0, 25], [1, 0, 25], [2, 0, 25], [0, 1, 12], [0, 2, 12], [0, 3, 12], [0, 4, 12], [0, 5, 12]]) {
  await c.ev(sh ? `setShape(${sh})` : `usePreset(${pr})`);
  console.log(sh ? '모양 ' + sh : '프리셋 ' + (pr + 1), JSON.stringify(await c.ev(`new Promise(r=>{const d=[];let l=0,s=0;const f=t=>{if(!s)s=t;if(l)d.push(t-l);l=t;if(t-s<${sec}e3)return requestAnimationFrame(f);d.sort((a,b)=>a-b);
    r({canvas:canvas.width+'x'+canvas.height,frames:d.length,fps:+(d.length*1000/d.reduce((a,b)=>a+b)).toFixed(1),p99ms:+d[d.length*.99|0].toFixed(1),max:+d.at(-1).toFixed(1),over17ms:d.filter(x=>x>17.5).length})};requestAnimationFrame(f)})`)));
}
await c.ev('S.hold=true');
console.log('끝난 뒤 깨진 값', await c.ev(`(async()=>{const n=S.count,b=dev.createBuffer({size:n*16,usage:9}),e=dev.createCommandEncoder();e.copyBufferToBuffer(bufs[0],0,b,0,n*16);dev.queue.submit([e.finish()]);await b.mapAsync(1);return new Float32Array(b.getMappedRange()).reduce((s,v)=>s+!isFinite(v),0)})()`));
for (const [n, sh] of [[3e5, 0], [3e5, 1], [3e5, 2], [3e5, 3], [3e5, 4], [3e5, 5], [6e5, 4], [1e6, 4], [2e6, 4]])
  console.log((n / 1e4) + '만', '모양', sh, 'GPU+제출 한 장', await c.ev(`(async()=>{S.count=${n};usePreset(0);setShape(${sh});for(let i=0;i<200;i++)step(1/60);await dev.queue.onSubmittedWorkDone();const t=performance.now();for(let k=0;k<5;k++){for(let i=0;i<20;i++){step(1/60);render()}await dev.queue.onSubmittedWorkDone()}return ((performance.now()-t)/100).toFixed(2)})()`), 'ms');
console.log('콘솔', JSON.stringify(c.logs.filter(l => !l.includes('powerPreference'))));
await c.close();
