//! SANY's rule that a name has one meaning in a scope: a parameter, a bound name, a definition or a
//! declaration cannot take a name that is in scope where it stands (`SymbolTable.addSymbol`,
//! `Generator.processOperator` and `processFunction`). Only a check: nothing else reads what it finds.
//!
//! It must not refuse a module that SANY accepts, so a name that SANY may not have is not held against
//! it (`Scopes::new`, `Walk::certain`, `Walk::import`).
use crate::ast::*;
use crate::intern::*;
use crate::model::loc_str;
use crate::modules::{for_children, ModuleInfo, SourceResolver, Sym};
use crate::parser::sany_name;
use std::collections::HashMap;
use std::rc::Rc;

/// The standard modules whose operators are the same in every release of TLC.
const STABLE: [&str; 7] = ["Naturals", "Integers", "Reals", "Sequences", "FiniteSets", "Bags", "TLC"];

#[derive(Copy, Clone, PartialEq)]
enum Kind {
    /// a parameter or a bound name
    Bound,
    Variable,
    Constant,
    Operator,
    /// `I == INSTANCE M`
    Instance,
    /// a theorem or an assumption with a name
    Fact,
}

#[derive(Copy, Clone)]
struct Symbol {
    name: Name,
    kind: Kind,
    arity: usize,
    module: Name,
    /// NOWHERE: an operator of a standard module
    loc: Loc,
    local: bool,
    /// declared RECURSIVE and not defined yet
    awaited: bool,
}

/// The names that each module checked so far gives to a module that extends it.
pub struct Scopes(HashMap<Name, Vec<Symbol>>);

impl Scopes {
    /// The other modules that come with everystate (TLCExt, the CommunityModules, ...) give no names
    /// here: they gain operators from release to release, and the user's TLC may have an earlier one.
    pub fn new(builtins: &HashMap<Name, Rc<ModuleInfo>>) -> Scopes {
        let symbol = |module, (_, s): &(Name, Sym)| match s {
            Sym::Def(d) => Some(Symbol { name: d.name, kind: Kind::Operator, arity: d.params.len(), module, loc: NOWHERE, local: false, awaited: false }),
            Sym::Decl(_) => None,
        };
        Scopes(STABLE.iter().map(|m| name(m)).map(|m| (m, builtins[&m].exports.items.iter().filter_map(|s| symbol(m, s)).collect())).collect())
    }

    /// SANY's errors for the names `ast` reuses, each after the line that says where it is. The modules
    /// it extends and instantiates must have been checked.
    pub fn check(&mut self, ast: &'static ModuleNode, sources: &SourceResolver) -> Vec<String> {
        let mut w = Walk { outside: self, sources, inner: HashMap::new(), me: ast.name, scope: vec![], index: Default::default(), local_instance: false, errors: vec![] };
        let exports = w.module(ast);
        let errors = w.errors;
        self.0.insert(ast.name, exports);
        errors
    }
}

/// One module, read from top to bottom.
struct Walk<'a> {
    outside: &'a Scopes,
    sources: &'a SourceResolver,
    /// what the inner modules read so far give
    inner: HashMap<Name, Vec<Symbol>>,
    me: Name,
    /// the symbols in scope, outermost first, and the place of each by its name
    scope: Vec<Symbol>,
    index: FxHashMap<Name, usize>,
    /// A LOCAL INSTANCE has been read. It may have brought names that are not known here, and SANY keeps
    /// those LOCAL when an INSTANCE or a theorem brings them again: from there on these count as LOCAL.
    local_instance: bool,
    errors: Vec<String>,
}

