//! `everystate test`: runs a suite of checks and reports, for each, whether it ended as expected.
//!
//! The runner never reads TLA+ itself. Each check is a child process of this same binary with the
//! normal command line (`everystate [ARGS] [-config CFG] SPEC`), so its output is exactly what that
//! command prints (it goes to a log file), a crash or an out-of-memory kill ends only that check, and
//! every check starts from a fresh string table (ARCHITECTURE.md, "One check per process"). The runner
//! decides only when each child starts:
//!
//! - longest first, by the wall time recorded for the same check in a history file, when there is one
//!   (a check never seen counts as `UNKNOWN_MS`);
//! - at most `--jobs` at a time (default: the cores this process may use);
//! - only while the memory the running checks are expected to need, plus the next one's, stays within
//!   a budget: `--mem`, else 3/4 of the smaller of the cgroup's `memory.max` and `MemAvailable`
//!   (Linux; no budget elsewhere). A check is expected to need its recorded peak RSS plus a fifth, or
//!   `DEFAULT_KB`, and on Linux at least what it uses now. A check that fits nowhere runs alone.
//!
//! It never adds `-workers`: the banner prints the worker count, so the output would change.
//!
//! Output: a JSON line per check as it ends and a summary line (human-readable lines when standard
//! output is a terminal, or with `--format human`), optionally a JUnit file. Exit status: 0 every
//! check ended as expected, 1 one did not, 2 the suite could not be run as asked (an option, a
//! manifest, a child that could not be started), 3 interrupted.
use crate::conform::{json_str, parse_trace_entries, Json};
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{IsTerminal, Write};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

/// Expected peak RSS of a check that has no history (kB). A small spec peaks near 20 MB.
const DEFAULT_KB: u64 = 64 << 10;
/// Expected wall time of a check that has no history (ms): such a check starts after the ones
/// recorded as longer and before the short ones, since it is the one that can surprise.
const UNKNOWN_MS: f64 = 1000.0;
/// Entries kept in the history file.
const HISTORY_MAX: usize = 10_000;

const USAGE: &str = "Usage: everystate test [options] PATH|GLOB|MANIFEST.json ... [-- ARGS...]

