// Testar testaren: apan ska hitta kalenderbuggen och 500:an på testsidan.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { serve } from './serve.mjs';

const srv = await serve();
fs.rmSync('test/out', { recursive: true, force: true });
// async spawn – servern körs i samma process och får inte blockeras
const code = await new Promise((resolve) => {
  spawn('node', ['kaos.mjs', '--config', 'test/fixture.config.json', '--out', 'test/out', '--traces', 'test/out/traces', '--seed', '4711'], { stdio: 'inherit' })
    .on('exit', resolve);
});
if (code !== 0) { srv.close(); process.exit(code); }
const code2 = await new Promise((resolve) => {
  spawn('node', ['krymp.mjs', '--config', 'test/fixture.config.json', '--out', 'test/out'], { stdio: 'inherit' }).on('exit', resolve);
});
srv.close();
if (code2 !== 0) process.exit(code2);

const [run] = JSON.parse(fs.readFileSync('test/out/index.json', 'utf8'));
const res = JSON.parse(fs.readFileSync(`test/out/runs/${run.runId}/result.json`, 'utf8'));
const types = new Set(res.sessions.flatMap((s) => s.findings.map((f) => f.type)));
const s = res.sessions[0];
const checks = [
  ['minst 100 steg loggade', s.steps.length >= 100],
  ['steg har koordinater', s.steps.some((x) => Number.isFinite(x.x))],
  ['hittade JS-felet', types.has('js-error')],
  ['hittade 500 från API', types.has('http-500')],
  ...(process.env.CI ? [['sparade video', !!s.video && fs.existsSync(`test/out/runs/${run.runId}/${s.id}/video.webm`)]] : []),
  ['sparade skärmdump', s.shots.length > 0],
  ['krympapan krympte JS-felet till ≤ 3 steg', s.findings.some((f) => f.type === 'js-error' && f.minimal?.file && f.minimal.steps <= 3)],
  ['krympapan skrev en spec-fil', s.findings.some((f) => f.minimal?.file && fs.existsSync(`test/out/runs/${run.runId}/${s.id}/${f.minimal.file}`))],
];
let ok = true;
for (const [name, pass] of checks) { console.log(`${pass ? '✓' : '✗'} ${name}`); ok &&= pass; }
console.log('hittade typer:', [...types].join(', '));
process.exit(ok ? 0 : 1);
