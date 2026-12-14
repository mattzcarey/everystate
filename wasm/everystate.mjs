// everystate as WebAssembly: `conform(...)` for trace conformance, and the same
// `check({ root, modules, config, deadlock?, simulate?, print? })` API as the
// TypeScript package's index.ts, backed by the Rust engine. Works in Node and Bun out of the box (the
// .wasm file next to this module is read synchronously); in a browser or worker call `init()` first
// with the compiled module, its bytes, or a fetch() Response.
//
// Differences from the TypeScript API: a trace state is an array of already formatted values (one
// string per variable, in `model.vars` order), so `fmt` is the identity on them; `model` only carries
// `vars`. Every call runs in a fresh WebAssembly instance (string ordering starts from scratch, as
// `resetInterning()` does in TypeScript) and its memory is released afterwards.
//
// `check({ ..., store })` keeps the states found in a SQLite database instead of the instance's memory:
// `store` is anything with a synchronous `exec(query, ...bindings)` that returns the rows of the result
// (objects by column name, or arrays), which is the interface of a Durable Object's `ctx.storage.sql`.

let compiled = null;

/** Optional: provide the compiled module (WebAssembly.Module, bytes, or a Response / Promise of one). */
export async function init(source) {
  source = await source;
  if (source instanceof WebAssembly.Module) compiled = source;
  else if (typeof Response !== 'undefined' && source instanceof Response) compiled = await WebAssembly.compile(await source.arrayBuffer());
  else if (source) compiled = await WebAssembly.compile(source);
  else compiled = load();
  return compiled;
}

function load() {
  if (compiled) return compiled;
  const url = new URL('./everystate.wasm', import.meta.url);
  let bytes;
  if (typeof process !== 'undefined' && process.getBuiltinModule) bytes = process.getBuiltinModule('node:fs').readFileSync(url);
  else if (typeof Bun !== 'undefined' || typeof process !== 'undefined') bytes = globalThis.require?.('node:fs').readFileSync(url);
  if (!bytes) throw new Error('everystate: call `await init(wasmModuleOrBytes)` before check() in this environment.');
  compiled = new WebAssembly.Module(bytes);
  return compiled;
}

const enc = new TextEncoder(), dec = new TextDecoder();

export class TlaError extends Error {
  constructor(message, kind, exit) { super(message); this.kind = kind; this.exit = exit; }
}

/** Formats a value of a trace state (they are already strings in TLC syntax). */
export const fmt = v => String(v);

/** A fresh instance with the module sources loaded; `put` copies a string into its memory. */
function instantiate(input) {
  const module = load();
  let memory;
  const print = input.print ?? (() => {});
  // The state store's statements (src/store.rs, `sql`), run by `input.store.exec`. An argument is 9 bytes:
  // a tag, then a number (0) or the address and length of a blob (1). Every row that has a blob goes
  // back as (its integer column, the blob). (`>>> 0`: an address above 2 GiB arrives as a negative i32.)
  const queries = new Map();
  const sql = (q, qlen, a, alen) => {
    let query = queries.get(q);
    if (query === undefined) queries.set(q, query = dec.decode(new Uint8Array(memory.buffer, q >>> 0, qlen)));
    const view = new DataView(memory.buffer, a >>> 0, alen), bindings = [];
    for (let i = 0; i < alen; i += 9) {
      if (view.getUint8(i) === 0) { bindings.push(view.getFloat64(i + 1, true)); continue; }
      const p = view.getUint32(i + 1, true), n = view.getUint32(i + 5, true);
      bindings.push(memory.buffer.slice(p, p + n));
    }
    for (const row of input.store.exec(query, ...bindings) ?? []) {
      const [first, data] = Array.isArray(row) ? row : [row.first, row.data];
      if (data === undefined || data === null) continue;
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const p = ex.es_alloc(bytes.length) >>> 0;
      new Uint8Array(memory.buffer, p, bytes.length).set(bytes);
      ex.es_sql_row(Number(first), p, bytes.length);
    }
  };
  const instance = new WebAssembly.Instance(module, {
    env: {
      es_print: (ptr, len) => print(dec.decode(new Uint8Array(memory.buffer, ptr >>> 0, len))),
      es_now: () => Date.now(),
      es_sql: sql,
    },
  });
  const ex = instance.exports;
  memory = ex.memory;
  const put = s => {
    const b = enc.encode(s);
    const p = ex.es_alloc(b.length) >>> 0;
    new Uint8Array(memory.buffer, p, b.length).set(b);
    return [p, b.length];
  };
  for (const [name, src] of Object.entries(input.modules)) ex.es_add_module(...put(name), ...put(src));
  const result = p => JSON.parse(dec.decode(new Uint8Array(memory.buffer, p >>> 0, ex.es_result_len())));
  return { ex, put, result };
}

