//! everystate: a TLA+ model checker (TLC-compatible). The core is free of direct file-system, clock
//! and process access (see `host`), so it also builds for WebAssembly.
//!
//! One check per process: a check frees neither what it parsed nor the string table, whose order the
//! next check in the same process would inherit (ARCHITECTURE.md, "One check per process").
mod ast;
mod bundled;
mod cfg;
mod checker;
mod codec;
mod cli;
mod community;
mod compile;
mod conform;
mod continuation;
mod eval;
mod hashcons;
mod host;
mod intern;
mod lexer;
mod liveness;
mod memlimit;
mod model;
mod modules;
#[cfg(not(target_arch = "wasm32"))]
mod par;
mod parser;
mod pcal;
mod pprint;
mod scopes;
mod simulate;
mod special;
mod states;
mod stdlib;
mod stepcache;
mod stepmemo;
mod store;
#[cfg(not(target_arch = "wasm32"))]
mod suite;
mod symmetry;
mod tlcstrings;
mod tshash;
mod value;
#[cfg(target_arch = "wasm32")]
mod wasm;

// The command (main.rs) is the only user of the library; the WebAssembly build exports its own entry
// points (wasm.rs). Private modules let the compiler report what nothing uses.
pub use cli::{run_cli, run_java_shim};
pub use eval::set_stack_limit;
#[cfg(not(target_arch = "wasm32"))]
pub use host::{exit_now, NativeHost};
pub use pprint::ppr_width;
#[cfg(not(target_arch = "wasm32"))]
pub use suite::run as run_suite;
