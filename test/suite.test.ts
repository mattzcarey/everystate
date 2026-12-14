// `everystate test`, the suite runner: which checks it finds, the JSON line of each, the exit status of
// the suite, and that the log of a check is what the command prints for it run by itself.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkSuite } from '../wasm/everystate.mjs';

const here = import.meta.dirname;
const bin = path.resolve(here, '../target/release/everystate');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-suite-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const write = (name: string, text: string) => fs.writeFileSync(path.join(dir, name), text);

write('Counter.tla', fs.readFileSync(path.resolve(here, '../examples/Counter.tla'), 'utf8'));
write('Counter.cfg', 'SPECIFICATION Spec\nINVARIANT TypeOK\nCHECK_DEADLOCK FALSE\n');
write('Counter.four.cfg', 'SPECIFICATION Spec\nINVARIANT NeverFour\nCHECK_DEADLOCK FALSE\n');
write('Counter.dead.cfg', 'SPECIFICATION Spec\n');
// a module that others extend, without a config of its own: not a check
write('Lib.tla', '---- MODULE Lib ----\nEXTENDS Naturals\nDouble(x) == 2 * x\n====\n');
write('Bad.tla', '---- MODULE Bad ----\nVARIABLE x\nInit == x =\n====\n');
write('Bad.cfg', 'INIT Init\nNEXT Init\n');
write('Forever.tla', '---- MODULE Forever ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == x\' = x + 1\n====\n');
write('Forever.cfg', 'INIT Init\nNEXT Next\n');

const run = (args: string[], cwd = dir) => spawnSync(bin, ['test', '--no-history', '--out', path.join(dir, 'logs'), ...args], { cwd, encoding: 'utf8' });
const lines = (out: string) => out.trim().split('\n').map(l => JSON.parse(l));
const checks = (out: string) => lines(out).filter(r => r.type === 'check').sort((a, b) => a.n - b.n);
// the times of a run
const mask = (s: string) => s.replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, 'T').replace(/Finished in \S+/g, 'Finished in X');

test('a module is checked with M.cfg and every M.*.cfg; a module without a config is not a check', () => {
  const r = run(['Counter.tla', 'Lib.tla', 'Bad.cfg']);
  assert.equal(r.status, 1);
  const c = checks(r.stdout);
  assert.deepEqual(c.map(x => [x.spec, x.cfg, x.got]), [
    ['Counter.tla', 'Counter.cfg', 'ok'],
    ['Counter.tla', 'Counter.dead.cfg', 'deadlock'],
    ['Counter.tla', 'Counter.four.cfg', 'safety'],
    ['Lib.tla', null, 'exit:151'],
    ['Bad.tla', 'Bad.cfg', 'parse-error'],
  ]);
  assert.equal(c[2].summary, 'Error: Invariant NeverFour is violated.');
  assert.equal(c[2].exit, 12);
  assert.equal(c[2].distinct, 5);
  assert.equal(c[0].pass, true);
  assert.equal(c[2].pass, false);
  assert.match(c[4].summary, /^Expected .* of module Bad$|line 4/);
  const summary = lines(r.stdout).at(-1);
  assert.deepEqual([summary.type, summary.checks, summary.passed, summary.failed, summary.exit], ['summary', 5, 1, 4, 1]);
  // a directory: only the modules that have a config
  const d = checks(run(['--timeout', '0.3', '--expect', 'safety', '.']).stdout);
  assert.deepEqual(d.map(x => path.basename(x.cfg)), ['Bad.cfg', 'Counter.cfg', 'Counter.dead.cfg', 'Counter.four.cfg', 'Forever.cfg']);
  assert.ok(d.every(x => x.expected === 'safety'));
  // a pattern
  assert.deepEqual(checks(run(['Co*.four.cfg']).stdout).map(x => x.cfg), ['Counter.four.cfg']);
});

test('the log of a check is the output of the command run by itself', () => {
  const r = run(['Counter.tla', '--', '-deadlock']);
  for (const c of checks(r.stdout)) {
    const args = ['-deadlock', ...(c.cfg === 'Counter.cfg' ? [] : ['-config', c.cfg]), 'Counter.tla'];
    const alone = spawnSync(bin, args, { cwd: dir, encoding: 'utf8' });
    assert.equal(c.exit, alone.status);
    assert.deepEqual(c.args, ['-deadlock']);
    assert.equal(mask(fs.readFileSync(c.log, 'utf8')), mask(alone.stdout + alone.stderr));
  }
});