// The JavaScript engine's call stack ran out, by its message ("Maximum call stack size exceeded" in V8
// and JavaScriptCore, "too much recursion" in SpiderMonkey): no other RangeError is a stack overflow.
const isStackOverflow = e => (e instanceof RangeError || e?.name === 'InternalError') && /call stack|too much recursion/i.test(e.message);
// The module stopped itself (`unreachable`: an allocation failed, or a panic) or was stopped by the
// engine. The instance is lost.
const isTrap = e => typeof WebAssembly !== 'undefined' && e instanceof WebAssembly.RuntimeError;
// An address outside the memory is the module's own stack running out: it is the first 64 MiB of the
// memory and grows down, past address 0 ("memory access out of bounds" in V8, "index out of bounds" in
// SpiderMonkey, "Out of bounds memory access" in JavaScriptCore). checkAsync gets there, with its large
// JavaScript stack; a larger one does not help.
const trapMessage = e => /out of bounds/i.test(e.message)
  ? 'Stack overflow while evaluating the specification (recursion too deep): the 64 MiB stack of the WebAssembly module ran out.'
  : `The check was stopped by a WebAssembly trap (${e.message}): it ran out of memory, or this is an internal error of everystate.`;
const STACK_MESSAGE = 'Stack overflow while evaluating the specification (recursion too deep). Re-run with a larger stack.';
// (The engine never returned, so the result is made here. TLC ends with 75 for a StackOverflowError
// while it computes the initial states and with 255 after that; which it was is not known here.
// A trap has the same status: the native binary's for an internal error.)
const STACK_EXIT = 255;

/**
 * Model-check a specification held in memory. With `simulate` (true, or `{ traces?, depth?, seed?, aril? }`)
 * random behaviours are generated and checked instead of the whole state space, as TLC's -simulate does:
 * by default 1000 behaviours of at most 100 steps; `result.seed` repeats the run. With `store` (an object
 * with `exec(query, ...bindings)`, such as a Durable Object's `ctx.storage.sql`) the states found are kept
 * in that SQLite database instead of memory; the result is the same. With `graph` (the name of a variable)
 * the state graph merged on that variable comes back as `graph`, as `-dump projected:VAR` writes it.
 * @param {{root: string, modules: Record<string,string>, config: string, deadlock?: boolean, simulate?: boolean | {traces?: number, depth?: number, seed?: number, aril?: number}, store?: {exec: (query: string, ...bindings: any[]) => Iterable<any>}, graph?: string, print?: (line: string) => void}} input
 */
