// -continue. test/continue/expected.json has, for configurations of Past.tla, the exit status of real TLC
// (`-continue -workers 1`) and the `digest` of its output. (`upTo`: only the lines before that one and the
// counts; TLC prints an evaluation error more than once, and its lasso depends on -fp.)
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;
const bin = path.resolve(here, '../target/release/everystate');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'everystate-continue-'));
fs.cpSync(path.join(here, 'continue'), dir, { recursive: true });
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const expected: Record<string, { cfg: string; args?: string[]; upTo?: string; exit: number; lines: string[] }> = JSON.parse(fs.readFileSync(path.join(dir, 'expected.json'), 'utf8'));
const SETTINGS: [string, Record<string, string>, string[]][] = [
  ['default', {}, []],
  ['tree-walker', { EVERYSTATE_EVAL: 'tree' }, []],
  ['step cache forced', { EVERYSTATE_STEP_CACHE: 'always' }, []],
  ['2 workers on values', { EVERYSTATE_PAR_MIN: '1', EVERYSTATE_STEP_CACHE: 'off' }, ['-workers', '2']],
  ['3 workers, a state at a time', { EVERYSTATE_PAR_MIN: '1', EVERYSTATE_PAR_CHUNK: '1' }, ['-workers', '3']],
];
const exec = (args: string[], env = {}) => spawnSync(bin, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60_000, maxBuffer: 1 << 28 });
const config = (cfg: string) => fs.writeFileSync(path.join(dir, 'Past.cfg'), 'CONSTANT P = {a, b}\n' + cfg);
const run = (cfg: string, args: string[] = [], env = {}) => {
  config(cfg);
  return exec([...args, '-continue', 'Past.tla'], env);
};
// One line for each error with its behaviour, for what the specification prints, for an action's coverage and for the end.
const digest = (out: string, upTo?: string) => {
  const lines = out
    .replace(/ line \d+, col \d+ to line \d+, col \d+ of module Past/g, '')
    .replace(/\nError: The behavior up to this point is:/g, '')
    .replace(/\n+(State \d+: |\/\\ )/g, ' ')
    .split('\n')
    .filter(l => /^(Error|\{|<<|<(Init|Inc|Wrap|Add)>|Model checking completed|\d+ states generated)/.test(l));
  return upTo ? [...lines.slice(0, lines.findIndex(l => l.startsWith(upTo))), lines.at(-1)] : lines;
};
const count = (out: string, text: string) => out.split(text).length - 1;
const NOT_ONE = 'SPECIFICATION Spec INVARIANT NotOne';

for (const [name, want] of Object.entries(expected)) {
  test(`-continue: ${name}`, () => {
    for (const [label, env, args] of SETTINGS) {
      const r = run(want.cfg, [...args, ...want.args ?? []], env);
      assert.deepEqual(digest(r.stdout, want.upTo), want.lines, label);
      assert.equal(r.status, want.exit, label);
    }
  });
}

test('-dump writes the graph of the model without the invariant', () => {
  const dump = (cfg: string, args: string[] = [], env = {}) => {
    assert.equal(run(cfg, [...args, '-dump', 'dot,actionlabels', 'g.dot'], env).status, 0);
    return fs.readFileSync(path.join(dir, 'g.dot'), 'utf8');
  };
  const whole = dump('SPECIFICATION Spec');
  for (const [label, env, args] of SETTINGS) assert.equal(dump(NOT_ONE, args, env), whole, label);
});

test('the Java stand-in with -tool: the messages of an initial state and of a step', () => {
  const r = run('INIT Inits NEXT Wrap INVARIANT NotOne PROPERTY Up', ['java', '-cp', 'tla2tools.jar', 'tlc2.TLC', '-tool']);
  assert.equal(r.status, 0);
  assert.match([...r.stdout.matchAll(/STARTMSG (\d+)/g)].map(m => m[1]).join(' '), / 2185 2189 2107 2191 2112 2121 2217 2217 2193 /);
});

test('the workers go on after a violation, which is printed before a later check of temporal properties', () => {
  const env = { EVERYSTATE_PAR_MIN: '1', EVERYSTATE_PAR_DEBUG: '1', EVERYSTATE_LNCHECK_FIRST: '2' };
  // (Ratio cannot be evaluated on a step that violates Up)
  assert.match(run('INIT Inits NEXT Next INVARIANT NotOne PROPERTY Up Ratio', ['-workers', '2'], env).stderr, /^par: 3 levels, .* 0 handed back$/m);
  for (const dump of [[], ['-dump', 'g']]) {
    const order = (n: string) => run(NOT_ONE + ' PROPERTY Often', [...dump, '-workers', n], env).stdout.match(/^(Error: Invariant|Checking|State \d.*|\/\\.*)/gm);
    assert.deepEqual(order('2'), order('1'));
  }
});

test('-simulate and -generate go on with the next behaviour, but not after an initial state', () => {
  for (const mode of ['-simulate', '-generate']) {
    for (const [cfg, error] of [['INVARIANT NotOne', 'Invariant NotOne is violated.'], ['PROPERTY Even', 'Action property Even is violated.'], ['', 'Deadlock reached.']]) {
      const r = run('INIT Init NEXT Grow ' + cfg, [mode, 'num=5']);
      assert.deepEqual([r.status, count(r.stdout, error), count(r.stdout, 'The number of states generated')], [0, 5, 6]);
    }
    assert.equal(run('INIT Inits NEXT Grow INVARIANT NotOne', [mode, 'num=5']).status, 12);
  }
});

test('-json has the first violation with the final counts, unless an error ends the run', () => {
  for (const cfg of [NOT_ONE, 'SPECIFICATION Spec PROPERTY Up', 'INIT Inits NEXT Next INVARIANT NotOne', 'INIT Init NEXT Grow INVARIANT NotOne']) {
    for (const [label, env, args] of SETTINGS) {
      const r = run(cfg, [...args, '-json'], env), first = exec(['-json', 'Past.tla']);
      const got = JSON.parse(r.stdout);
      assert.deepEqual(got, { ...JSON.parse(first.stdout), generated: got.generated, depth: got.depth, distinct: 12, queue: 0 }, label);
      assert.equal(r.status, first.status, label);
    }
  }
  const result = (r: ReturnType<typeof run>) => [r.status, JSON.parse(r.stdout).status];
  assert.deepEqual(result(run('SPECIFICATION Spec', ['-json'])), [0, 'ok']);
  assert.deepEqual(result(run('INIT Init NEXT Fails INVARIANT NotOne', ['-json'])), [75, 'error']);
  assert.deepEqual(result(run('INIT Init NEXT Grow INVARIANT NotOne', ['-json', '-simulate', 'num=5'])), [12, 'invariant']);
});

test('everystate test does not take a run with violations for ok', () => {
  const cases = [
    ['ok', 'SPECIFICATION Spec'],
    ['safety', NOT_ONE],
    ['safety', 'INIT Inits NEXT Wrap INVARIANT NotOne'],
    ['safety', 'INIT Init NEXT Grow INVARIANT NotOne'],
    ['exit:75', 'INIT Init NEXT Fails INVARIANT NotOne'],
    ['liveness', 'SPECIFICATION Spec PROPERTY Up'],
    ['deadlock', 'INIT Init NEXT Grow', '-simulate', 'num=2'],
  ];
  for (const [outcome, cfg, ...args] of cases) {
    config(cfg);
    for (const form of [[], ['-tool'], ['-json']]) {
      const r = exec(['test', '--no-history', '--out', 'logs', 'Past.tla', '--', '-continue', ...form, ...args]);
      assert.deepEqual([JSON.parse(r.stdout.split('\n')[0]).got, r.status], [outcome, outcome === 'ok' ? 0 : 1], `${cfg} ${form}`);
    }
  }
});

test('100,000 violations do not take quadratic time', () => {
  const many = (spec: string, ...args: string[]) => {
    fs.writeFileSync(path.join(dir, 'Many.cfg'), `SPECIFICATION ${spec} INVARIANT Inv`);
    return exec(['-continue', '-deadlock', ...args, 'Many.tla']).stdout;
  };
  for (const n of ['1', '2']) {
    for (const spec of ['Wide', 'Fan']) assert.equal(count(many(spec, '-coverage', '1', '-workers', n), 'Invariant Inv is violated.'), 100_000, spec);
    assert.equal(JSON.parse(many('Deep', '-json', '-workers', n)).distinct, 100_001);
  }
});
