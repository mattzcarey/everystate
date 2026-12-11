#!/usr/bin/env node
// Launcher: runs the prebuilt native binary for this platform (shipped in ../native/<platform>-<arch>/),
// or falls back to the WebAssembly build, which only prints a JSON result and refuses the options it
// does not have (wasm/cli.mjs).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const exe = process.platform === 'win32' ? 'everystate.exe' : 'everystate';

function nativeBinary() {
  if (process.env.EVERYSTATE_BINARY) return process.env.EVERYSTATE_BINARY;
  const file = path.join(import.meta.dirname, '..', 'native', `${process.platform}-${process.arch}`, exe);
  if (!fs.existsSync(file)) return null;
  try { fs.accessSync(file, fs.constants.X_OK); } catch { try { fs.chmodSync(file, 0o755); } catch {} }
  return file;
}

const args = process.argv.slice(2);

const bin = nativeBinary();
if (bin) {
  // The checker runs as a child that is told of the signals this process is sent, so that kill,
  // timeout and a cancelled job stop the check and not just the launcher. (A synchronous spawn keeps
  // Node from seeing a signal until the child has ended.) This process ends as the child did.
  const child = spawn(bin, args, { stdio: 'inherit' });
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  for (const s of signals) process.on(s, () => child.kill(s));
  child.on('error', e => { console.error(`everystate: cannot run ${bin}: ${e.message}`); process.exit(1); });
  child.on('exit', (code, signal) => {
    if (!signal) process.exit(code ?? 1);
    for (const s of signals) process.removeAllListeners(s);
    process.kill(process.pid, signal);
  });
} else {
  console.error(`everystate: no prebuilt binary for ${process.platform}-${process.arch}; using the WebAssembly build (JSON output only).`);
  process.argv = [process.argv[0], process.argv[1], ...args];
  await import('../wasm/cli.mjs');
}