Runs every check as its own `everystate` process and reports whether each ended as expected.

  PATH or GLOB         a .tla file (checked with SPEC.cfg and every SPEC.*.cfg next to it), a .cfg
                       file (checked with the module named before its first dot), or a directory
                       (every .tla in it and below that has such a .cfg); * ? and ** are expanded
  MANIFEST.json        checks listed in JSON: an array (or {\"checks\": [...]}) of objects
                       {\"spec\", \"cfg\"?, \"args\"?, \"expect\"?, \"timeout\"?}; paths are relative to
                       the manifest, where each check also runs. --manifest FILE (- for standard input)
                       reads one whatever its name.
  -- ARGS...           options for every check (e.g. -- -deadlock); never -workers unless given
  --expect OUTCOME     expected outcome of the PATH checks (default ok): ok, deadlock, safety,
                       liveness, assume, parse-error or exit:N
  -j, --jobs N         checks run at once (default: the number of cores)
  --timeout SECS       stop a check after SECS seconds (outcome: timeout)
  --mem SIZE           memory budget of the running checks, e.g. 2G or 512M (default: 3/4 of the
                       cgroup limit or of the available memory, Linux)
  --format jsonl|human output format (default: human on a terminal, else jsonl)
  --junit FILE         also write a JUnit XML report
  --out DIR            directory for the logs (default: a new directory in the temporary directory)
  --history FILE       where the wall time and peak memory of each check are kept, for ordering
                       (default: everystate/test-history.tsv in the user's cache directory)
  --no-history         neither read nor write a history

Each JSON line: type, n, spec, cfg, args, expected, got, exit, pass, wall_ms, peak_rss_kb, distinct,
summary (the error line of the check), log (its full output). Then a line of type summary.
Exit status: 0 every check ended as expected, 1 one did not, 2 the suite could not be run, 3 interrupted.
";

static INTERRUPTED: AtomicBool = AtomicBool::new(false);

struct Check {
    /// The spec and the config as shown (relative to the runner's directory when they were given so).
    spec: String,
    cfg: Option<String>,
    /// The directory the child runs in (None: the runner's), and the spec and `-config` it is given.
    dir: Option<String>,
    spec_arg: String,
    cfg_arg: Option<String>,
    args: Vec<String>,
    expect: String,
    timeout: Option<Duration>,
}

impl Check {
    fn key(&self, cwd: &str) -> String {
        let dir = match &self.dir {
            Some(d) if is_absolute(d) => d.clone(),
            Some(d) => join(cwd, d),
            None => cwd.to_string(),
        };
        let k = format!("{}|{}|{}|{}", dir, self.spec_arg, self.cfg_arg.as_deref().unwrap_or(""), self.args.join(" "));
        k.replace(['\t', '\n', '\r'], " ")
    }
}

#[derive(Default)]
struct Outcome {
    got: String,
    exit: Option<i32>,
    wall_ms: f64,
    peak_kb: Option<u64>,
    distinct: Option<u64>,
    summary: String,
    log: String,
    /// The child could not be started (an infrastructure failure, exit status 2).
    infra: bool,
}

fn is_absolute(p: &str) -> bool {
    std::path::Path::new(p).is_absolute() || p.starts_with('/') || p.starts_with('\\')
}

fn join(base: &str, p: &str) -> String {
    if base.is_empty() || base == "." || is_absolute(p) {
        p.to_string()
    } else if base.ends_with('/') || base.ends_with('\\') {
        format!("{}{}", base, p)
    } else {
        format!("{}/{}", base, p)
    }
}

/// (directory, file name) of a path; the directory is "" for a bare name.
fn split(p: &str) -> (&str, &str) {
    match p.rfind(['/', '\\']) {
        Some(0) => (&p[..1], &p[1..]),
        Some(i) => (&p[..i], &p[i + 1..]),
        None => ("", p),
    }
}

/// The outcome an exit status stands for (the command's statuses, src/cli.rs).
fn outcome_of_exit(code: i32) -> String {
    match code {
        0 => "ok".into(),
        10 => "assume".into(),
        11 => "deadlock".into(),
        12 => "safety".into(),
        13 => "liveness".into(),
        150 => "parse-error".into(),
        n => format!("exit:{}", n),
    }
}

/// An expected outcome as written, in the form `outcome_of_exit` gives.
fn parse_expect(s: &str) -> Result<String, String> {
    let code = match s {
        "ok" => 0,
        "assume" | "assumption" => 10,
        "deadlock" => 11,
        "safety" => 12,
        "liveness" => 13,
        "parse-error" => 150,
        _ => match s.strip_prefix("exit:").unwrap_or(s).parse::<i32>() {
            Ok(n) => n,
            Err(_) => return Err(format!("unknown expected outcome {:?} (ok, deadlock, safety, liveness, assume, parse-error or exit:N)", s)),
        },
    };
    Ok(outcome_of_exit(code))
}

/// `2G`, `512M`, `100k` or a number of megabytes, in kB.
fn parse_size(s: &str) -> Option<u64> {
    let t = s.trim().to_ascii_lowercase();
    let t = t.strip_suffix('b').unwrap_or(&t);
    let (num, mul) = match t.chars().last()? {
        'k' => (&t[..t.len() - 1], 1.0),
        'm' => (&t[..t.len() - 1], 1024.0),
        'g' => (&t[..t.len() - 1], 1024.0 * 1024.0),
        't' => (&t[..t.len() - 1], 1024.0 * 1024.0 * 1024.0),
        _ => (t, 1024.0),
    };
    let n: f64 = num.trim().parse().ok()?;
    (n > 0.0).then(|| (n * mul) as u64)
}

// ---------------------------------------------------------------------------------------------
// Finding the checks
// ---------------------------------------------------------------------------------------------

fn wild(s: &str) -> bool {
    s.contains(['*', '?'])
}

/// `*` (any characters) and `?` (one character) against a file name.
fn matches(pat: &[char], name: &[char]) -> bool {
    let (mut p, mut n, mut star, mut mark) = (0, 0, None, 0);
    while n < name.len() {
        if p < pat.len() && (pat[p] == '?' || pat[p] == name[n]) {
            p += 1;
            n += 1;
        } else if p < pat.len() && pat[p] == '*' {
            star = Some(p);
            mark = n;
            p += 1;
        } else if let Some(s) = star {
            p = s + 1;
            mark += 1;
            n = mark;
        } else {
            return false;
        }
    }
    pat[p..].iter().all(|c| *c == '*')
}

fn entries(dir: &str) -> Vec<(String, bool)> {
    let mut v: Vec<(String, bool)> = match std::fs::read_dir(if dir.is_empty() { "." } else { dir }) {
        Ok(rd) => rd.filter_map(|e| e.ok()).map(|e| (e.file_name().to_string_lossy().into_owned(), e.path().is_dir())).collect(),
        Err(_) => vec![],
    };
    v.sort();
    v
}

/// The paths a pattern matches, in order. `**` is any number of directories; hidden entries
/// (a name that starts with a dot) match only a pattern that starts with one.
fn glob(pat: &str) -> Vec<String> {
    let parts: Vec<&str> = pat.split(['/', '\\']).collect();
    let first = parts.iter().position(|p| wild(p)).unwrap_or(parts.len());
    let mut base = parts[..first].join("/");
    if base.is_empty() && first > 0 {
        base = "/".into();
    }
    let mut out = vec![];
    walk(&base, &parts[first..], &mut out);
    let mut seen = HashSet::new();
    out.retain(|p| seen.insert(p.clone()));
    out
}

fn walk(base: &str, rest: &[&str], out: &mut Vec<String>) {
    let Some(seg) = rest.first() else {
        if !base.is_empty() && std::path::Path::new(base).exists() {
            out.push(base.to_string());
        }
        return;
    };
    if *seg == "**" {
        walk(base, &rest[1..], out);
        for (e, dir) in entries(base) {
            if dir && !e.starts_with('.') {
                walk(&join(base, &e), rest, out);
            }
        }
    } else if wild(seg) {
        let pat: Vec<char> = seg.chars().collect();
        for (e, dir) in entries(base) {
            if (rest.len() == 1 || dir) && (!e.starts_with('.') || seg.starts_with('.')) && matches(&pat, &e.chars().collect::<Vec<_>>()) {
                walk(&join(base, &e), &rest[1..], out);
            }
        }
    } else if seg.is_empty() {
        walk(base, &rest[1..], out);
    } else {
        walk(&join(base, seg), &rest[1..], out);
    }
}

/// Every .tla under a directory, in order.
fn tla_below(dir: &str, out: &mut Vec<String>) {
    for (e, is_dir) in entries(dir) {
        if e.starts_with('.') {
            continue;
        }
        let p = join(dir, &e);
        if is_dir {
            tla_below(&p, out);
        } else if e.ends_with(".tla") {
            out.push(p);
        }
    }
}

/// The configs of a module: `M.cfg`, then every `M.*.cfg`, in the module's directory.
fn configs_of(tla: &str) -> Vec<String> {
    let (dir, file) = split(tla);
    let stem = file.strip_suffix(".tla").unwrap_or(file);
    let mut own = vec![];
    let mut variants = vec![];
    for (e, is_dir) in entries(dir) {
        if is_dir || !e.ends_with(".cfg") {
            continue;
        }
        if e.strip_suffix(".cfg") == Some(stem) {
            own.push(join(dir, &e));
        } else if e.len() > stem.len() + 5 && e.starts_with(stem) && e[stem.len()..].starts_with('.') {
            variants.push(join(dir, &e));
        }
    }
    own.extend(variants);
    own
}

/// The `-config` a check needs: none when the config is the one the command would read by default.
fn cfg_arg(spec: &str, cfg: &str) -> Option<String> {
    let base = spec.strip_suffix(".tla").unwrap_or(spec);
    (format!("{}.cfg", base) != cfg).then(|| cfg.to_string())
}

struct Plan {
    checks: Vec<Check>,
    seen: HashSet<(Option<String>, String, Option<String>, Vec<String>)>,
}

impl Plan {
    fn push(&mut self, c: Check) {
        if self.seen.insert((c.dir.clone(), c.spec_arg.clone(), c.cfg_arg.clone(), c.args.clone())) {
            self.checks.push(c);
        }
    }
    /// A module, with each of its configs. `named`: given by name, so it is checked even without one
    /// (the command then reports the missing config); found in a directory or by a pattern, a module
    /// without a config is one that others extend.
    fn module(&mut self, tla: &str, named: bool, args: &[String], expect: &str, timeout: Option<Duration>) {
        let cfgs = configs_of(tla);
        if cfgs.is_empty() && named {
            let c = Check {
                spec: tla.into(),
                cfg: None,
                dir: None,
                spec_arg: tla.into(),
                cfg_arg: None,
                args: args.to_vec(),
                expect: expect.into(),
                timeout,
            };
            self.push(c);
        }
        for cfg in cfgs {
            let c = Check {
                spec: tla.into(),
                cfg: Some(cfg.clone()),
                dir: None,
                spec_arg: tla.into(),
                cfg_arg: cfg_arg(tla, &cfg),
                args: args.to_vec(),
                expect: expect.into(),
                timeout,
            };
            self.push(c);
        }
    }
    fn config(&mut self, cfg: &str, args: &[String], expect: &str, timeout: Option<Duration>) -> Result<(), String> {
        let (dir, file) = split(cfg);
        let module = file.split('.').next().unwrap_or(file);
        let tla = join(dir, &format!("{}.tla", module));
        if !std::path::Path::new(&tla).is_file() {
            return Err(format!("{}: there is no module {} for this config", cfg, tla));
        }
        let c = Check {
            spec: tla.clone(),
            cfg: Some(cfg.into()),
            dir: None,
            cfg_arg: cfg_arg(&tla, cfg),
            spec_arg: tla,
            args: args.to_vec(),
            expect: expect.into(),
            timeout,
        };
        self.push(c);
        Ok(())
    }
    fn path(&mut self, p: &str, named: bool, args: &[String], expect: &str, timeout: Option<Duration>) -> Result<(), String> {
        if named && (p.ends_with(".tla") || p.ends_with(".cfg")) && !std::path::Path::new(p).is_file() {
            return Err(format!("{}: no such file", p));
        }
        if std::path::Path::new(p).is_dir() {
            let mut found = vec![];
            tla_below(p, &mut found);
            for t in found {
                self.module(&t, false, args, expect, timeout);
            }
        } else if p.ends_with(".cfg") {
            self.config(p, args, expect, timeout)?;
        } else if p.ends_with(".tla") {
            self.module(p, named, args, expect, timeout);
        } else if named {
            let tla = format!("{}.tla", p);
            if !std::path::Path::new(&tla).is_file() {
                return Err(format!("{}: no such file", p));
            }
            self.module(&tla, true, args, expect, timeout);
        }
        Ok(())
    }

    fn manifest(&mut self, file: &str, args: &[String], timeout: Option<Duration>) -> Result<(), String> {
        let (text, dir) = if file == "-" {
            let mut s = String::new();
            std::io::Read::read_to_string(&mut std::io::stdin(), &mut s).map_err(|e| format!("standard input: {}", e))?;
            (s, None)
        } else {
            let s = std::fs::read_to_string(file).map_err(|e| format!("{}: {}", file, e))?;
            let d = split(file).0;
            (s, (!d.is_empty()).then(|| d.to_string()))
        };
        let name = if file == "-" { "standard input" } else { file };
        let bad = |m: String| format!("{}: {}", name, m);
        // the reader of trace files reads a JSON array; an object is read as the one element of one
        let body = text.trim_start_matches('\u{feff}').trim();
        let doc = format!("[{}]", body);
        let mut top = parse_trace_entries(&doc).map_err(|e| bad(format!("line {}: {}", e.line, e.message)))?;
        let top = top.pop().map(|(_, j)| j).unwrap_or(Json::Null);
        let field = |o: &Json, k: &str| -> Option<Json> {
            match o {
                Json::Obj(a) => a.iter().find(|(n, _)| n == k).map(|(_, v)| v.clone()),
                _ => None,
            }
        };
        let strings = |v: Option<Json>, what: &str| -> Result<Vec<String>, String> {
            match v {
                None | Some(Json::Null) => Ok(vec![]),
                Some(Json::Arr(a)) => a
                    .into_iter()
                    .map(|x| {
                        if let Json::Str(s) = x {
                            Ok(s)
                        } else {
                            Err(bad(format!("\"{}\" must be an array of strings", what)))
                        }
                    })
                    .collect(),
                Some(Json::Str(s)) => Ok(s.split_whitespace().map(String::from).collect()),
                _ => Err(bad(format!("\"{}\" must be an array of strings", what))),
            }
        };
        let secs = |v: Option<Json>| -> Result<Option<Duration>, String> {
            match v {
                None | Some(Json::Null) => Ok(None),
                Some(Json::Int(n)) if n > 0 => Ok(Some(Duration::from_secs(n as u64))),
                Some(Json::Num(n)) if n > 0.0 && n.is_finite() => Ok(Some(Duration::from_secs_f64(n))),
                _ => Err(bad("\"timeout\" must be a positive number of seconds".into())),
            }
        };
        let (list, mut common, top_timeout) = match &top {
            Json::Arr(a) => (a.clone(), vec![], None),
            Json::Obj(_) => match field(&top, "checks") {
                Some(Json::Arr(a)) => (a, strings(field(&top, "args"), "args")?, secs(field(&top, "timeout"))?),
                _ => return Err(bad("expected an array of checks, or an object with an array \"checks\"".into())),
            },
            _ => return Err(bad("expected an array of checks, or an object with an array \"checks\"".into())),
        };
        let mut all = args.to_vec();
        all.append(&mut common);
        for (i, e) in list.iter().enumerate() {
            let at = |m: &str| bad(format!("check {}: {}", i + 1, m));
            let spec = match field(e, "spec") {
                Some(Json::Str(s)) => s,
                _ => return Err(at("\"spec\" (the .tla file) is missing")),
            };
            let spec = if spec.ends_with(".tla") { spec } else { format!("{}.tla", spec) };
            let cfg = match field(e, "cfg").or_else(|| field(e, "config")) {
                Some(Json::Str(s)) => Some(s),
                None | Some(Json::Null) => None,
                _ => return Err(at("\"cfg\" must be a string")),
            };
            let expect = match field(e, "expect").or_else(|| field(e, "expected")) {
                None | Some(Json::Null) => "ok".to_string(),
                Some(Json::Str(s)) => parse_expect(&s).map_err(|m| at(&m))?,
                Some(Json::Int(n)) => outcome_of_exit(n as i32),
                _ => return Err(at("\"expect\" must be a string")),
            };
            let mut a = all.clone();
            a.extend(strings(field(e, "args"), "args")?);
            let t = secs(field(e, "timeout"))?.or(top_timeout).or(timeout);
            let shown = |p: &str| match &dir {
                Some(d) => join(d, p),
                None => p.to_string(),
            };
            // without a cfg, the command's default (SPEC.cfg next to the spec) is reported if it is there
            let cfg_shown = match &cfg {
                Some(c) => Some(shown(c)),
                None => {
                    let d = format!("{}.cfg", shown(&spec).strip_suffix(".tla").unwrap());
                    std::path::Path::new(&d).is_file().then_some(d)
                }
            };
            let c = Check {
                spec: shown(&spec),
                cfg: cfg_shown,
                dir: dir.clone(),
                cfg_arg: cfg.as_ref().and_then(|c| cfg_arg(&spec, c)),
                spec_arg: spec,
                args: a,
                expect,
                timeout: t,
            };
            self.push(c);
        }
        Ok(())
    }
}

// ---------------------------------------------------------------------------------------------
// History, memory, signals
// ---------------------------------------------------------------------------------------------

/// Recorded (wall ms, peak RSS kB) by check.
type History = HashMap<String, (f64, Option<u64>)>;

fn default_history() -> Option<String> {
    let env = |k: &str| std::env::var(k).ok().filter(|v| !v.is_empty());
    let cache = if cfg!(windows) {
        env("LOCALAPPDATA")
    } else if cfg!(target_os = "macos") {
        env("HOME").map(|h| join(&h, "Library/Caches"))
    } else {
        env("XDG_CACHE_HOME").or_else(|| env("HOME").map(|h| join(&h, ".cache")))
    }?;
    Some(join(&join(&cache, "everystate"), "test-history.tsv"))
}

/// Lines `wall_ms TAB peak_kb (or -) TAB key`, oldest first; a later line for a key wins.
fn read_history(file: &str) -> (History, Vec<String>) {
    let mut h = History::new();
    let mut order = vec![];
    if let Ok(text) = std::fs::read_to_string(file) {
        for l in text.lines() {
            let mut f = l.splitn(3, '\t');
            let (Some(ms), Some(kb), Some(key)) = (f.next(), f.next(), f.next()) else { continue };
            let Ok(ms) = ms.parse::<f64>() else { continue };
            if h.insert(key.to_string(), (ms, kb.parse().ok())).is_none() {
                order.push(key.to_string());
            }
        }
    }
    (h, order)
}

/// Adds what this run measured to the file as it is now (another suite may have written it since),
/// through a temporary file and a rename. Nothing is reported if it cannot be written.
fn write_history(file: &str, new: &[(String, f64, Option<u64>)]) {
    if new.is_empty() {
        return;
    }
    let (mut h, mut order) = read_history(file);
    for (k, ms, kb) in new {
        if h.insert(k.clone(), (*ms, *kb)).is_some() {
            order.retain(|x| x != k);
        }
        order.push(k.clone());
    }
    let skip = order.len().saturating_sub(HISTORY_MAX);
    let mut text = String::new();
    for k in &order[skip..] {
        let (ms, kb) = h[k];
        text.push_str(&format!("{:.1}\t{}\t{}\n", ms, kb.map_or("-".to_string(), |k| k.to_string()), k));
    }
    let (dir, _) = split(file);
    if !dir.is_empty() {
        let _ = std::fs::create_dir_all(dir);
    }
    let tmp = format!("{}.{}.tmp", file, std::process::id());
    if std::fs::write(&tmp, text).is_ok() && std::fs::rename(&tmp, file).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
}

/// 3/4 of the smaller of the cgroup's memory limit and the available memory, in kB (Linux).
fn memory_budget() -> Option<u64> {
    if !cfg!(target_os = "linux") {
        return None;
    }
    let read = |p: &str| std::fs::read_to_string(p).ok();
    let mut limit: Option<u64> = None;
    let mut lower = |kb: u64| limit = Some(limit.map_or(kb, |l: u64| l.min(kb)));
    if let Some(info) = read("/proc/meminfo") {
        if let Some(l) = info.lines().find(|l| l.starts_with("MemAvailable:")) {
            if let Some(kb) = l.split_whitespace().nth(1).and_then(|v| v.parse().ok()) {
                lower(kb);
            }
        }
    }
    // cgroup v2: the smallest memory.max from this process's group up to the root
    if let Some(groups) = read("/proc/self/cgroup") {
        if let Some(path) = groups.lines().find_map(|l| l.strip_prefix("0::")) {
            let mut p = path.trim_end_matches('/').to_string();
            loop {
                if let Some(v) = read(&format!("/sys/fs/cgroup{}/memory.max", p)) {
                    if let Ok(b) = v.trim().parse::<u64>() {
                        lower(b >> 10);
                    }
                }
                match p.rfind('/') {
                    Some(i) => p.truncate(i),
                    None => break,
                }
            }
        }
    }
    // cgroup v1 (no limit reads as a number near 2^63)
    if let Some(v) = read("/sys/fs/cgroup/memory/memory.limit_in_bytes") {
        if let Ok(b) = v.trim().parse::<u64>() {
            if b < 1 << 60 {
                lower(b >> 10);
            }
        }
    }
    limit.map(|kb| kb / 4 * 3)
}

/// Resident memory of a running process now, in kB (Linux).
fn rss_now(pid: u32) -> Option<u64> {
    if !cfg!(target_os = "linux") {
        return None;
    }
    let s = std::fs::read_to_string(format!("/proc/{}/status", pid)).ok()?;
    s.lines().find(|l| l.starts_with("VmRSS:"))?.split_whitespace().nth(1)?.parse().ok()
}

#[cfg(unix)]
mod sys {
    use std::os::raw::{c_int, c_long};
    extern "C" {
        fn wait4(pid: c_int, status: *mut c_int, options: c_int, rusage: *mut c_long) -> c_int;
        fn kill(pid: c_int, sig: c_int) -> c_int;
        fn signal(sig: c_int, handler: usize) -> usize;
    }
    extern "C" fn on_signal(_: c_int) {
        super::INTERRUPTED.store(true, std::sync::atomic::Ordering::SeqCst);
    }
    /// SIGINT, SIGTERM and SIGHUP set INTERRUPTED instead of ending the runner (a child gets its own
    /// signal; dispositions that are caught go back to the default in a child). One the runner was
    /// started with ignored (`nohup`, a background job of a script) stays ignored, for it and for the
    /// checks, as with any other command.
    pub fn on_interrupt() {
        const SIG_IGN: usize = 1;
        for sig in [1, 2, 15] {
            unsafe {
                if signal(sig, on_signal as extern "C" fn(c_int) as usize) == SIG_IGN {
                    signal(sig, SIG_IGN);
                }
            }
        }
    }
    pub fn kill9(pid: u32) {
        unsafe { kill(pid as c_int, 9) };
    }
    /// Waits for the child: (exit code, or the signal that ended it; its peak RSS in kB). The peak is
    /// the kernel's own (`ru_maxrss`: kB on Linux, bytes on macOS), read where `struct rusage` starts
    /// with two `struct timeval` of two longs each, that is, on 64-bit systems.
    pub fn wait(pid: u32) -> (Result<i32, i32>, Option<u64>) {
        let mut status: c_int = 0;
        let mut ru = [0 as c_long; 64];
        loop {
            let r = unsafe { wait4(pid as c_int, &mut status, 0, ru.as_mut_ptr()) };
            if r == pid as c_int {
                break;
            }
            if r == -1 && std::io::Error::last_os_error().raw_os_error() == Some(4) {
                continue;
            }
            return (Err(0), None);
        }
        let peak = if cfg!(target_pointer_width = "64") && ru[4] > 0 {
            Some(if cfg!(target_os = "macos") { ru[4] as u64 >> 10 } else { ru[4] as u64 })
        } else {
            None
        };
        let code = if status & 0x7f == 0 { Ok((status >> 8) & 0xff) } else { Err(status & 0x7f) };
        (code, peak)
    }
}

#[cfg(windows)]
mod sys {
    extern "system" {
        fn SetConsoleCtrlHandler(handler: Option<unsafe extern "system" fn(u32) -> i32>, add: i32) -> i32;
    }
    unsafe extern "system" fn on_ctrl(_: u32) -> i32 {
        super::INTERRUPTED.store(true, std::sync::atomic::Ordering::SeqCst);
        1
    }
    pub fn on_interrupt() {
        unsafe { SetConsoleCtrlHandler(Some(on_ctrl), 1) };
    }
}

#[cfg(not(any(unix, windows)))]
mod sys {
    pub fn on_interrupt() {}
}

// ---------------------------------------------------------------------------------------------
// What a check printed
// ---------------------------------------------------------------------------------------------

/// The exit status that the first violation in the output of a check with `-continue` has without the
/// option. (That of the check does not tell of it, as in TLC.)
fn first_violation(log: &str) -> Option<i32> {
    // (each message as it starts without and with -tool; simulation goes on after a deadlock too)
    const STARTS: [(&str, i32); 7] = [
        ("Error: Invariant ", 12),
        ("@!@!@STARTMSG 2107:", 12),
        ("@!@!@STARTMSG 2110:", 12),
        ("Error: Action property ", 13),
        ("@!@!@STARTMSG 2112:", 13),
        ("Error: Deadlock reached.", 11),
        ("@!@!@STARTMSG 2114:", 11),
    ];
    log.lines().find_map(|l| STARTS.iter().find(|(start, _)| l.starts_with(start))).map(|&(_, exit)| exit)
}

/// The line that says how the check ended, and the number of distinct states, from its output.
fn digest(log: &str, exit: Option<i32>) -> (String, Option<u64>) {
    let lines: Vec<&str> = log.lines().filter(|l| !l.trim().is_empty() && !l.starts_with("@!@!@")).collect();
    // -json: the last line is the result
    if let Some(last) = lines.last().filter(|l| l.starts_with("{\"")) {
        if let Ok(mut v) = parse_trace_entries(last) {
            if let Some((_, Json::Obj(o))) = v.pop() {
                let get = |k: &str| o.iter().find(|(n, _)| n == k).map(|(_, v)| v.clone());
                let distinct = match get("distinct") {
                    Some(Json::Int(n)) if n >= 0 => Some(n as u64),
                    _ => None,
                };
                let status = match get("status") {
                    Some(Json::Str(s)) => s,
                    _ => String::new(),
                };
                let summary = match get("message") {
                    Some(Json::Str(m)) if !m.is_empty() => m,
                    _ => match get("name") {
                        Some(Json::Str(n)) => format!("{} {}", status, n),
                        _ => status,
                    },
                };
                return (summary, distinct);
            }
        }
    }
    let distinct = lines.iter().rev().find_map(|l| {
        let (gen, rest) = l.split_once(" states generated, ")?;
        let n = rest.split_once(" distinct states found")?.0;
        (gen.starts_with(|c: char| c.is_ascii_digit())).then(|| n.replace(',', "").parse().ok())?
    });
    let finished = |l: &&&str| !l.starts_with("Finished in ") && !l.starts_with("Finished checking temporal properties");
    let summary = match lines.iter().position(|l| l.starts_with("Error: ")) {
        // the parser's own message is the line before TLC's
        Some(i) if lines[i] == "Error: Parsing or semantic analysis failed." && i > 0 && !lines[i - 1].starts_with("Parsing file ") && !lines[i - 1].starts_with("Semantic processing") => {
            lines[i - 1].to_string()
        }
        // -Xmx: the line of that error that names the limit
        Some(i) if lines[i].starts_with("Error: Java ran out of memory.") => lines[i..].iter().find(|l| l.contains("OutOfMemoryError")).unwrap_or(&lines[i]).to_string(),
        Some(i) => lines[i].to_string(),
        None if exit == Some(0) => lines
            .iter()
            .rev()
            .find(|l| l.contains(" distinct states found"))
            .or_else(|| lines.iter().rev().find(finished))
            .map_or(String::new(), |l| l.to_string()),
        None => lines.iter().rev().find(finished).map_or(String::new(), |l| l.to_string()),
    };
    let summary = if summary.chars().count() > 500 {
        summary.chars().take(500).collect::<String>() + "..."
    } else {
        summary
    };
    (summary, distinct)
}

fn json_line(n: usize, c: &Check, o: &Outcome) -> String {
    let mut s = format!("{{\"type\":\"check\",\"n\":{},\"spec\":", n);
    json_str(&c.spec, &mut s);
    s.push_str(",\"cfg\":");
    match &c.cfg {
        Some(f) => json_str(f, &mut s),
        None => s.push_str("null"),
    }
    s.push_str(",\"args\":[");
    for (i, a) in c.args.iter().enumerate() {
        if i > 0 {
            s.push(',');
        }
        json_str(a, &mut s);
    }
    s.push_str("],\"expected\":");
    json_str(&c.expect, &mut s);
    s.push_str(",\"got\":");
    json_str(&o.got, &mut s);
    let opt = |v: Option<String>| v.unwrap_or_else(|| "null".into());
    s.push_str(&format!(
        ",\"exit\":{},\"pass\":{},\"wall_ms\":{:.1},\"peak_rss_kb\":{},\"distinct\":{},\"summary\":",
        opt(o.exit.map(|e| e.to_string())),
        o.got == c.expect,
        o.wall_ms,
        opt(o.peak_kb.map(|k| k.to_string())),
        opt(o.distinct.map(|k| k.to_string()))
    ));
    json_str(&o.summary, &mut s);
    s.push_str(",\"log\":");
    json_str(&o.log, &mut s);
    s.push('}');
    s
}

fn human_line(c: &Check, o: &Outcome) -> String {
    let name = match &c.cfg {
        Some(f) if cfg_arg(&c.spec, f).is_some() => format!("{} ({})", c.spec, split(f).1),
        _ => c.spec.clone(),
    };
    let ms = if o.wall_ms >= 1000.0 {
        format!("{:.2} s", o.wall_ms / 1000.0)
    } else {
        format!("{:.0} ms", o.wall_ms)
    };
    if o.got == c.expect {
        format!("PASS  {}  {}  {}", name, o.got, ms)
    } else {
        format!("FAIL  {}  expected {}, got {}  {}\n      {}\n      log: {}", name, c.expect, o.got, ms, o.summary, o.log)
    }
}

fn xml(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            c if (c as u32) < 0x20 && c != '\n' && c != '\t' => {}
            c => o.push(c),
        }
    }
    o
}

fn junit(checks: &[Check], done: &[Option<Outcome>], wall_ms: f64) -> String {
    let ran: Vec<usize> = (0..checks.len()).filter(|&i| done[i].is_some()).collect();
    // a check that could not be started is an error, one that ended otherwise than expected a failure
    let errors = ran.iter().filter(|&&i| done[i].as_ref().unwrap().infra).count();
    let failures = ran.iter().filter(|&&i| done[i].as_ref().unwrap().got != checks[i].expect).count() - errors;
    let mut s = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<testsuites>\n<testsuite name=\"everystate\" tests=\"{}\" failures=\"{}\" errors=\"{}\" skipped=\"{}\" time=\"{:.3}\">\n",
        ran.len(),
        failures,
        errors,
        checks.len() - ran.len(),
        wall_ms / 1000.0
    );
    for (i, c) in checks.iter().enumerate() {
        let name = match &c.cfg {
            Some(f) => format!("{} ({})", c.spec, f),
            None => c.spec.clone(),
        };
        let Some(o) = &done[i] else {
            s.push_str(&format!("<testcase classname=\"everystate\" name=\"{}\"><skipped/></testcase>\n", xml(&name)));
            continue;
        };
        s.push_str(&format!("<testcase classname=\"everystate\" name=\"{}\" time=\"{:.3}\">", xml(&name), o.wall_ms / 1000.0));
        if o.infra {
            s.push_str(&format!("<error message=\"{}\"/>", xml(&o.summary)));
        } else if o.got != c.expect {
            s.push_str(&format!(
                "<failure message=\"{}\">{}\nlog: {}</failure>",
                xml(&format!("expected {}, got {}", c.expect, o.got)),
                xml(&o.summary),
                xml(&o.log)
            ));
        }
        s.push_str("</testcase>\n");
    }
    s.push_str("</testsuite>\n</testsuites>\n");
    s
}

// ---------------------------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------------------------

struct Running {
    idx: usize,
    pid: u32,
    start: Instant,
    deadline: Option<Instant>,
    est_kb: u64,
    rss_kb: u64,
    timed_out: bool,
    #[cfg(not(unix))]
    child: std::process::Child,
}

/// A child that ended: its index, how (exit code or signal), its peak RSS, when.
type Ended = (usize, Result<i32, i32>, Option<u64>, Instant);

fn fail(msg: &str) -> i32 {
    eprintln!("everystate test: {}", msg);
    2
}

pub fn run(argv: &[String]) -> i32 {
    let mut jobs: Option<usize> = None;
    let mut timeout: Option<Duration> = None;
    let mut mem: Option<u64> = None;
    let mut human: Option<bool> = None;
    let mut junit_file: Option<String> = None;
    let mut out_dir: Option<String> = None;
    let mut history: Option<String> = default_history();
    let mut expect = "ok".to_string();
    let mut inputs: Vec<(bool, String)> = vec![];
    let mut child_args: Vec<String> = vec![];
    let mut it = argv.iter();
    while let Some(a) = it.next() {
        let mut value = |what: &str| it.next().cloned().ok_or_else(|| format!("{} needs {}", a, what));
        let r: Result<(), String> = match a.as_str() {
            "--" => {
                child_args = it.by_ref().cloned().collect();
                Ok(())
            }
            "-h" | "-help" | "--help" => {
                print!("{}", USAGE);
                return 0;
            }
            "-j" | "--jobs" => value("a positive number").and_then(|v| match v.parse::<usize>() {
                Ok(n) if n > 0 => Ok(jobs = Some(n)),
                _ => Err(format!("{} needs a positive number", a)),
            }),
            "--timeout" => value("a number of seconds").and_then(|v| match v.parse::<f64>() {
                Ok(s) if s > 0.0 && s.is_finite() => Ok(timeout = Some(Duration::from_secs_f64(s))),
                _ => Err("--timeout needs a positive number of seconds".into()),
            }),
            "--mem" => value("a size").and_then(|v| parse_size(&v).map(|kb| mem = Some(kb)).ok_or_else(|| "--mem needs a size such as 2G or 512M".into())),
            "--format" => value("jsonl or human").and_then(|v| match v.as_str() {
                "human" => Ok(human = Some(true)),
                "jsonl" | "json" => Ok(human = Some(false)),
                _ => Err("--format is jsonl or human".into()),
            }),
            "--junit" => value("a file").map(|v| junit_file = Some(v)),
            "--out" => value("a directory").map(|v| out_dir = Some(v)),
            "--history" => value("a file").map(|v| history = Some(v)),
            "--no-history" => Ok(history = None),
            "--expect" => value("an outcome").and_then(|v| parse_expect(&v)).map(|e| expect = e),
            "--manifest" => value("a file").map(|v| inputs.push((true, v))),
            _ if a.starts_with('-') && a.len() > 1 => Err(format!("unknown option {} (options for the checks go after --; see everystate test --help)", a)),
            _ => Ok(inputs.push((a.ends_with(".json"), a.clone()))),
        };
        if let Err(m) = r {
            return fail(&m);
        }
    }
    if inputs.is_empty() {
        eprint!("{}", USAGE);
        return 2;
    }
    let mut plan = Plan { checks: vec![], seen: HashSet::new() };
    for (manifest, p) in &inputs {
        let r = if *manifest {
            plan.manifest(p, &child_args, timeout)
        } else if wild(p) {
            let found = glob(p);
            if found.is_empty() {
                Err(format!("{}: matches nothing", p))
            } else {
                found.iter().try_for_each(|f| plan.path(f, false, &child_args, &expect, timeout))
            }
        } else {
            plan.path(p, true, &child_args, &expect, timeout)
        };
        if let Err(m) = r {
            return fail(&m);
        }
    }
    let checks = plan.checks;
    if checks.is_empty() {
        return fail("no checks found (a module is checked when a .cfg of the same name is next to it)");
    }
    let exe = match std::env::current_exe() {
        Ok(e) => e,
        Err(e) => return fail(&format!("cannot find this program's own file: {}", e)),
    };
    let cwd = std::env::current_dir().map(|d| d.to_string_lossy().into_owned()).unwrap_or_default();
    let out_dir = match out_dir {
        Some(d) => d,
        None => {
            let t = std::env::temp_dir();
            let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis());
            t.join(format!("everystate-test-{}-{}", stamp, std::process::id())).to_string_lossy().into_owned()
        }
    };
    if let Err(e) = std::fs::create_dir_all(&out_dir) {
        return fail(&format!("cannot create the log directory {}: {}", out_dir, e));
    }
    let out_abs = if is_absolute(&out_dir) { out_dir.clone() } else { join(&cwd, &out_dir) };
    let human = human.unwrap_or_else(|| std::io::stdout().is_terminal());
    let jobs = jobs.unwrap_or_else(|| std::thread::available_parallelism().map_or(1, |n| n.get()));
    let budget = mem.or_else(memory_budget);
    let hist = history.as_deref().map(|f| read_history(f).0).unwrap_or_default();
    let keys: Vec<String> = checks.iter().map(|c| c.key(&cwd)).collect();
    let est_ms: Vec<f64> = keys.iter().map(|k| hist.get(k).map_or(UNKNOWN_MS, |h| h.0)).collect();
    let est_kb: Vec<u64> = keys.iter().map(|k| hist.get(k).and_then(|h| h.1).map_or(DEFAULT_KB, |kb| kb + kb / 5)).collect();
    // longest first; the sort is stable, so ties keep the order they were given in
    let mut queue: Vec<usize> = (0..checks.len()).collect();
    queue.sort_by(|&a, &b| est_ms[b].partial_cmp(&est_ms[a]).unwrap_or(std::cmp::Ordering::Equal));
    let mut queue: std::collections::VecDeque<usize> = queue.into();

    sys::on_interrupt();
    let t0 = Instant::now();
    let stdout = std::io::stdout();
    let mut done: Vec<Option<Outcome>> = (0..checks.len()).map(|_| None).collect();
    let mut running: Vec<Running> = vec![];
    let (tx, rx) = std::sync::mpsc::channel::<Ended>();
    let _ = &tx;
    let mut measured: Vec<(String, f64, Option<u64>)> = vec![];
    let (mut passed, mut failed, mut infra) = (0usize, 0usize, 0usize);
    let width = checks.len().to_string().len().max(3);
    let log_of = |i: usize| {
        let c = &checks[i];
        let mut name = split(&c.spec).1.trim_end_matches(".tla").to_string();
        if let Some(f) = &c.cfg {
            if cfg_arg(&c.spec, f).is_some() {
                // Counter.small.cfg: Counter.small, not Counter.Counter.small
                let cf = split(f).1.trim_end_matches(".cfg");
                name = if cf.starts_with(&format!("{}.", name)) { cf.to_string() } else { format!("{}.{}", name, cf) };
            }
        }
        let name: String = name
            .chars()
            .map(|ch| if ch.is_ascii_alphanumeric() || ch == '.' || ch == '-' || ch == '_' { ch } else { '_' })
            .collect();
        join(&out_abs, &format!("{:0w$}-{}.log", i + 1, name, w = width))
    };
    let mut report = |i: usize, o: Outcome, done: &mut Vec<Option<Outcome>>| {
        let c = &checks[i];
        if o.infra {
            infra += 1;
        } else if o.got == c.expect {
            passed += 1;
        } else {
            failed += 1;
        }
        let line = if human { human_line(c, &o) } else { json_line(i + 1, c, &o) };
        let mut lock = stdout.lock();
        let _ = writeln!(lock, "{}", line);
        let _ = lock.flush();
        done[i] = Some(o);
    };
    let mut last_sample = Instant::now();
    let mut killed_all = false;
    loop {
        let interrupted = INTERRUPTED.load(Ordering::SeqCst);
        if interrupted && !killed_all {
            killed_all = true;
            for r in &mut running {
                #[cfg(unix)]
                sys::kill9(r.pid);
                #[cfg(not(unix))]
                let _ = r.child.kill();
            }
        }
        // start what may start
        while !interrupted && running.len() < jobs && !queue.is_empty() {
            let used: u64 = running.iter().map(|r| r.est_kb.max(r.rss_kb)).sum();
            let pick = if running.is_empty() {
                Some(0)
            } else {
                queue.iter().position(|&q| budget.map_or(true, |b| used + est_kb[q] <= b))
            };
            let Some(at) = pick else { break };
            let idx = queue.remove(at).unwrap();
            let c = &checks[idx];
            let log = log_of(idx);
            let mut cmd = Command::new(&exe);
            cmd.args(&c.args);
            if let Some(cf) = &c.cfg_arg {
                if !c.args.iter().any(|a| a == "-config") {
                    cmd.arg("-config").arg(cf);
                }
            }
            cmd.arg(&c.spec_arg).stdin(Stdio::null());
            if let Some(d) = &c.dir {
                cmd.current_dir(d);
            }
            let spawned = File::create(&log).and_then(|f| {
                let e = f.try_clone()?;
                cmd.stdout(f).stderr(e).spawn()
            });
            match spawned {
                Ok(child) => {
                    let now = Instant::now();
                    let pid = child.id();
                    #[cfg(unix)]
                    {
                        drop(child);
                        let to = tx.clone();
                        let waiter = std::thread::Builder::new().stack_size(64 << 10).spawn(move || {
                            let (how, peak) = sys::wait(pid);
                            let _ = to.send((idx, how, peak, Instant::now()));
                        });
                        if waiter.is_err() {
                            sys::kill9(pid);
                            let (how, peak) = sys::wait(pid);
                            let _ = tx.send((idx, how, peak, Instant::now()));
                        }
                    }
                    running.push(Running {
                        idx,
                        pid,
                        start: now,
                        deadline: c.timeout.map(|t| now + t),
                        est_kb: est_kb[idx],
                        rss_kb: 0,
                        timed_out: false,
                        #[cfg(not(unix))]
                        child,
                    });
                }
                Err(e) => {
                    let o = Outcome {
                        got: "error".into(),
                        summary: format!("cannot run {}: {}", exe.display(), e),
                        log,
                        infra: true,
                        ..Default::default()
                    };
                    report(idx, o, &mut done);
                }
            }
        }
        if running.is_empty() && (queue.is_empty() || interrupted) {
            break;
        }
        // wait for a child to end, a deadline, or the next look at memory and interruption
        let now = Instant::now();
        let mut wait = Duration::from_millis(if budget.is_some() && cfg!(target_os = "linux") { 20 } else { 100 });
        for r in &running {
            if let Some(d) = r.deadline {
                wait = wait.min(d.saturating_duration_since(now));
            }
        }
        #[cfg(unix)]
        let ended: Vec<Ended> = match rx.recv_timeout(wait) {
            Ok(e) => std::iter::once(e).chain(rx.try_iter()).collect(),
            Err(_) => vec![],
        };
        #[cfg(not(unix))]
        let ended: Vec<Ended> = {
            let _ = &rx;
            let mut v = vec![];
            let until = Instant::now() + wait;
            loop {
                for r in &mut running {
                    if let Ok(Some(st)) = r.child.try_wait() {
                        v.push((r.idx, st.code().ok_or(0), None, Instant::now()));
                    }
                }
                if !v.is_empty() || Instant::now() >= until || INTERRUPTED.load(Ordering::SeqCst) {
                    break v;
                }
                std::thread::sleep(Duration::from_millis(1));
            }
        };
        for (idx, how, peak, end) in ended {
            let Some(at) = running.iter().position(|r| r.idx == idx) else { continue };
            let r = running.swap_remove(at);
            let wall_ms = end.duration_since(r.start).as_secs_f64() * 1000.0;
            let log = log_of(idx);
            let text = std::fs::read(&log).map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_default();
            let exit = how.ok();
            let (mut summary, distinct) = digest(&text, exit);
            let got = if r.timed_out {
                summary = format!("stopped after {:.1} s (--timeout)", wall_ms / 1000.0);
                "timeout".to_string()
            } else if killed_all && (how.is_err() || cfg!(windows)) {
                summary = "interrupted".into();
                "interrupted".to_string()
            } else {
                match how {
                    Ok(code) if crate::cli::is_verdict(code) && checks[idx].args.iter().any(|a| a == "-continue") => outcome_of_exit(first_violation(&text).unwrap_or(code)),
                    Ok(code) => outcome_of_exit(code),
                    Err(sig) => {
                        summary = format!("ended by signal {}{}", sig, if sig == 9 { " (out of memory?)" } else { "" });
                        format!("signal:{}", sig)
                    }
                }
            };
            if got != "interrupted" {
                measured.push((keys[idx].clone(), wall_ms, peak));
            }
            report(
                idx,
                Outcome {
                    got,
                    exit,
                    wall_ms,
                    peak_kb: peak,
                    distinct,
                    summary,
                    log,
                    infra: false,
                },
                &mut done,
            );
        }
        let now = Instant::now();
        for r in &mut running {
            if !r.timed_out && r.deadline.is_some_and(|d| now >= d) {
                r.timed_out = true;
                #[cfg(unix)]
                sys::kill9(r.pid);
                #[cfg(not(unix))]
                let _ = r.child.kill();
            }
        }
        if budget.is_some() && now.duration_since(last_sample) >= Duration::from_millis(20) {
            last_sample = now;
            for r in &mut running {
                if let Some(kb) = rss_now(r.pid) {
                    r.rss_kb = kb;
                }
            }
        }
    }
    let wall_ms = t0.elapsed().as_secs_f64() * 1000.0;
    let interrupted = INTERRUPTED.load(Ordering::SeqCst);
    if let Some(f) = &history {
        write_history(f, &measured);
    }
    let not_run = done.iter().filter(|d| d.is_none()).count();
    let code = if interrupted {
        3
    } else if infra > 0 {
        2
    } else if failed > 0 {
        1
    } else {
        0
    };
    let line = if human {
        let mut s = format!("{} check{}: {} passed, {} failed", checks.len(), if checks.len() == 1 { "" } else { "s" }, passed, failed);
        if infra > 0 {
            s.push_str(&format!(", {} could not run", infra));
        }
        if not_run > 0 {
            s.push_str(&format!(", {} not run", not_run));
        }
        format!(
            "{}{} in {:.2} s ({} at a time); logs in {}",
            s,
            if interrupted { " (interrupted)" } else { "" },
            wall_ms / 1000.0,
            jobs,
            out_abs
        )
    } else {
        let mut s = format!(
            "{{\"type\":\"summary\",\"checks\":{},\"passed\":{},\"failed\":{},\"errors\":{},\"not_run\":{},\"interrupted\":{},\"wall_ms\":{:.1},\"jobs\":{},\"mem_budget_kb\":{},\"exit\":{},\"logs\":",
            checks.len(),
            passed,
            failed,
            infra,
            not_run,
            interrupted,
            wall_ms,
            jobs,
            budget.map_or("null".to_string(), |b| b.to_string()),
            code
        );
        json_str(&out_abs, &mut s);
        s.push('}');
        s
    };
    let mut lock = stdout.lock();
    let _ = writeln!(lock, "{}", line);
    let _ = lock.flush();
    drop(lock);
    if let Some(f) = &junit_file {
        if let Err(e) = std::fs::write(f, junit(&checks, &done, wall_ms)) {
            eprintln!("everystate test: cannot write {}: {}", f, e);
            return if code == 0 || code == 1 { 2 } else { code };
        }
    }
    code
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wildcard() {
        let m = |p: &str, n: &str| matches(&p.chars().collect::<Vec<_>>(), &n.chars().collect::<Vec<_>>());
        assert!(m("*.tla", "Counter.tla"));
        assert!(!m("*.tla", "Counter.cfg"));
        assert!(m("C?unter.*", "Counter.tla"));
        assert!(m("*", ""));
        assert!(m("a*b*c", "aXbYbc"));
        assert!(!m("a*b*c", "aXbYb"));
    }

    #[test]
    fn expectations() {
        assert_eq!(parse_expect("exit:12").unwrap(), "safety");
        assert_eq!(parse_expect("assumption").unwrap(), "assume");
        assert_eq!(parse_expect("75").unwrap(), "exit:75");
        assert!(parse_expect("violation").is_err());
        assert_eq!(parse_size("2G"), Some(2 << 20));
        assert_eq!(parse_size("512"), Some(512 << 10));
    }
}