test('a manifest gives the expected outcomes; all as expected is 0', () => {
  write('suite.json', JSON.stringify({
    args: ['-deadlock'],
    checks: [
      { spec: 'Counter.tla' },
      { spec: 'Counter', cfg: 'Counter.four.cfg', expect: 'safety' },
      { spec: 'Counter.tla', cfg: 'Counter.dead.cfg', args: ['-workers', '2'], expect: 'exit:0' },
      { spec: 'Bad.tla', expect: 150 },
    ],
  }));
  // from another directory: the paths are the manifest's, and the checks run there
  const r = run([path.join(dir, 'suite.json'), '--junit', path.join(dir, 'junit.xml')], os.tmpdir());
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const c = checks(r.stdout);
  assert.deepEqual(c.map(x => [x.got, x.pass]), [['ok', true], ['safety', true], ['ok', true], ['parse-error', true]]);
  assert.deepEqual(c[2].args, ['-deadlock', '-workers', '2']);
  assert.equal(c[1].spec, path.join(dir, 'Counter.tla'));
  const junit = fs.readFileSync(path.join(dir, 'junit.xml'), 'utf8');
  assert.match(junit, /<testsuite name="everystate" tests="4" failures="0"/);
  // the same, on standard input
  const s = spawnSync(bin, ['test', '--no-history', '--manifest', '-'], { cwd: dir, encoding: 'utf8', input: fs.readFileSync(path.join(dir, 'suite.json')) });
  assert.equal(s.status, 0, s.stderr);
});

test('a suite that cannot be run is 2', () => {
  write('broken.json', '[{"spec": "Counter.tla", "expect": "green"}]');
  let r = run(['broken.json']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown expected outcome "green"/);
  r = run(['NoSuch.tla']);
  assert.equal(r.status, 2);
  r = run(['--bogus', 'Counter.tla']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option --bogus/);
  r = run(['nothing-*.tla']);
  assert.equal(r.status, 2);
});

test('a check that runs too long is stopped', () => {
  const r = run(['--timeout', '0.3', 'Forever.tla', 'Counter.tla']);
  assert.equal(r.status, 1);
  const c = checks(r.stdout);
  assert.equal(c[0].got, 'timeout');
  assert.equal(c[0].exit, null);
  assert.ok(c[0].wall_ms >= 300 && c[0].wall_ms < 5000, String(c[0].wall_ms));
  assert.equal(c.filter(x => x.got === 'ok').length, 1);
});

test('the history orders the checks longest first', () => {
  const history = path.join(dir, 'history.tsv');
  const order = () => {
    const r = spawnSync(bin, ['test', '--history', history, '--jobs', '1', '--timeout', '0.3', 'Forever.tla', 'Counter.tla'], { cwd: dir, encoding: 'utf8' });
    return lines(r.stdout).filter(x => x.type === 'check').map(x => path.basename(x.spec));
  };
  assert.deepEqual(order(), ['Forever.tla', 'Counter.tla', 'Counter.tla', 'Counter.tla']);
  const text = fs.readFileSync(history, 'utf8');
  assert.equal(text.trim().split('\n').length, 4);
  // Counter (deadlock) recorded as the longest
  fs.writeFileSync(history, text.split('\n').map(l => l.includes('Counter.dead.cfg') ? l.replace(/^[\d.]+/, '99999') : l).join('\n'));
  assert.deepEqual(order().slice(0, 2), ['Counter.tla', 'Forever.tla']);
  // a history that cannot be written is no failure
  const ro = spawnSync(bin, ['test', '--history', path.join(dir, 'Counter.tla', 'h.tsv'), 'Counter.tla'], { cwd: dir, encoding: 'utf8' });
  assert.equal(ro.status, 1);
});

test('a memory budget smaller than a check runs the checks one at a time', () => {
  const r = run(['--jobs', '4', '--mem', '1M', 'Counter.tla']);
  assert.equal(lines(r.stdout).at(-1).mem_budget_kb, 1024);
  assert.equal(checks(r.stdout).length, 3);
});

