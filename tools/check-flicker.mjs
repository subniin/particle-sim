// 연속 프레임 깜빡임: 20x20칸 평균 밝기가 앞뒤 프레임의 평균에서 벗어난 정도(255 기준)를 빛 끔/켬으로 비교
import {open} from './cdp.mjs';
await Promise.all([[0,0],[1,0],[2,0],[0,2],[0,4],[0,6],[0,'t6']].map(async([p,s])=>{const c=await open({w:960,h:540});
const r=await c.ev(`(async()=>{S.hold=true;const g=new OffscreenCanvas(960,540).getContext('2d',{willReadFrequently:true});const out=[];
for(const L of [0,1]){usePreset(${p});S.light=S.bloom=L;restart(${s?1:p==2?7:3});${s==='t6'?'':s?`setShape(${s});for(let i=0;i<500;i++)step(1/60);`:''}
 const fr=[];for(let i=0;i<150;i++){${s==='t6'?`if(i==10)setShape(6);if(i==90)setShape(1);`:''}advance(1/60);render();g.drawImage(canvas,0,0);const d=g.getImageData(0,0,960,540).data,q=new Float32Array(1296);for(let y=0,j=0;y<540;y++)for(let x=0;x<960;x++,j+=4)q[(y/20|0)*48+(x/20|0)]+=(.2*d[j]+.7*d[j+1]+.1*d[j+2])/400;fr.push(q);if(i%15==0)await dev.queue.onSubmittedWorkDone()}
 let mean=0,cell=0,rms=0,n=0;for(let i=1;i<149;i++){let m=0;for(let k=0;k<1296;k++){const a=fr[i][k]-(fr[i-1][k]+fr[i+1][k])/2;m+=a;cell=Math.max(cell,Math.abs(a));rms+=a*a;n++}mean=Math.max(mean,Math.abs(m/1296))}
 out.push((L?'켬':'끔')+' 전체 '+mean.toFixed(2)+' 칸최대 '+cell.toFixed(1)+' rms '+Math.sqrt(rms/n).toFixed(2))}return out.join(' | ')})()`);
console.log('프리셋',p+1,'모양',s,r,c.logs.filter(l=>!l.includes('powerPref')).slice(0,2).join());await c.close()}));
