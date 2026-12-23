// 보이는 전체 화면 창에서 1920x1080, 프리셋마다 45초(합 2분 15초) 실시간 fps와 GPU 시간을 잰다. 다른 GPU 작업과 함께 돌리지 말 것.
import { open } from './cdp.mjs';
const c = await open({ headed: true });
await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await c.ev(`wake=()=>{};clearTimeout(idle);document.getElementById('g').classList.remove('idle')`); // 손잡이와 조절판이 보이는 채로 잰다
for (const [pr, sec] of [[0, 45], [1, 45], [2, 45]]) {
  await c.ev(`usePreset(${pr})`);
  console.log('프리셋', pr + 1, JSON.stringify(await c.ev(`new Promise(r=>{const d=[];let l=0,s=0;const f=t=>{if(!s)s=t;if(l)d.push(t-l);l=t;if(t-s<${sec}e3)return requestAnimationFrame(f);d.sort((a,b)=>a-b);
    r({canvas:canvas.width+'x'+canvas.height,frames:d.length,fps:+(d.length*1000/d.reduce((a,b)=>a+b)).toFixed(1),p99ms:+d[d.length*.99|0].toFixed(1),max:+d.at(-1).toFixed(1),over17ms:d.filter(x=>x>17.5).length})};requestAnimationFrame(f)})`)));
}
await c.ev('S.hold=true');
for (const n of [300000, 600000, 1000000, 2000000]) for (const pr of n === 300000 ? [0, 1, 2] : [1])
  console.log((n / 1e4) + '만', '프리셋', pr + 1, 'GPU+제출 한 장', await c.ev(`(async()=>{S.count=${n};usePreset(${pr});await dev.queue.onSubmittedWorkDone();const t=performance.now();for(let k=0;k<5;k++){for(let i=0;i<20;i++){step(1/60);render()}await dev.queue.onSubmittedWorkDone()}return ((performance.now()-t)/100).toFixed(2)})()`), 'ms');
console.log('콘솔', JSON.stringify(c.logs.filter(l => !l.includes('powerPreference'))));
await c.close();
