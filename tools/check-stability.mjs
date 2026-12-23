// 극단값은 '값 깨짐과 한 점 뭉침'만 보고, 기본값은 넓게 퍼져 있는지까지 본다.
// 되감기를 끄고 150초(9,000걸음)를 계산해 값이 깨지거나, 흩어지거나, 뭉치는지 본다. 인자: 프리셋 번호 [캡처 파일] [모양 번호]
import { open } from './cdp.mjs';
const pr = +(process.argv[2] ?? 0), sh = +(process.argv[4] ?? 0), c = await open({ w: 960, h: 540 });
await c.ev(`S.hold=true;window.stat=async()=>{
  const n=S.count,b=dev.createBuffer({size:n*16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),e=dev.createCommandEncoder();
  e.copyBufferToBuffer(bufs[0],0,b,0,n*16);dev.queue.submit([e.finish()]);await b.mapAsync(GPUMapMode.READ);
  const a=new Float32Array(b.getMappedRange()),R=[],cells=new Map();let bad=0;
  for(let i=0;i<n;i++){const x=a[4*i],y=a[4*i+1],z=a[4*i+2];if(!isFinite(x+y+z+a[4*i+3])){bad++;continue}R.push(Math.hypot(x,y,z));
    const k=(Math.floor(x*10)+500)*1e6+(Math.floor(y*10)+500)*1e3+Math.floor(z*10)+500;cells.set(k,(cells.get(k)||0)+1)}
  b.destroy();R.sort((p,q)=>p-q);return {bad,r50:+R[n>>1].toFixed(2),r99:+R[n*.99|0].toFixed(2),max:+R[R.length-1].toFixed(2),cells:cells.size,top:+(Math.max(...cells.values())/n).toFixed(3)}}`);
let ok = true;
for (const [name, set] of [['기본', {}], ['최대', { vortex: 3, pull: 3, turb: 3 }], ['끌어당김만', { vortex: 0, pull: 3, turb: 0 }]]) {
  await c.ev(`usePreset(${pr});S.loop=false;S.shape=${sh};Object.assign(S,${JSON.stringify(set)});restart(0)`);
  for (const t of [30, 150]) {
    await c.ev(`(async()=>{while(S.t<${t}){for(let i=0;i<120;i++)step(1/60);await dev.queue.onSubmittedWorkDone()}})()`);
    const s = await c.ev('stat()'); const good = !s.bad && s.max < 8 && (name === '기본' ? s.top < .1 && s.cells > 500 : s.top < .25 && s.cells > 10); ok &&= good;
    console.log(good ? 'OK ' : 'BAD', '프리셋', pr + 1, '모양', sh, name, t + '초', JSON.stringify(s));
    if (name === '기본' && t === 150) { await c.ev('S.w=[0,1,2].map(i=>+(i==S.color));render();new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'); if (process.argv[3]) (await import('node:fs')).writeFileSync(process.argv[3], await c.shot()); }
  }
}
if (!sh) {
await c.ev(`S.loop=true;usePreset(${pr});restart(0);while(S.t<PRESETS[${pr}].len+BACK-.05)step(1/60)`);
const h = await c.ev('stat()'); ok &&= h.r50 > 1.3 && h.max < 2.6;
console.log('되감은 뒤 (평면으로 돌아왔는지: r50 1.4 안팎, max 2.55 이하)', JSON.stringify(h));
}
console.log('콘솔', JSON.stringify(c.logs.filter(l => !l.includes('powerPreference')))); if (c.logs.some(l => !l.includes('powerPreference'))) ok = false;
await c.close(); process.exit(ok ? 0 : 1);
