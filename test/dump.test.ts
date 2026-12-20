// The file of -dump is written as its text is made, and has another name meanwhile.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const bin = path.resolve(import.meta.dirname, '../target/release/everystate');
const linux = { skip: process.platform !== 'linux' };
const SMALL = "Init == x \\in {0, 9}\nNext == x < 2 /\\ x' \\in {x + 1, x + 2}";
const STATES = [0, 9, 1, 2, 3].map((x, i) => `State ${i + 1}:\nx = ${x}\n\n`).join('');
// 20,000 states that share a string of 5,000 characters: a file of 100 MB
const LARGE = `Init == x \\in (1..20000) \\X {"${'a'.repeat(5000)}"}\nNext == FALSE /\\ x' = x`;

function model(t: TestContext, body: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-dump-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const at = (name: string) => path.join(dir, name);
  fs.writeFileSync(at('M.tla'), `---- MODULE M ----\nEXTENDS Naturals\nVARIABLE x\n${body}\n====\n`);
  fs.writeFileSync(at('M.cfg'), 'INIT Init NEXT Next CHECK_DEADLOCK FALSE');
  const run = (...args: string[]) => spawnSync(bin, args, { cwd: dir, encoding: 'utf8' });
  return { dir, at, run, files: () => fs.readdirSync(dir).filter(f => !f.startsWith('M.')).sort() };
}

// TLC's ranks for this model (it has other node numbers, and its own order within a rank)
test('-dump dot: a rank has the initial states, or the states of a level that have a step', t => {
  const { at, run, files } = model(t, SMALL);
  assert.equal(run('-dump', 'dot', 'g', 'M').status, 0);
  const dot = fs.readFileSync(at('g.dot'), 'utf8');
  const x = new Map([...dot.matchAll(/^(-?\d+) \[label="x = (\d)"/gm)].map(m => [m[1], m[2]]));
  assert.equal(dot.slice(dot.indexOf('{rank')).replace(/-?\d+/g, id => x.get(id)!), '{rank = same; 0;9;}\n{rank = same; 1;}\n}\n}\n');
  assert.deepEqual(files(), ['g.dot']);
});
test('a dump takes less memory than its file', linux, t => {
  const { at, run } = model(t, LARGE);
  for (const dump of [['g.dump'], ['dot', 'g.dot']]) {
    const r = JSON.parse(run('test', 'M.tla', '--no-history', '--out', 'logs', '--', '-dump', ...dump).stdout.split('\n')[0]);
    assert.equal(r.exit, 0);
    assert.ok(r.peak_rss_kb * 1024 < fs.statSync(at(dump.at(-1)!)).size / 2, `${r.peak_rss_kb} kB`);
  }
});
test('a run that is stopped while it writes leaves only NAME.part, which the next run replaces', linux, t => {
  const { dir, at, run, files } = model(t, LARGE.replace('20000', '200'));
  fs.writeFileSync(at('g.dump'), 'of an earlier run');
  assert.equal(spawnSync('sh', ['-c', 'ulimit -c 0; ulimit -f 200; exec "$0" -dump g M', bin], { cwd: dir }).signal, 'SIGXFSZ');
  assert.deepEqual(files(), ['g.dump.part']);
  assert.equal(run('-dump', 'g', 'M').status, 0);
  assert.deepEqual(files(), ['g.dump']);
});
test('a dump goes into the file that is there: its links and permissions stay', linux, t => {
  const { at, run, files } = model(t, SMALL);
  fs.writeFileSync(at('g.dump'), '', { mode: 0o600 });
  fs.linkSync(at('g.dump'), at('hard'));
  fs.symlinkSync('g.dump', at('link.dump'));
  for (const name of ['g', 'link']) {
    fs.writeFileSync(at('g.dump'), STATES + STATES);
    assert.equal(run('-dump', name, 'M').status, 0);
    assert.equal(fs.readFileSync(at('hard'), 'utf8'), STATES);
    assert.equal(fs.readlinkSync(at('link.dump')), 'g.dump');
    assert.equal(fs.statSync(at('g.dump')).mode & 0o777, 0o600);
    assert.deepEqual(files(), ['g.dump', 'hard', 'link.dump']);
  }
});
test('a dump that cannot be opened or written is reported, and so is the result', linux, t => {
  const { at, run, files } = model(t, SMALL);
  fs.mkdirSync(at('dir.dump'));
  fs.symlinkSync('/dev/full', at('full.dump'));
  for (const [file, why] of [['dir.dump', 'Is a directory'], ['full.dump', 'No space left on device']]) {
    const r = run('-dump', file, 'M');
    assert.equal(r.status, 0);
    assert.ok(r.stdout.includes(`\nError: Failed to write the state dump: ${file} (${why})\nModel checking completed.`), r.stdout);
  }
  assert.deepEqual(files(), ['dir.dump', 'full.dump']);
});