test('human-readable lines', () => {
  const r = run(['--format', 'human', 'Counter.tla']);
  assert.match(r.stdout, /^PASS  Counter\.tla  ok  \d+ ms$/m);
  assert.match(r.stdout, /^FAIL  Counter\.tla \(Counter\.four\.cfg\)  expected ok, got safety/m);
  assert.match(r.stdout, /^3 checks: 1 passed, 2 failed in /m);
});

test('a lone `test` is still the spec test.tla', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-suite-'));
  fs.copyFileSync(path.resolve(here, '../examples/Counter.tla'), path.join(d, 'test.tla'));
  fs.writeFileSync(path.join(d, 'test.tla'), fs.readFileSync(path.join(d, 'test.tla'), 'utf8').replace('MODULE Counter', 'MODULE test'));
  fs.copyFileSync(path.resolve(here, '../examples/Counter.cfg'), path.join(d, 'test.cfg'));
  const r = spawnSync(bin, ['test'], { cwd: d, encoding: 'utf8' });
  assert.equal(r.status, 12);
  assert.match(r.stdout, /Error: Invariant NeverFour is violated\./);
  fs.rmSync(d, { recursive: true, force: true });
});

test('an interrupted suite is 3', { skip: process.platform === 'win32' }, async () => {
  const child = spawn(bin, ['test', '--no-history', '--out', path.join(dir, 'logs'), 'Forever.tla'], { cwd: dir });
  let out = '';
  child.stdout.on('data', d => { out += d; });
  await new Promise(r => setTimeout(r, 300));
  child.kill('SIGINT');
  const code = await new Promise(r => child.on('close', r));
  assert.equal(code, 3);
  const all = lines(out);
  assert.equal(all[0].got, 'interrupted');
  assert.equal(all.at(-1).interrupted, true);
});

test('a signal the suite was started with ignored stays ignored (nohup)', { skip: process.platform === 'win32' }, async () => {
  const child = spawn('sh', ['-c', 'trap "" HUP; exec "$0" test --no-history --timeout 1 --out "$1" Forever.tla', bin, path.join(dir, 'logs')], { cwd: dir });
  let out = '';
  child.stdout.on('data', d => { out += d; });
  await new Promise(r => setTimeout(r, 300));
  child.kill('SIGHUP');
  const code = await new Promise(r => child.on('close', r));
  assert.equal(code, 1);
  assert.equal(lines(out)[0].got, 'timeout');
});

test('checkSuite: the native binary, and the WebAssembly build', async () => {
  const suite = [path.join(dir, 'Counter.tla'), { spec: path.join(dir, 'Bad.tla'), expect: 'parse-error' }];
  const native = await checkSuite(suite, { binary: bin, history: false });
  const wasm = await checkSuite(suite, { binary: false, jobs: 2 });
  for (const { results, summary } of [native, wasm]) {
    assert.deepEqual(results.map(r => [path.basename(r.cfg ?? ''), r.got, r.pass]), [
      ['Counter.cfg', 'ok', true], ['Counter.dead.cfg', 'deadlock', false], ['Counter.four.cfg', 'safety', false], ['Bad.cfg', 'parse-error', true],
    ]);
    assert.deepEqual([summary.checks, summary.passed, summary.failed, summary.exit], [4, 2, 2, 1]);
  }
  assert.equal(wasm.results[2].distinct, 5);
  // a directory: each module with its configs, once (a .cfg in it is not a check of its own)
  const sub = path.join(dir, 'sub');
  fs.mkdirSync(sub, { recursive: true });
  for (const f of ['Counter.tla', 'Counter.cfg', 'Counter.four.cfg']) fs.copyFileSync(path.join(dir, f), path.join(sub, f));
  fs.writeFileSync(path.join(sub, 'Orphan.cfg'), 'INIT Init\n');
  for (const binary of [bin, false]) {
    const { results } = await checkSuite([sub], { binary, history: false });
    assert.deepEqual(results.map(r => [path.basename(r.cfg), r.got]), [['Counter.cfg', 'ok'], ['Counter.four.cfg', 'safety']]);
  }
  const seen: string[] = [];
  await checkSuite([{ spec: path.join(dir, 'Counter.tla'), cfg: path.join(dir, 'Counter.four.cfg'), expect: 'safety' }], { binary: bin, history: false, onResult: r => seen.push(r.got) });
  assert.deepEqual(seen, ['safety']);
});
