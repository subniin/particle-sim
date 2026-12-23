// 별도 프로필 Chrome을 띄워 CDP로 다루는 작은 도우미 (의존성 없음, Node 22+)
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function open({ headed = false, w = 1920, h = 1080, file = path.join(ROOT, 'index.html'), hash = '', args = [] } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'psim-'));
  const p = spawn(CHROME, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, ...(headed ? ['--start-fullscreen'] : ['--headless=new']), ...args, 'about:blank'], { stdio: 'ignore' });
  const pf = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(pf); i++) await sleep(100);
  await sleep(200);
  const port = readFileSync(pf, 'utf8').split('\n')[0];
  const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), logs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const [a, b] = wait.get(m.id); wait.delete(m.id); m.error ? b(new Error(m.error.message)) : a(m.result); }
    else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Log.entryAdded') logs.push(m.params.entry.level + ': ' + m.params.entry.text);
  };
  const send = (method, params = {}) => new Promise((a, b) => { wait.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  if (!headed) await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(file).href + hash }); await sleep(1500);
  const ev = async x => {
    const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const shot = async (fmt = 'jpeg') => Buffer.from((await send('Page.captureScreenshot', { format: fmt, ...(fmt === 'jpeg' && { quality: 93 }) })).data, 'base64');
  const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...o });
  const close = async () => { send('Browser.close').catch(() => {}); await sleep(800); /* 응답 전에 연결이 끊길 수 있어 기다리지 않는다 */ try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} };
  return { send, ev, shot, mouse, logs, close, dir };
}
