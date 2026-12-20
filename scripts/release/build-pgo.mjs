// Builds target/TARGET/release/everystate with profile-guided optimisation: a build that counts what it
// executes checks this repository's test models, and the counts guide the real build. Fails unless the
// real build then gives the same results on them.
// usage: node scripts/release/build-pgo.mjs TARGET    (one this machine can run; needs `rustup component add llvm-tools`)
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cases } from '../../test/regress/cases.mjs';

const target = process.argv[2];
assert.ok(target, 'usage: node scripts/release/build-pgo.mjs TARGET');
const repo = path.resolve(import.meta.dirname, '../..');
const work = path.join(repo, 'target/pgo');
const read = file => fs.readFileSync(path.join(repo, 'test', file), 'utf8');

// The regression cases reach most of the evaluator; these models are large enough to show what is hot in a search.
const GOSSIP = 'CONSTANTS N = 3 K = 1 Cap = 2 SPECIFICATION Spec INVARIANT TypeOK';
const BASE = 'CONSTANTS N = 20 P = {a, b, c} SPECIFICATION Spec INVARIANT TypeOK';
const SEARCHES = [
  ['conform/TwoPhase', 'CONSTANT RM = {a, b, c, d, e, f} SPECIFICATION TPSpec INVARIANT TPTypeOK'],
  ['liveness/Gossip', GOSSIP],
  ['liveness/Gossip', `${GOSSIP} PROPERTY Converge Spread`],
  ['liveness/Refines', 'CONSTANT N = 6 SPECIFICATION Spec PROPERTY Liveness Refinement'],
  ['liveness/Padded', 'CONSTANTS N = 5 K = 5 P = 20 SPECIFICATION Fair PROPERTY Finishes VIEW View'],
  ['workers/Base', `${BASE} CONSTRAINT Cons`],
  ['workers/Base', `${BASE} SYMMETRY Perms`],
];

function build(...rustflags) {
  const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: rustflags.join('\x1f') };
  execFileSync('cargo', ['build', '--locked', '--release', '--bin', 'everystate', '--target', target, '--target-dir', 'target'], { cwd: repo, env, stdio: 'inherit' });
}

/** The exit status and the state counts of every model, with the binary built last. */
function checkModels() {
  const results = [];
  const check = (name, files, args, env) => {
    const cwd = fs.mkdtempSync(path.join(work, 'model-'));
    for (const [file, text] of files) fs.writeFileSync(path.join(cwd, path.basename(file)), text);
    const r = spawnSync(path.join(repo, 'target', target, 'release/everystate'), ['-config', 'model.cfg', ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 600_000 });
    // (a crash is a signal, or on Windows a large status)
    assert.ok(r.status !== null && r.status <= 255, `${name}: ${r.error ?? r.signal ?? r.status}`);
    results.push(`${name}: exit ${r.status}, ${/^\d+ states generated, \d+ distinct/m.exec(r.stdout)}`);
    return r;
  };
  for (const [spec, cfg] of SEARCHES) {
    for (const [args, env] of [[[]], [['-workers', '2']], [[], { EVERYSTATE_EVAL: 'tree' }]]) {
      const r = check(spec, [['model.cfg', cfg]], [...args, '-deadlock', path.join(repo, 'test', spec)], env);
      assert.equal(r.status, 0, r.stdout);
    }
  }
  for (const c of cases) {
    const tla = c.tla ?? read(`regress/${c.file}`);
    const root = /MODULE (\w+)/.exec(tla)[1] + '.tla';
    const cfg = c.cfg ?? read(`regress/${c.file.replace(/\.tla$/, '.cfg')}`);
    check(c.name, [[root, tla], ['model.cfg', cfg], ...(c.also ?? []).map(f => [f, read(`regress/${f}`)])], [root]);
  }
  return results;
}

const counts = path.join(work, 'counts'), profile = path.join(work, 'everystate.profdata');
const llvmProfdata = path.join(execFileSync('rustc', ['--print', 'target-libdir'], { encoding: 'utf8' }).trim(), '../bin/llvm-profdata');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
build(`-Cprofile-generate=${counts}`, '--cfg=pgo_training');
const before = checkModels();
assert.ok(fs.readdirSync(counts).some(f => fs.statSync(path.join(counts, f)).size > 0), 'the training build wrote no counts');
execFileSync(llvmProfdata, ['merge', '-o', profile, counts], { stdio: 'inherit' });
build(`-Cprofile-use=${profile}`);
assert.deepEqual(checkModels(), before);
console.log(`Built for ${target} with the profile of ${before.length} runs; their results are unchanged.`);
