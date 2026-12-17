// -Xmx: a run that holds more memory ends as TLC does when its heap is full. The message, its -tool code
// and the exit status are those of TLC with -Xmx32m on a next-state relation that builds a huge set; which
// sizes are taken and the words for the others are those of OpenJDK 21. Every model here is finite and
// needs a few hundred megabytes, so a limit that does not work fails a test and not the machine.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const bin = path.resolve(import.meta.dirname, '../target/release/everystate');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-xmx-'));
after(() => fs.rmSync(dir, { recursive: true }));

fs.writeFileSync(path.join(dir, 'M.tla'), String.raw`---- MODULE M ----
EXTENDS Naturals, FiniteSets, TLC
VARIABLES x, y
Huge(n) == Cardinality({<<i, n>> : i \in 1..1500000})
Init == x = 0 /\ y = 0
ManyInit == x \in 1..2500 /\ y \in 1..2500
Grid(n) == \/ x' = (x + 1) % n /\ y' = y
           \/ y' = (y + 1) % n /\ x' = x
Small == Grid(300)
Large == Grid(2500)
Printing == Large /\ (x % 50 = 0 => PrintT(<<x, y>>))
HugeStep == x' = Huge(x) /\ y' = y
Fair == Init /\ [][Large]_<<x, y>> /\ WF_<<x, y>>(Large)
Moves == []<>(x + y > 0)
Zero == x = 0
HugeAlias == [x |-> x, huge |-> IF x = 0 THEN 0 ELSE Huge(x)]
====
`);
for (const [name, cfg] of Object.entries({
  Small: 'INIT Init NEXT Small',
  Large: 'INIT Init NEXT Large',
  Printing: 'INIT Init NEXT Printing',
  ManyInit: 'INIT ManyInit NEXT Small',
  HugeStep: 'INIT Init NEXT HugeStep',
  Liveness: 'SPECIFICATION Fair PROPERTY Moves',
  Violated: 'INIT Init NEXT Small INVARIANT Zero',
  HugeAlias: 'INIT Init NEXT Small INVARIANT Zero ALIAS HugeAlias',
})) fs.writeFileSync(path.join(dir, `${name}.cfg`), cfg);

const run = (cfg: string, ...args: string[]) => spawnSync(bin, [...args, '-config', cfg, 'M'], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 120_000 });
const timeless = (out: string) => out.replace(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, 'NOW').replace(/Finished in \w+/, 'Finished');
const countless = (out: string) => out.replace(/ with at least [\d,]+ distinct states/, '');
const ends = (out: string, end: string) => assert.equal(countless(timeless(out)).slice(-end.length), end);
const MESSAGE = `Java ran out of memory.  Running Java with a larger memory allocation
pool (heap) may fix this.  But it won't help if some state has an enormous
number of successor states, or if TLC must compute the value of a huge set.
java.lang.OutOfMemoryError: everystate exceeded -Xmx64m.`;

