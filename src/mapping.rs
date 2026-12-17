//! A refinement mapping, remembered by the values it reads.
//!
//! With `I == INSTANCE Abstract WITH token <- e`, every `token'` of `I!Next` is `e` in the next state:
//! several evaluations on each step of the search, and more for the fairness conditions. `e` mostly reads
//! a variable or two, whose values recur from state to state, so its value is kept by theirs.
use crate::ast::N;
use crate::codec::FxBuild;
use crate::eval::{Evaluator, Lazy};
use crate::value::{value_word, SetK, Value};
use std::cell::RefCell;
use std::collections::HashMap;

/// What an instance substitutes for a variable, where that is a function of the values of some variables
/// and of nothing else. So no entry depends on the state it was made in, or on a prime around it.
#[derive(Default)]
pub struct Mapping {
    /// the variables it may read
    reads: Vec<u32>,
    /// by a hash of their values: those values, and the mapping's
    known: HashMap<u64, (Box<[Value]>, Value), FxBuild>,
    /// about the `size` of all that
    held: usize,
    /// the `size` of the entry measured last, and how many more entries are taken to be of that size
    sample: (usize, usize),
}
thread_local! {
    static ALL: RefCell<Vec<&'static RefCell<Mapping>>> = const { RefCell::new(Vec::new()) };
}
/// Empties the memos of this thread, which hold on to values of states.
#[cfg(not(target_arch = "wasm32"))]
pub(crate) fn forget_all() {
    ALL.with_borrow(|all| all.iter().for_each(|m| m.borrow_mut().forget()));
}

impl Mapping {
    /// The `size` at which a memo is emptied: a few MB.
    const ROOM: usize = 1 << 16;

    /// The memo of the substitution `lz`. None in a context (an instance with parameters, in a LET or
    /// inside another instance), where the same expression may mean something else each time.
    #[inline]
    pub(crate) fn of(ev: &Evaluator, lz: &Lazy) -> Option<&'static RefCell<Mapping>> {
        if lz.ctx.is_some() {
            return None;
        }
        *lz.e.mapping.get_or_init(|| Self::make(ev, lz.e))
    }
    fn make(ev: &Evaluator, e: N) -> Option<&'static RefCell<Mapping>> {
        // (not for EVERYSTATE_EVAL=tree, which the tests compare the other settings with)
        if !crate::compile::enabled() {
            return None;
        }
        let m = crate::modules::leak(RefCell::new(Mapping { reads: crate::stepmemo::mapping_reads(ev, e)?, ..Default::default() }));
        ALL.with_borrow_mut(|all| all.push(m));
        Some(m)
    }
    /// None when a variable has no value yet, or no `word`.
    fn hash(&self, state: &[Value]) -> Option<u64> {
        self.reads.iter().try_fold(0u64, |h, &k| Some((h.rotate_left(23) ^ word(state.get(k as usize)?)?).wrapping_mul(0x9E3779B97F4A7C15)))
    }
    /// The value in `state`, if it is known.
    pub(crate) fn get(&self, state: &[Value]) -> Option<Value> {
        let (key, v) = self.known.get(&self.hash(state)?)?;
        self.reads.iter().zip(key).all(|(&k, x)| same(x, &state[k as usize])).then(|| v.clone())
    }
    /// Notes that the value in `state` is `v`, unless that has no `word`: a lazy set or function reads the
    /// state later.
    pub(crate) fn put(&mut self, state: &[Value], v: &Value) {
        let (Some(h), Some(_)) = (self.hash(state), word(v)) else { return };
        let key: Box<[Value]> = self.reads.iter().map(|&k| state[k as usize].clone()).collect();
        // (a variable may be far larger than what the mapping reads of it, so the larger the entries, the
        // fewer are measured)
        if self.sample.1 == 0 {
            let n = key.iter().chain([v]).map(size).sum();
            self.sample = (n, 1 + n / 16);
        }
        self.sample.1 -= 1;
        if self.held >= Self::ROOM {
            self.forget();
        }
        self.held += self.sample.0;
        self.known.insert(h, (key, v.clone()));
    }
    fn forget(&mut self) {
        self.known.clear();
        self.held = 0;
    }
}

/// The values an explicit value is made of. None for a lazy or symbolic one, other than a short interval.
fn parts(v: &Value) -> Option<impl Iterator<Item = &Value>> {
    let (dom, vals): (&[Value], &[Value]) = match v {
        Value::Bool(_) | Value::Int(_) | Value::Str(_) | Value::Model(_) => (&[], &[]),
        Value::Tuple(t) => (&[], t),
        Value::Record(r) => (&[], &r.vals),
        Value::Fcn(f) => (&f.dom, &f.vals),
        Value::Set(s) => match &s.k {
            SetK::Enum(es) => (&[], es),
            SetK::Interval(lo, hi) if hi - lo < 64 => (&[], &[]),
            _ => return None,
        },
        _ => return None,
    };
    Some(dom.iter().chain(vals))
}
/// The fingerprint word of `v`, where finding it evaluates and enumerates nothing. A value that has one has
/// nothing left to evaluate, and keeps it: what two values share is looked at once.
fn word(v: &Value) -> Option<u64> {
    fn done(v: &Value) -> bool {
        v.meta().is_some_and(|m| m.h.get() != 0) || parts(v).is_some_and(|mut p| p.all(done))
    }
    done(v).then(|| value_word(v).ok())?
}
/// How many values `v` takes the memory of, as if nothing were shared; at most `ROOM`.
fn size(v: &Value) -> usize {
    let spare = match v {
        Value::Set(s) => match &s.k {
            // (the duplicates it was made with; the elements, once they are asked for)
            SetK::Enum(es) => es.capacity() - es.len(),
            SetK::Interval(lo, hi) => (hi - lo).clamp(0, 64) as usize,
            _ => 0,
        },
        _ => 0,
    };
    parts(v).and_then(|mut p| p.try_fold(1 + spare, |n, x| Some(n + size(x)).filter(|&n| n < Mapping::ROOM))).unwrap_or(Mapping::ROOM)
}
/// The same value in the same form. (Not `val_eq`: `1..2` equals `{1, 2}`, and `ToString` tells them apart.)
fn same(a: &Value, b: &Value) -> bool {
    let all = |a: &[Value], b: &[Value]| std::ptr::eq(a, b) || a.len() == b.len() && a.iter().zip(b).all(|(x, y)| same(x, y));
    match (a, b) {
        (Value::Bool(x), Value::Bool(y)) => x == y,
        (Value::Int(x), Value::Int(y)) => x == y,
        (Value::Str(x), Value::Str(y)) | (Value::Model(x), Value::Model(y)) => x == y,
        (Value::Tuple(x), Value::Tuple(y)) => all(x, y),
        (Value::Record(x), Value::Record(y)) => x.names == y.names && all(&x.vals, &y.vals),
        (Value::Fcn(x), Value::Fcn(y)) => all(&x.dom, &y.dom) && all(&x.vals, &y.vals),
        (Value::Set(x), Value::Set(y)) => match (&x.k, &y.k) {
            (SetK::Enum(x), SetK::Enum(y)) => all(x, y),
            (SetK::Interval(a, b), SetK::Interval(c, d)) => (a, b) == (c, d),
            _ => false,
        },
        _ => false,
    }
}