export function check(input) {
  if (input.store && input.simulate) throw new TypeError('everystate: `store` keeps the states of an exhaustive check and a simulation keeps none; pass one or the other.');
  if (input.store && typeof input.store.exec !== 'function') throw new TypeError('everystate: `store` must have an exec(query, ...bindings) method.');
  const { ex, put, result: read } = instantiate(input);
  if (input.store && !ex.es_check_stored) throw new Error('everystate: this everystate.wasm was built before the state store; rebuild it (sh wasm/build.sh).');
  if (input.graph !== undefined && typeof input.graph !== 'string') throw new TypeError('everystate: `graph` is the name of a variable.');
  if (input.graph !== undefined && input.simulate) throw new TypeError('everystate: `graph` is the state graph of an exhaustive check and a simulation records none; pass one or the other.');
  if (input.graph !== undefined && !ex.es_check_graph) throw new Error('everystate: this everystate.wasm was built before the `graph` option; rebuild it (sh wasm/build.sh).');
  let json;
  try {
    const deadlock = (input.deadlock ?? true) ? 1 : 0;
    const sim = input.simulate === true ? {} : input.simulate;
    const num = v => (typeof v === 'number' ? Math.trunc(v) : NaN);
    json = read(sim
      ? ex.es_simulate(...put(input.root), ...put(input.config), deadlock, num(sim.traces) || 0, Number.isNaN(num(sim.depth)) ? -1 : Math.max(0, Math.min(num(sim.depth), 2 ** 31 - 1)), num(sim.seed), num(sim.aril))
      : input.graph !== undefined
        ? ex.es_check_graph(...put(input.root), ...put(input.config), deadlock, input.store ? 1 : 0, ...put(input.graph))
        : (input.store ? ex.es_check_stored : ex.es_check)(...put(input.root), ...put(input.config), deadlock));
  } catch (e) {
    if (!isStackOverflow(e) && !isTrap(e)) throw e;
    return {
      result: { status: 'error', message: isTrap(e) ? trapMessage(e) : STACK_MESSAGE, exit: STACK_EXIT, generated: 0, distinct: 0, queue: 0, depth: 0 },
      model: { vars: [] },
    };
  }
  if (json.status === 'setup-error') throw new TlaError(json.message, json.kind, json.exit);
  const vars = json.vars ?? [];
  const act = name => (name === null || name === undefined ? null : { name });
  const result = {
    status: json.status, name: json.name, message: json.message, code: json.code, exit: json.exit,
    generated: json.generated, distinct: json.distinct, queue: json.queue, depth: json.depth,
    loopTo: json.loopTo, loopAction: json.status === 'liveness' ? act(json.loopAction) : undefined,
    ...(json.mode === 'simulate' ? { mode: json.mode, traces: json.traces, seed: json.seed, aril: json.aril } : {}),
    trace: json.trace?.map(t => ({ action: act(t.action), state: vars.map(v => t.state[v]) })),
  };
  return { result, model: { vars: vars.map(name => ({ name })) }, ...(json.graph ? { graph: json.graph } : {}) };
}

const PCAL_FLAGS = ['label', 'termination', 'noDoneDisjunct', 'reportLabels'];

/**
 * Translate the PlusCal algorithm in the text of a module to TLA+, as `java pcal.trans` does (same
 * output, including the checksums in the BEGIN TRANSLATION line). Pure: nothing is read or written.
 * @param {string} source the text of the module
 * @param {string[] | {fairness?: 'wf'|'sf'|'wfNext'|'nof', label?: boolean, labelRoot?: string, termination?: boolean, noDoneDisjunct?: boolean, lineWidth?: number, version?: string}} [options]
 *   the translator's command-line options (e.g. `['-wf', '-termination']`) or their object form
 * @returns {{output: string | null, errors: string[], messages: string[]}} the new text of the module
 *   (lines end with "\n"), or `null` with the reasons in `errors`
 */
export function translatePlusCal(source, options = []) {
  let opts = options;
  if (!Array.isArray(options)) {
    opts = [];
    if (options.fairness) opts.push(`-${options.fairness}`);
    for (const f of PCAL_FLAGS) if (options[f]) opts.push(`-${f}`);
    if (options.labelRoot !== undefined) opts.push('-labelRoot', String(options.labelRoot));
    if (options.lineWidth !== undefined) opts.push('-lineWidth', String(options.lineWidth));
    if (options.version !== undefined) opts.push('-version', String(options.version));
  }
  let memory;
  const instance = new WebAssembly.Instance(load(), { env: { es_print: () => {}, es_now: () => Date.now(), es_sql: () => {} } });
  const ex = instance.exports;
  memory = ex.memory;
  const put = s => {
    const b = enc.encode(s);
    const p = ex.es_alloc(b.length) >>> 0;
    new Uint8Array(memory.buffer, p, b.length).set(b);
    return [p, b.length];
  };
  const p = ex.es_pcal(...put(String(source)), ...put(opts.join('\n')));
  const json = JSON.parse(dec.decode(new Uint8Array(memory.buffer, p >>> 0, ex.es_result_len())));
  const errors = [];
  for (const m of json.messages) {
    const e = /^\nUnrecoverable error:\n -- ([^]*)\.\n$/.exec(m);
    if (e) errors.push(e[1]);
  }
  if (json.output === null && errors.length === 0) errors.push(json.messages.join('\n') || 'The translation failed.');
  return { output: json.output, errors, messages: json.messages };
}