for (const [what, cfg, ...args] of [
  ['the search', 'Large', '-Xmx64m'],
  ['the search with workers', 'Large', '-Xmx64m', '-workers', '2'],
  ['a search that prints', 'Printing', '-Xmx64m'],
  ['the initial states', 'ManyInit', '-Xmx64m'],
  ['one evaluation', 'HugeStep', '-Xmx64m'],
  ['a liveness check', 'Liveness', '-Xmx64m'],
  ['a simulation', 'Small', '-Xmx64m', '-simulate', 'num=1', '-depth', '3000000'],
  ['java tlc2.TLC', 'HugeStep', 'java', '-Xmx64m', '-cp', 'tla2tools.jar', 'tlc2.TLC'],
  ['java -jar', 'HugeStep', 'java', '-Xmx64m', '-jar', 'tla2tools.jar', '-DTLA-Library=lib'],
  ['the last of several options', 'HugeStep', '-Xmx1k', '-Xmx8g', '-Xmx64m'],
]) {
  test(`over the limit: ${what}`, () => {
    const r = run(cfg, ...args);
    assert.equal(r.status, 255);
    ends(r.stdout, `\nError: ${MESSAGE}\nFinished at (NOW)\n`);
    assert.equal(r.stderr, '');
  });
}
test('over the limit with -tool: message 1001', () => {
  const r = run('HugeStep', '-Xmx64m', '-tool');
  assert.equal(r.status, 255);
  ends(r.stdout, `\n@!@!@STARTMSG 1001:1 @!@!@\n${MESSAGE}\n@!@!@ENDMSG 1001 @!@!@\n@!@!@STARTMSG 2186:0 @!@!@\nFinished at (NOW)\n@!@!@ENDMSG 2186 @!@!@\n`);
});
test('over the limit with -json: one result, with the members of any other error', () => {
  let r = run('Large', '-Xmx64m', '-json', '-difftrace');
  assert.equal(r.status, 255);
  const o = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(o), ['status', 'message', 'generated', 'distinct', 'queue', 'depth', 'warnings']);
  assert.equal(o.status, 'error');
  assert.ok(o.distinct > 1024);
  assert.equal(o.message, `${MESSAGE.slice(0, -1)} with at least ${o.distinct.toLocaleString('en-US')} distinct states.`);
  r = run('HugeStep', '-Xmx64m', '-json', '-simulate', 'num=1', '-depth', '1', '-seed', '7');
  assert.equal(r.status, 255);
  assert.deepEqual(JSON.parse(r.stdout), { status: 'error', message: MESSAGE, mode: 'simulate', generated: 0, distinct: -1, queue: -1, depth: 0, traces: 0, seed: 7, aril: 0 });
});
test('everystate test reports the limit', () => {
  fs.writeFileSync(path.join(dir, 'suite.json'), JSON.stringify([{ spec: 'M.tla', cfg: 'HugeStep.cfg', args: ['-Xmx64m'] }]));
  const r = spawnSync(bin, ['test', 'suite.json', '--no-history', '--out', 'logs'], { cwd: dir, encoding: 'utf8' });
  const { got, pass, summary } = JSON.parse(r.stdout.split('\n')[0]);
  assert.deepEqual([r.status, got, pass, summary], [1, 'exit:255', false, MESSAGE.split('\n').at(-1)]);
});
test('a run that fits prints the same; the stacks that are only reserved do not count', () => {
  for (const workers of ['1', '4']) {
    const r = run('Small', '-Xmx512m', '-workers', workers);
    assert.equal(r.status, 0);
    assert.equal(timeless(r.stdout), timeless(run('Small', '-workers', workers).stdout));
  }
});
// (on Linux the peak that getrusage gives a process starts at the size of its parent)
test("the caller's memory does not count", () => {
  const ballast = Buffer.alloc(200 << 20, 1);
  assert.equal(run('Small', '-Xmx128m').status, 0);
  assert.equal(ballast.at(-1), 1);
});
test('a counterexample that is being printed is printed to its end', () => {
  for (const args of [[], ['-simulate', '-seed', '1']]) {
    const r = run('HugeAlias', '-Xmx64m', ...args);
    assert.equal(r.status, 12);
    assert.match(r.stdout, /huge = 1500000\n/);
    assert.doesNotMatch(r.stdout, /out of memory/);
  }
});
test("sizes are the JVM's", () => {
  for (const command of [(x: string) => [x], (x: string) => ['java', x, 'tlc2.TLC']]) {
    const result = (size: string) => run('Violated', ...command(`-Xmx${size}`));
    for (const size of ['1t', '1G', '512m', '0512M', '524288k', '536870912', '0x1ffm', '0X20000000']) assert.equal(result(size).status, 12, size);
    for (const size of ['', '0', 'g', '1.5g', '4gb', '1p', '-1g', '+1g', '=1g', '0x', '99999999t', '99999999999999999999']) {
      const r = result(size);
      assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', `Invalid maximum heap size: -Xmx${size}\n`]);
    }
    for (const size of ['4096', '2047k', '1m']) {
      const r = result(size);
      assert.deepEqual([r.status, r.stdout], [1, 'Error occurred during initialization of VM\nToo small maximum heap\n']);
    }
  }
});
