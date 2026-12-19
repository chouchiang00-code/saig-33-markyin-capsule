import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pw = require('playwright');
export async function launch(which='chrome') {
  const chrome = path.join(process.env.ProgramFiles || '', 'Google','Chrome','Application','chrome.exe');
  const edge = path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft','Edge','Application','msedge.exe');
  const exe = which === 'edge' ? edge : chrome;
  return pw.chromium.launch({ headless:true, ...(fs.existsSync(exe)?{executablePath:exe}:{}) });
}
export async function startServer(folder = root, port = 8133) {
  port=Number(process.env.TEST_PORT||port);
  const data = 'work/qa-' + Date.now() + '-' + process.pid;
  const origin = 'http://127.0.0.1:' + port;
  const server = spawn(process.execPath, ['server.mjs','--port', String(port), '--data',data], { cwd:folder, windowsHide:true, stdio:['ignore','pipe','pipe'] });
  const logs = [];
  const ready = new Promise((resolve,reject) => {
    const timer = setTimeout(() => reject(new Error('Server did not start')), 15000);
    server.once('exit', () => {clearTimeout(timer);reject(new Error('Server stopped early'));});
    server.stderr.on('data', c=>logs.push(String(c)));
    server.stdout.on('data', c=>{logs.push(String(c)); if (String(c).includes(origin)){ clearTimeout(timer);resolve(); }});
  });
  try { await ready; }
  catch (err) { server.kill(); throw err; }
  return { origin, data:path.join(folder,data), server, logs };
}