/**
 * Trace conformance: is a recorded run of the real system a behaviour of the specification?
 * `trace` is JSON Lines text, the text of a JSON array, or an array of observation objects
 * `{ action?, params?, state? }`. Returns the same object as `everystate conform -json`.
 * @param {{root: string, modules: Record<string,string>, config: string, trace: string | object[], hidden?: number, stutter?: boolean, behavior?: boolean, constraints?: boolean, limit?: number, print?: (line: string) => void}} input
 */
export function conform(input) {
  const { ex, put, result: read } = instantiate(input);
  const trace = typeof input.trace === 'string' ? input.trace : input.trace.map(o => JSON.stringify(o)).join('\n');
  const flags = (input.stutter ? 1 : 0) | (input.behavior ? 2 : 0) | (input.constraints === false ? 4 : 0);
  let json;
  try {
    json = read(ex.es_conform(...put(input.root), ...put(input.config), ...put(trace), input.hidden ?? 0, input.limit ?? 0, flags));
  } catch (e) {
    if (!isStackOverflow(e) && !isTrap(e)) throw e;
    return { status: 'error', message: isTrap(e) ? trapMessage(e) : STACK_MESSAGE, exit: STACK_EXIT, observations: 0, ignored: 0, matched: 0, candidates: 0 };
  }
  if (json.status === 'setup-error') throw new TlaError(json.message, json.kind, json.exit);
  return json;
}

/**
 * Like `check`, but (under Node) runs in a worker thread with a large call stack, because WebAssembly
 * recursion uses the JavaScript engine's stack: the default ~1 MB allows roughly 500-1000 nested TLA+
 * operator applications, 256 MB allows the evaluator's own limit of 6000. Elsewhere it falls back to `check`.
 */
export async function checkAsync(input, { stackSizeMb = 256 } = {}) {
  const isNode = typeof process !== 'undefined' && process.versions?.node && !process.versions.bun && typeof Deno === 'undefined';
  if (!isNode) return check(input);
  if (input.store) throw new TypeError('everystate: a `store` cannot be handed to the worker thread of checkAsync; use check().');
  const { Worker } = await import('node:worker_threads');
  const { print, ...plain } = input;
  // The worker is handed the compiled module (the one given to `init`, if any) instead of compiling its
  // own: a Node process that compiles it in worker after worker keeps growing (145 MB after 10,000 calls,
  // against 113 MB and level this way), and a short call took nearly twice as long.
  const code = `
    import { parentPort, workerData } from 'node:worker_threads';
    const { check, init } = await import(workerData.url);
    await init(workerData.module);
    const out = check({ ...workerData.input, print: line => parentPort.postMessage({ line }) });
    parentPort.postMessage({ out });`;
  const module = load();
  return new Promise((resolve, reject) => {
    const w = new Worker(code, { eval: true, type: 'module', workerData: { url: import.meta.url, module, input: plain }, resourceLimits: { stackSizeMb } });
    w.on('message', m => { if (m.line !== undefined) print?.(m.line); else resolve(m.out); });
    w.on('error', reject);
  });
}

// The command's exit statuses by outcome (src/suite.rs, `outcome_of_exit`).
const OUTCOMES = { 0: 'ok', 10: 'assume', 11: 'deadlock', 12: 'safety', 13: 'liveness', 150: 'parse-error' };
const outcomeOf = code => OUTCOMES[code] ?? `exit:${code}`;
const expectOf = e => {
  if (e === undefined || e === null) return 'ok';
  if (typeof e === 'number') return outcomeOf(e);
  const named = { ok: 0, assume: 10, assumption: 10, deadlock: 11, safety: 12, liveness: 13, 'parse-error': 150 }[e];
  if (named !== undefined) return outcomeOf(named);
  const n = /^(?:exit:)?(-?\d+)$/.exec(e);
  if (!n) throw new TypeError(`everystate: unknown expected outcome ${JSON.stringify(e)} (ok, deadlock, safety, liveness, assume, parse-error or exit:N)`);
  return outcomeOf(Number(n[1]));
};