impl Walk<'_> {
    fn symbol(&self, name: Name, kind: Kind, arity: usize, loc: Loc) -> Symbol {
        Symbol { name, kind, arity, module: self.me, loc, local: false, awaited: false }
    }

    fn error(&mut self, loc: Loc, msg: String) {
        self.errors.push(format!("{}\n\n{}", loc_str(&loc, &name_str(self.me)), msg));
    }

    /// Whether SANY has `s`: it reads the user's own copy of a standard module, and we do not.
    fn certain(&self, s: &Symbol) -> bool {
        s.loc != NOWHERE || (self.sources)(&name_str(s.module)).is_none()
    }

    /// Puts `s` in scope. If its name is taken, the earlier symbol stays and is returned.
    fn push(&mut self, s: Symbol) -> Option<Symbol> {
        if let Some(&i) = self.index.get(&s.name) {
            return Some(self.scope[i]);
        }
        self.index.insert(s.name, self.scope.len());
        self.scope.push(s);
        None
    }

    fn pop_to(&mut self, mark: usize) {
        for s in self.scope.drain(mark..) {
            self.index.remove(&s.name);
        }
    }

    /// SANY's `addSymbol`. For a second symbol of the same kind and arity it only warns, unless that is
    /// a parameter or a bound name.
    fn add(&mut self, s: Symbol) {
        let Some(old) = self.push(s) else { return };
        if (s.kind == Kind::Bound || s.kind != old.kind || s.arity != old.arity) && self.certain(&old) {
            let place = if old.loc == NOWHERE { format!("in module {}", old.module) } else { format!("at {}", loc_str(&old.loc, &name_str(old.module))) };
            self.error(s.loc, format!("Multiply-defined symbol '{}': this definition or declaration conflicts \nwith the one {}.", sany_name(&name_str(s.name)), place));
        }
    }

    fn declare<'p>(&mut self, names: impl IntoIterator<Item = &'p Param>, kind: Kind) {
        // (the parameters that the parser makes up for an operator symbol given as an argument are nowhere)
        for p in names.into_iter().filter(|p| p.loc != NOWHERE) {
            self.add(Symbol { awaited: kind == Kind::Operator, ..self.symbol(p.name, kind, p.arity, p.loc) });
        }
    }

    /// The names that EXTENDS brings, or an INSTANCE without a name: of those only the operators, since
    /// SANY leaves out some of the theorems. A name that is taken is passed over.
    fn import(&mut self, module: Name, instance: bool) {
        for s in self.inner.get(&module).or(self.outside.0.get(&module)).cloned().unwrap_or_default() {
            if !instance || s.kind == Kind::Operator {
                self.push(Symbol { local: instance && self.local_instance, ..s });
            }
        }
    }

    /// Returns the symbols the module gives to one that extends it.
    fn module(&mut self, ast: &'static ModuleNode) -> Vec<Symbol> {
        let mark = self.scope.len();
        // what an inner module extends hides the names around it
        let around = std::mem::take(&mut self.index);
        for m in &ast.extends {
            self.import(*m, false);
        }
        for (name, i) in &around {
            self.index.entry(*name).or_insert(*i);
        }
        for u in &ast.units {
            match u {
                Unit::Variables(names, _) => self.declare(names, Kind::Variable),
                Unit::Constants(names, _) => self.declare(names, Kind::Constant),
                Unit::Recursive(names, _) => self.declare(names, Kind::Operator),
                Unit::Def(d) => self.definition(d, mark),
                Unit::Instance(i) => self.instance(i),
                Unit::Assume { name, e, loc, .. } | Unit::Theorem { name, e, loc } => {
                    self.expr(e);
                    if let Some(name) = name {
                        self.add(Symbol { local: self.local_instance, ..self.symbol(*name, Kind::Fact, 0, *loc) });
                    }
                }
                Unit::Module(m) => {
                    let exports = self.module(m);
                    self.inner.insert(m.name, exports);
                }
            }
        }
        self.index = around;
        self.scope.drain(mark..).filter(|s| !s.local).collect()
    }

    fn instance(&mut self, i: &'static InstNode) {
        let mark = self.scope.len();
        // (not the operators among them: here SANY takes `_ <= _` for another name than `\leq`)
        self.declare(i.params.iter().filter(|p| p.arity == 0), Kind::Bound);
        for (_, e) in &i.substs {
            self.expr(e);
        }
        self.pop_to(mark);
        match i.name {
            Some(name) => self.add(Symbol { local: i.local, ..self.symbol(name, Kind::Instance, i.params.len(), i.loc) }),
            None => {
                self.local_instance |= i.local;
                self.import(i.module, true);
            }
        }
    }

    /// `level`: where the symbols of the module or the LET that `d` is in begin.
    fn definition(&mut self, d: &'static DefNode, level: usize) {
        let mark = self.scope.len();
        let new = Symbol { local: d.local, ..self.symbol(d.name, Kind::Operator, d.params.len(), d.loc) };
        self.declare(&d.params, Kind::Bound);
        let (is_fn, body) = match &d.body.e {
            E::FnDef { bounds, body, recname: Some(_), .. } => {
                self.bind(bounds);
                (true, &**body)
            }
            _ => (false, &d.body),
        };
        let taken = self.index.get(&d.name).copied();
        let declared = taken.filter(|&i| i >= level && self.scope[i].awaited);
        if declared.is_none() && taken.is_some_and(|i| self.certain(&self.scope[i])) {
            let what = if is_fn { format!("Function name `{}'", d.name) } else { format!("Operator {}", sany_name(&name_str(d.name))) };
            self.error(d.loc, format!("{} already defined or declared.", what));
        }
        // a function is in scope in its own body, an operator only after it
        if is_fn {
            self.push(Symbol { kind: Kind::Bound, ..new });
        }
        self.expr(body);
        self.pop_to(mark);
        match declared {
            // (a LOCAL on the definition of a RECURSIVE operator is ignored)
            Some(i) => self.scope[i] = Symbol { local: false, ..new },
            None if is_fn && taken.is_some() => {}
            None => self.add(new),
        }
    }

    /// All the sets are read before any of the names is bound.
    fn bind(&mut self, bounds: &'static [Bound]) {
        for set in bounds.iter().filter_map(|b| b.set.as_deref()) {
            self.expr(set);
        }
        for b in bounds {
            for (name, loc) in b.names.iter().chain(&b.tuple).flatten().zip(&b.locs) {
                self.add(self.symbol(*name, Kind::Bound, 0, *loc));
            }
        }
    }

    fn expr(&mut self, n: N) {
        let mark = self.scope.len();
        let body: N = match &n.e {
            E::Quant { bounds, body, .. } | E::SetMap { e: body, bounds } | E::FnDef { bounds, body, .. } => {
                self.bind(bounds);
                body
            }
            E::Choose { bound, body } | E::SetFilter { bound, pred: body } => {
                self.bind(std::slice::from_ref(bound));
                body
            }
            E::Lambda { params, body } | E::TQuant { params, body } => {
                self.declare(params, Kind::Bound);
                body
            }
            E::Let { defs, body } => {
                self.let_definitions(defs);
                body
            }
            _ => return for_children(n, &mut |c| self.expr(c)),
        };
        self.expr(body);
        self.pop_to(mark);
    }

    fn let_definitions(&mut self, defs: &'static [LetDef]) {
        let level = self.scope.len();
        // the RECURSIVE declarations not come to yet (the parser keeps each on the definition it announces)
        let mut ahead: Vec<&Param> = defs.iter().filter_map(|d| if let LetDef::Def(d) = d { d.rec.as_ref() } else { None }).collect();
        ahead.sort_by_key(|p| p.loc);
        for d in defs {
            let (LetDef::Def(DefNode { loc, .. }) | LetDef::Inst(InstNode { loc, .. })) = d;
            let passed = ahead.partition_point(|p| p.loc < *loc);
            self.declare(ahead.drain(..passed), Kind::Operator);
            match d {
                LetDef::Def(d) => self.definition(d, level),
                LetDef::Inst(i) => self.instance(i),
            }
        }
    }
}
