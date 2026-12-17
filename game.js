(function () {
  'use strict';
  var K = window.Kit, P = window.Puzzle;
  var TRIES = 3;

  var game = K.start({
    key: 'alibi',
    name: 'Alibi',
    help: '<p>Something has gone missing from the courthouse. Every suspect gives one statement, and you are told <b>exactly how many are lying</b>.</p>' +
      '<p>Work out <b>who took it</b> and <b>where it is hidden</b>. Only one answer makes the number of lies come out right.</p>' +
      '<p>Tap a suspect to mark them <span style="color:var(--red)">lying</span> or <span style="color:var(--green)">truthful</span> as you reason. Then pick a suspect and a place and make your accusation. You get three.</p>' +
      '<p class="muted">The culprit may be lying or telling the truth, and so may anyone else. The tags under a name show what that person has on them.</p>'
  });
  var state = game.state;
  var p = P.generate(game.day, K.rng);
  var count = p.suspects.length;
  if (!state.marks || state.marks.length !== count) state.marks = new Array(count).fill(0);
  if (!state.guesses) state.guesses = [];
  var pick = { who: null, where: null };

  var app = K.$('app');
  app.appendChild(K.el('p', { class: 'intro', text: 'The ' + p.item + ' is missing. Who took it, and where is it hidden?' }));
  app.appendChild(K.el('p', { id: 'rule', html: 'Exactly <b>' + p.liars + '</b> of the ' + count + ' are lying.' }));
  var tally = K.el('p', { class: 'muted', id: 'tally' });
  app.appendChild(tally);

  var cards = p.suspects.map(function (s, i) {
    var card = K.el('button', { class: 'suspect', onclick: function () { mark(i); } }, [
      K.el('span', { class: 'who' }, [K.el('b', { text: s.name }), K.el('span', { class: 'muted', text: s.role })]),
      K.el('span', { class: 'quote', text: '“' + P.say(p, p.statements[i]) + '”' }),
      K.el('span', { class: 'tags' }, s.traits.map(function (t) { return K.el('span', { class: 'tag', text: t }); }).concat([K.el('span', { class: 'flag' })]))
    ]);
    return card;
  });
  app.appendChild(K.el('div', { id: 'suspects' }, cards));

  function chips(label, items, key) {
    var list = items.map(function (text, i) {
      return K.el('button', { class: 'chip', text: text, onclick: function () { pick[key] = pick[key] === i ? null : i; paint(); } });
    });
    return { node: K.el('div', { class: 'choose' }, [K.el('p', { class: 'muted', text: label }), K.el('div', { class: 'chips', role: 'group', 'aria-label': label }, list)]), list: list };
  }
  var whoChips = chips('Who took it?', p.suspects.map(function (s) { return s.name; }), 'who');
  var whereChips = chips('Where is it?', p.places.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }), 'where');
  var accuseBtn = K.el('button', { class: 'btn primary', id: 'accuse', onclick: accuse });
  var log = K.el('ul', { id: 'log' });
  var form = K.el('div', { id: 'form' }, [whoChips.node, whereChips.node, K.el('div', { class: 'row' }, [accuseBtn])]);
  app.appendChild(form);
  app.appendChild(log);

  function won() {
    var g = state.guesses[state.guesses.length - 1];
    return !!g && g[0] === p.solution[0] && g[1] === p.solution[1];
  }

  function mark(i) {
    if (state.done) return;
    state.marks[i] = (state.marks[i] + 1) % 3; // 0 unsure, 1 lying, 2 truthful
    K.persist();
    paint();
  }

  function accuse() {
    if (state.done || pick.who === null || pick.where === null) return;
    var g = [pick.who, pick.where];
    if (state.guesses.some(function (x) { return x[0] === g[0] && x[1] === g[1]; })) {
      K.toast('You already tried that one.');
      pick.who = pick.where = null;
      paint();
      return;
    }
    state.guesses.push(g);
    if (won()) K.finish(true);
    else if (state.guesses.length >= TRIES) K.finish(false);
    else {
      var lies = 0;
      p.statements.forEach(function (s) { if (!P.truth(p.statements, p.suspects, s, g[0], g[1])) lies++; });
      K.toast('No. That would mean ' + lies + (lies === 1 ? ' liar' : ' liars') + ', not ' + p.liars + '.');
      pick.who = pick.where = null;
    }
    K.persist();
    paint();
  }

  function paint() {
    var marked = 0;
    cards.forEach(function (card, i) {
      var v = state.marks[i];
      if (state.done) v = P.truth(p.statements, p.suspects, p.statements[i], p.solution[0], p.solution[1]) ? 2 : 1;
      if (v === 1) marked++;
      card.classList.toggle('lie', v === 1);
      card.classList.toggle('true', v === 2);
      card.classList.toggle('culprit', !!state.done && i === p.solution[0]);
      card.querySelector('.flag').textContent = state.done && i === p.solution[0] ? 'took it' : v === 1 ? 'lying' : v === 2 ? 'truthful' : '';
    });
    tally.textContent = state.done ? '' : marked ? marked + ' of ' + p.liars + ' liars marked' : 'Tap a suspect to mark them.';
    whoChips.list.forEach(function (c, i) { c.setAttribute('aria-pressed', pick.who === i); });
    whereChips.list.forEach(function (c, i) { c.setAttribute('aria-pressed', pick.where === i); });
    accuseBtn.disabled = pick.who === null || pick.where === null;
    var left = TRIES - state.guesses.length;
    accuseBtn.textContent = 'Accuse (' + left + ' left)';
    form.hidden = !!state.done;
    log.textContent = '';
    state.guesses.forEach(function (g) {
      var right = g[0] === p.solution[0] && g[1] === p.solution[1];
      log.appendChild(K.el('li', { class: right ? 'right' : 'wrong', text: (right ? '✓ ' : '✕ ') + p.suspects[g[0]].name + ', ' + p.places[g[1]] }));
    });
    if (state.done) showResult();
  }

  function showResult() {
    var win = won(), used = state.guesses.length;
    var answer = p.suspects[p.solution[0]].name + ' took the ' + p.item + ' and hid it in the ' + p.places[p.solution[1]] + '.';
    var squares = state.guesses.map(function (g) { return g[0] === p.solution[0] && g[1] === p.solution[1] ? '🟩' : '🟥'; }).join('');
    K.result({
      title: win ? (used === 1 ? 'Case closed on the first try' : 'Case closed') : 'The culprit walked',
      detail: answer,
      share: ['🕵️ ' + (win ? used : 'X') + '/' + TRIES + ' ' + squares]
    });
  }

  paint();
})();