/**
 * Runs a suite of checks from files (Node only) and reports, for each, whether it ended as expected.
 * A check is a path (a .tla file, checked with SPEC.cfg and every SPEC.*.cfg next to it; a .cfg file;
 * a directory; with the native binary also a glob) or `{ spec, cfg?, args?, expect?, timeout? }`.
 * With the native binary (`options.binary`, `EVERYSTATE_BINARY` or the one in the package) this is
 * `everystate test`: each check is its own process, as the command runs it. Without one (or with
 * `binary: false`) each check runs in the WebAssembly module, compiled once, in a fresh instance in a
 * worker thread, `jobs` at a time; that has only `-deadlock`, and there is no log file.
 * @returns {Promise<{results: object[], summary: object}>} the JSON lines of `everystate test`, in
 *   the order of the checks; `summary.exit` is the command's exit status
 */
export async function checkSuite(checks, options = {}) {
  const fs = await import('node:fs'), path = await import('node:path'), os = await import('node:os');
  const exe = process.platform === 'win32' ? 'everystate.exe' : 'everystate';
  let bin = options.binary ?? process.env.EVERYSTATE_BINARY;
  if (bin === undefined) {
    const own = (await import('node:url')).fileURLToPath(new URL(`../native/${process.platform}-${process.arch}/${exe}`, import.meta.url));
    bin = fs.existsSync(own) ? own : false;
  }
  const jobs = options.jobs ?? (os.availableParallelism?.() ?? os.cpus().length);
  if (bin) return suiteNative(bin, checks, { ...options, jobs });
  return suiteWasm(checks, { ...options, jobs }, fs, path);
}

async function suiteNative(bin, checks, options) {
  const { spawn } = await import('node:child_process');
  const args = ['test', '--format', 'jsonl', '--jobs', String(options.jobs)];
  if (options.timeout) args.push('--timeout', String(options.timeout));
  if (options.mem) args.push('--mem', String(options.mem));
  if (options.out) args.push('--out', options.out);
  if (options.junit) args.push('--junit', options.junit);
  if (options.history === false) args.push('--no-history');
  else if (options.history) args.push('--history', options.history);
  const listed = checks.filter(c => typeof c !== 'string');
  for (const c of checks) if (typeof c === 'string') args.push(c);
  if (listed.length) args.push('--manifest', '-');
  const child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdin.on('error', () => {});
  child.stdin.end(listed.length ? JSON.stringify(listed) : '');
  const parsed = [];
  let out = '', err = '';
  child.stdout.setEncoding('utf8').on('data', d => {
    out += d;
    for (let nl; (nl = out.indexOf('\n')) >= 0; out = out.slice(nl + 1)) {
      const r = JSON.parse(out.slice(0, nl));
      parsed.push(r);
      if (r.type === 'check') options.onResult?.(r);
    }
  });
  child.stderr.setEncoding('utf8').on('data', d => { err += d; });
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
  const summary = parsed.find(r => r.type === 'summary');
  if (!summary) throw new Error(`everystate test: ${err.trim() || `ended with status ${code}`}`);
  const results = parsed.filter(r => r.type === 'check').sort((a, b) => a.n - b.n);
  return { results, summary };
}

