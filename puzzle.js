/* Alibi generator: exactly `liars` statements are false for one and only one (culprit, hiding place). */
(function (root) {
  'use strict';

  var NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Esme', 'Felix', 'Gwen', 'Hugo', 'Iris', 'Jonah', 'Kira', 'Luis',
    'Mara', 'Nico', 'Opal', 'Priya', 'Quinn', 'Rosa', 'Sam', 'Theo', 'Vera', 'Wes', 'Yara', 'Zane'];
  var ROLES = ['Clerk', 'Bailiff', 'Juror', 'Reporter', 'Witness', 'Counsel', 'Stenographer', 'Intern', 'Paralegal', 'Deputy', 'Interpreter', 'Sketch artist'];
  var PLACES = ['library', 'judge’s chambers', 'jury room', 'cloakroom', 'evidence locker', 'cafeteria', 'archive', 'press box', 'mailroom', 'stairwell'];
  var ITEMS = ['gavel', 'court seal', 'judge’s robe', 'sealed verdict', 'bailiff’s key ring', 'docket book',
    'Exhibit A', 'stenographer’s tape', 'brass scales', 'witness list', 'judge’s reading glasses', 'founding charter'];
  var TRAITS = [
    { id: 'glasses', yes: 'wears glasses', no: 'doesn’t wear glasses' },
    { id: 'tie', yes: 'has a tie on', no: 'isn’t wearing a tie' },
    { id: 'hat', yes: 'wears a hat', no: 'isn’t wearing a hat' },
    { id: 'briefcase', yes: 'carries a briefcase', no: 'has no briefcase' }
  ];

  function pickInt(rnd, k) { return (rnd() * k) | 0; }
  function shuffle(list, rnd) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = pickInt(rnd, i + 1), t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }

  // Is statement s true if suspect c hid the item in place q? `all` is the full list (for claims about others).
  function truth(all, suspects, s, c, q) {
    switch (s.t) {
      case 'notme': return c !== s.self;
      case 'did': return c === s.a;
      case 'didnt': return c !== s.a;
      case 'either': return c === s.a || c === s.b;
      case 'neither': return c !== s.a && c !== s.b;
      case 'in': return q === s.p;
      case 'notin': return q !== s.p;
      case 'eitherin': return q === s.p || q === s.q;
      case 'trait': return suspects[c].traits.indexOf(s.trait) >= 0 === s.has;
      case 'lies': return !truth(all, suspects, all[s.a], c, q);
      case 'honest': return truth(all, suspects, all[s.a], c, q);
    }
    throw new Error('unknown statement');
  }

  function falseCount(p, c, q) {
    var k = 0;
    for (var i = 0; i < p.statements.length; i++) if (!truth(p.statements, p.suspects, p.statements[i], c, q)) k++;
    return k;
  }

  function solutions(p) {
    var out = [];
    for (var c = 0; c < p.suspects.length; c++) {
      for (var q = 0; q < p.places.length; q++) if (falseCount(p, c, q) === p.liars) out.push([c, q]);
    }
    return out;
  }

  var KINDS = ['notme', 'did', 'did', 'didnt', 'either', 'either', 'neither', 'in', 'in', 'notin', 'notin', 'eitherin', 'eitherin', 'trait', 'trait', 'lies', 'lies', 'honest'];

  function statement(rnd, self, count, places, kind) {
    var s = { t: kind, self: self };
    function other(not) {
      var x;
      do { x = pickInt(rnd, count); } while (x === self || x === not);
      return x;
    }
    if (kind === 'did' || kind === 'didnt' || kind === 'lies' || kind === 'honest') s.a = other(-1);
    if (kind === 'either' || kind === 'neither') { s.a = other(-1); s.b = other(s.a); }
    if (kind === 'in' || kind === 'notin' || kind === 'eitherin') s.p = pickInt(rnd, places);
    if (kind === 'eitherin') do { s.q = pickInt(rnd, places); } while (s.q === s.p);
    if (kind === 'trait') { s.trait = TRAITS[pickInt(rnd, TRAITS.length)].id; s.has = rnd() < 0.7; }
    return s;
  }

  function signature(s) {
    var pair = function (a, b) { return a < b ? a + ',' + b : b + ',' + a; };
    if (s.t === 'either' || s.t === 'neither') return s.t + pair(s.a, s.b);
    if (s.t === 'eitherin') return s.t + pair(s.p, s.q);
    return [s.t, s.t === 'notme' ? s.self : s.a, s.p, s.trait, s.has].join('|');
  }

  function wellFormed(list) {
    var seen = {}, kinds = {}, meta = 0, about = 0;
    for (var i = 0; i < list.length; i++) {
      var s = list[i], key = signature(s);
      if (seen[key]) return false;
      seen[key] = true;
      kinds[s.t] = (kinds[s.t] || 0) + 1;
      if (kinds[s.t] > 2) return false;
      if (s.t === 'lies' || s.t === 'honest') {
        meta++;
        var target = list[s.a].t;
        if (target === 'lies' || target === 'honest') return false; // no chains or loops
      }
      if (s.t === 'in' || s.t === 'notin' || s.t === 'eitherin') about++;
    }
    return meta >= 1 && meta <= 2 && about >= 2 && about <= Math.ceil(list.length / 2);
  }

  function sizeFor(day) {
    var d = (((day - 1) % 7) + 7) % 7;
    return { suspects: [6, 6, 7, 7, 5, 5, 6][d], places: [4, 5, 5, 5, 4, 4, 4][d] };
  }

  function generate(day, makeRng) {
    var size = sizeFor(day), rnd = makeRng(day * 4241 + 1234567);
    var names = shuffle(NAMES.slice(), rnd).slice(0, size.suspects).sort();
    var roles = shuffle(ROLES.slice(), rnd);
    var places = shuffle(PLACES.slice(), rnd).slice(0, size.places);
    var item = ITEMS[(day - 1) % ITEMS.length];
    var suspects;
    do {
      suspects = names.map(function (n, i) {
        return { name: n, role: roles[i], traits: TRAITS.filter(function () { return rnd() < 0.34; }).map(function (t) { return t.id; }).slice(0, 2) };
      });
    } while (!TRAITS.every(function (t) {
      var k = suspects.filter(function (s) { return s.traits.indexOf(t.id) >= 0; }).length;
      return k >= 1 && k <= size.suspects - 2;
    }));

    for (var tries = 1; tries <= 200000; tries++) {
      var liars = 2 + pickInt(rnd, size.suspects - 3);
      var p = { item: item, suspects: suspects, places: places, liars: liars, statements: [] };
      for (var i = 0; i < size.suspects; i++) {
        p.statements.push(statement(rnd, i, size.suspects, size.places, KINDS[pickInt(rnd, KINDS.length)]));
      }
      if (!wellFormed(p.statements)) continue;
      var found = solutions(p);
      if (found.length !== 1) continue;
      // Each statement should matter: drop puzzles where one is true (or false) in every single scenario.
      var dull = p.statements.some(function (s) {
        var t = 0, all = size.suspects * size.places;
        for (var c = 0; c < size.suspects; c++) {
          for (var q = 0; q < size.places; q++) if (truth(p.statements, suspects, s, c, q)) t++;
        }
        return t === 0 || t === all;
      });
      if (dull) continue;
      p.solution = found[0];
      p.tries = tries;
      return p;
    }
    throw new Error('no puzzle for day ' + day);
  }

  function say(p, s) {
    var n = function (i) { return p.suspects[i].name; };
    var at = function (i) { return 'the ' + p.places[i]; };
    var trait = TRAITS.filter(function (t) { return t.id === s.trait; })[0];
    switch (s.t) {
      case 'notme': return 'It wasn’t me.';
      case 'did': return n(s.a) + ' took it.';
      case 'didnt': return n(s.a) + ' didn’t take it.';
      case 'either': return 'It was ' + n(s.a) + ' or ' + n(s.b) + '.';
      case 'neither': return 'Neither ' + n(s.a) + ' nor ' + n(s.b) + ' took it.';
      case 'in': return 'It’s hidden in ' + at(s.p) + '.';
      case 'notin': return 'It is not in ' + at(s.p) + '.';
      case 'eitherin': return 'It’s in ' + at(s.p) + ' or ' + at(s.q) + '.';
      case 'trait': return 'Whoever took it ' + (s.has ? trait.yes : trait.no) + '.';
      case 'lies': return n(s.a) + ' is lying.';
      case 'honest': return n(s.a) + ' is telling the truth.';
    }
    return '';
  }

  var api = { generate: generate, solutions: solutions, truth: truth, say: say, sizeFor: sizeFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Puzzle = api;
})(this);
