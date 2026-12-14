#!/usr/bin/env node
// Minimal command line for the WebAssembly build (what the `everystate` command falls back to where there
// is no native binary, bin/everystate.mjs; also used by bench.mjs): reads the spec, the modules next
// to it and the config from disk, runs check() and prints one JSON line like `everystate -json`.
// usage: node wasm/cli.mjs [-config FILE] [-deadlock] [-json] SPEC.tla
//        node wasm/cli.mjs conform [-config FILE] [-hidden N] [-stutter] [-behavior] [-limit N] [-noconstraints] [-json] -trace TRACE SPEC.tla
// Any other option of the native binary is refused (exit status 1, as an option the native binary does
// not know): a check that went on without `-simulate` would answer another question.
import fs from 'node:fs';
import path from 'node:path';
import { check, conform, TlaError } from './everystate.mjs';
const argv = process.argv.slice(2);
if (argv[0] === 'pcal') {
  console.error('everystate: the pcal command needs the native binary; from JavaScript, translatePlusCal() of this package translates the text of a module.');
  process.exit(1);
}
if (argv[0] === 'test' && argv.length > 1) {
  console.error('everystate: the test command needs the native binary; from JavaScript, checkSuite() of this package runs a suite in the WebAssembly build.');
  process.exit(2);
}
const conformMode = argv[0] === 'conform' && argv.length > 1;
if (conformMode) argv.shift();
const opts = {};
let trace = null;
let config = null, deadlock = true, spec = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '-config') config = argv[++i];
  else if (!conformMode && argv[i] === '-deadlock') deadlock = false;
  else if (conformMode && argv[i] === '-trace') trace = argv[++i];
  else if (conformMode && (argv[i] === '-hidden' || argv[i] === '-limit')) opts[argv[i].slice(1)] = Number(argv[++i]);
  else if (conformMode && argv[i] === '-stutter') opts.stutter = true;
  else if (conformMode && (argv[i] === '-behavior' || argv[i] === '-behaviour')) opts.behavior = true;
  else if (conformMode && argv[i] === '-noconstraints') opts.constraints = false;
  else if (argv[i] === '-json') continue; // the only output there is
  else if (!argv[i].startsWith('-')) { if (spec && conformMode) trace ??= argv[i]; else spec = argv[i]; }
  else {
    console.error(`everystate: the WebAssembly build does not have the option ${argv[i]}; it has ${conformMode ? '-config FILE, -trace FILE, -hidden N, -limit N, -stutter, -behavior, -noconstraints' : '-config FILE, -deadlock'} and -json. The native binary has the others.`);
    process.exit(1);
  }
}
if (!spec) { console.error('usage: node wasm/cli.mjs [-config FILE] [-deadlock] SPEC.tla'); process.exit(1); }
const dir = path.dirname(path.resolve(spec)), root = path.basename(spec, '.tla');
const modules = {};
for (const f of fs.readdirSync(dir)) if (f.endsWith('.tla')) modules[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f), 'utf8');
const cfg = fs.readFileSync(config ?? path.join(dir, root + '.cfg'), 'utf8');
if (conformMode) {
  if (!trace) { console.error('usage: node wasm/cli.mjs conform [-config FILE] -trace TRACE SPEC.tla'); process.exit(1); }
  let result, code;
  try {
    // (a trace that cannot be read never reaches the engine: 21 is its status for a trace error)
    ({ exit: code, ...result } = fs.existsSync(trace)
      ? conform({ root, modules, config: cfg, trace: fs.readFileSync(trace, 'utf8'), ...opts, print: l => console.log(l) })
      : { status: 'trace-error', message: `cannot read the trace file ${trace}`, exit: 21 });
  } catch (e) {
    result = { status: 'setup-error', kind: e.kind, message: e.message };
    code = setupExit(e);
  }
  console.log(JSON.stringify(result));
  process.exit(code ?? stale());
}
try {
  const { result } = check({ root, modules, config: cfg, deadlock, print: l => console.log(l) });
  console.log(JSON.stringify({ status: result.status, name: result.name, message: result.message, generated: result.generated, distinct: result.distinct, queue: result.queue, depth: result.depth }));
  process.exitCode = result.exit ?? stale();
} catch (e) {
  console.log(JSON.stringify({ status: 'setup-error', kind: e.kind, message: e.message }));
  process.exit(setupExit(e));
}
// The exit status is the native binary's, and the engine is its one owner (src/cli.rs, `exit_of` and
// `setup_error_json`): every result and every TlaError carries it as `exit`. No table of it here.
// (255: an exception that is not the engine's, as the native binary's internal error.)
function setupExit(e) {
  return e instanceof TlaError ? e.exit ?? stale() : 255;
}
function stale() {
  console.error('everystate: this everystate.wasm was built before it reported the exit status; rebuild it (sh wasm/build.sh).');
  return 255;
}