async function suiteWasm(checks, options, fs, path) {
  const list = [];
  const configsOf = tla => {
    const dir = path.dirname(tla), stem = path.basename(tla, '.tla');
    const names = fs.readdirSync(dir).filter(f => f.endsWith('.cfg') && (f === `${stem}.cfg` || f.startsWith(`${stem}.`))).sort();
    return names.sort((a, b) => (b === `${stem}.cfg`) - (a === `${stem}.cfg`)).map(f => path.join(dir, f));
  };
  // a directory: every module in it and below with a config, as `everystate test` finds them (its
  // configs come with the module, so a .cfg in it is not a check of its own)
  const add = (p, named) => {
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      for (const f of fs.readdirSync(p).sort()) {
        const q = path.join(p, f);
        if (!f.startsWith('.') && (f.endsWith('.tla') || fs.statSync(q).isDirectory())) add(q, false);
      }
    } else if (p.endsWith('.cfg')) {
      list.push({ spec: path.join(path.dirname(p), path.basename(p).split('.')[0] + '.tla'), cfg: p });
    } else if (p.endsWith('.tla')) {
      const cfgs = configsOf(p);
      if (!cfgs.length && named) list.push({ spec: p });
      for (const cfg of cfgs) list.push({ spec: p, cfg });
    } else if (named) throw new Error(`everystate: ${p}: the WebAssembly build takes .tla and .cfg files and directories`);
  };
  for (const c of checks) {
    if (typeof c === 'string') add(c, true);
    else {
      const spec = c.spec.endsWith('.tla') ? c.spec : `${c.spec}.tla`, own = spec.slice(0, -4) + '.cfg';
      list.push({ ...c, spec, cfg: c.cfg ?? (fs.existsSync(own) ? own : undefined) });
    }
  }
  const module = load();
  const { Worker } = await import('node:worker_threads');
  // a fresh instance of the compiled module in a worker of its own, with a large stack (see checkAsync)
  const code = `
    import { parentPort, workerData } from 'node:worker_threads';
    const { check, init, TlaError } = await import(workerData.url);
    await init(workerData.module);
    try { parentPort.postMessage({ result: check(workerData.input).result }); }
    catch (e) { parentPort.postMessage(e instanceof TlaError ? { setup: { message: e.message, exit: e.exit } } : { crash: String(e?.message ?? e) }); }`;
  const one = (c, n) => new Promise(resolve => {
    const t0 = performance.now();
    const expected = expectOf(c.expect);
    const done = (got, exit, summary, distinct = null) => resolve({
      type: 'check', n, spec: c.spec, cfg: c.cfg ?? null, args: c.args ?? [], expected, got, exit, pass: got === expected,
      wall_ms: Math.round((performance.now() - t0) * 10) / 10, peak_rss_kb: null, distinct, summary, log: null,
    });
    const bad = (c.args ?? []).find(a => a !== '-deadlock');
    if (bad) return done('error', null, `the WebAssembly build does not have the option ${bad}; it has -deadlock. The native binary has the others.`);
    let input;
    try {
      const dir = path.dirname(path.resolve(c.spec)), root = path.basename(c.spec, '.tla');
      const modules = {};
      for (const f of fs.readdirSync(dir)) if (f.endsWith('.tla')) modules[f.slice(0, -4)] = fs.readFileSync(path.join(dir, f), 'utf8');
      const config = fs.readFileSync(c.cfg ?? path.join(dir, `${root}.cfg`), 'utf8');
      input = { root, modules, config, deadlock: !(c.args ?? []).includes('-deadlock') };
    } catch (e) {
      return done('error', null, e.message);
    }
    const w = new Worker(code, { eval: true, type: 'module', workerData: { url: import.meta.url, module, input }, resourceLimits: { stackSizeMb: 256 } });
    const timeout = c.timeout ?? options.timeout;
    const timer = timeout ? setTimeout(() => { w.terminate(); done('timeout', null, `stopped after ${timeout} s`); }, timeout * 1000) : null;
    w.on('message', m => {
      clearTimeout(timer);
      w.terminate();
      const r = m.result;
      if (r) done(outcomeOf(r.exit), r.exit, r.message ?? (r.status === 'ok' ? `${r.generated} states generated, ${r.distinct} distinct states found, ${r.queue} states left on queue.` : `${r.status} ${r.name ?? ''}`.trim()), r.distinct ?? null);
      else if (m.setup) done(outcomeOf(m.setup.exit), m.setup.exit, m.setup.message);
      else done('error', null, m.crash);
    });
    w.on('error', e => { clearTimeout(timer); done('error', null, String(e?.message ?? e)); });
  });
  const t0 = performance.now();
  const results = new Array(list.length);
  let next = 0;
  const lane = async () => {
    while (next < list.length) {
      const i = next++;
      results[i] = await one(list[i], i + 1);
      options.onResult?.(results[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(options.jobs, list.length)) }, lane));
  const passed = results.filter(r => r.pass).length, errors = results.filter(r => r.got === 'error').length;
  const failed = results.length - passed - errors;
  const summary = {
    type: 'summary', checks: results.length, passed, failed, errors, not_run: 0, interrupted: false,
    wall_ms: Math.round((performance.now() - t0) * 10) / 10, jobs: options.jobs, mem_budget_kb: null,
    exit: errors ? 2 : failed ? 1 : 0, logs: null,
  };
  return { results, summary };
}
