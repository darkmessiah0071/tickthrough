// Tickthrough 1.1.1: pure logic. No DOM, no chrome.*, no game names.
(function (root) {
  'use strict';
  const TT = (root.TT = root.TT || {});
  const cfg = TT.config;
  const ID = /^[a-z0-9-]{1,40}$/i;
  const SAFE_KEYS = (o) => Object.keys(o || {}).filter((k) => ID.test(k) && !['constructor', 'prototype'].includes(k));
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const clampTs = (t, now) => {
    const n = Number(t);
    return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), now + 300000) : 1;
  };

  const cleanText = (n, max) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

  function newGame(noun) {
    return {
      active: 'main',
      profiles: { main: { name: noun ? noun + ' 1' : 'Main', created: 1, renamed: 1, items: {}, notes: {}, order: {}, goals: {} } },
      shared: {},
      deleted: {}
    };
  }
  function newState() {
    return { v: 1, settings: { theme: 'auto', spoilerSafe: true, badge: false, autoTick: true, panelClick: false, missables: true, tabs: {}, game: '', welcomed: false }, games: {} };
  }

  function cleanItems(src, now) {
    const out = {};
    for (const id of SAFE_KEYS(src)) {
      const e = src[id];
      if (!Array.isArray(e)) continue;
      const v = Math.floor(Number(e[0]));
      if (!Number.isFinite(v)) continue;
      out[id] = [Math.max(0, Math.min(v, 999999999)), clampTs(e[1], now)];
    }
    return out;
  }
  function cleanNotes(src, now) {
    const out = {};
    for (const id of SAFE_KEYS(src)) {
      const e = src[id];
      if (Array.isArray(e) && typeof e[0] === 'string') out[id] = [e[0].slice(0, cfg.NOTE_MAX), clampTs(e[1], now)];
    }
    return out;
  }
  function cleanOrder(src, now) {
    const out = {};
    for (const id of SAFE_KEYS(src)) {
      const e = src[id];
      if (Array.isArray(e) && Array.isArray(e[0])) {
        out[id] = [e[0].filter((x) => typeof x === 'string' && ID.test(x)).slice(0, 5000), clampTs(e[1], now)];
      }
    }
    return out;
  }
  // A deleted goal stays as null so the deletion also reaches the user's other computers.
  function cleanGoals(src, now) {
    const out = {};
    for (const id of SAFE_KEYS(src).slice(0, 1000)) {
      const e = src[id];
      if (!Array.isArray(e)) continue;
      const g = isObj(e[0]) ? { n: cleanText(e[0].n, cfg.GOAL_MAX), t: Math.max(1, Math.min(Math.floor(Number(e[0].t)) || 1, 999999999)) } : null;
      out[id] = [g && g.n ? g : null, clampTs(e[1], now)];
    }
    return out;
  }
  const cleanName = (n, fallback) => {
    return cleanText(n, cfg.NAME_MAX) || fallback || 'Main';
  };

  // Accepts anything (old data, imported files, synced data) and returns a valid state.
  function sanitize(raw, now) {
    now = now || Date.now();
    const s = newState();
    if (!isObj(raw)) return s;
    const st = isObj(raw.settings) ? raw.settings : {};
    s.settings.theme = ['auto', 'dark', 'light'].includes(st.theme) ? st.theme : 'auto';
    s.settings.spoilerSafe = st.spoilerSafe !== false;
    s.settings.badge = st.badge === true;
    s.settings.autoTick = st.autoTick !== false;
    s.settings.panelClick = st.panelClick === true;
    s.settings.missables = st.missables !== false;
    for (const slug of SAFE_KEYS(st.tabs)) if (ID.test(st.tabs[slug])) s.settings.tabs[slug] = String(st.tabs[slug]);
    s.settings.game = ID.test(st.game || '') ? st.game : '';
    s.settings.welcomed = st.welcomed === true;
    for (const slug of SAFE_KEYS(raw.games)) {
      const g = raw.games[slug];
      if (!isObj(g)) continue;
      const out = { active: 'main', profiles: {}, shared: cleanItems(g.shared, now), deleted: {} };
      for (const id of SAFE_KEYS(g.deleted)) out.deleted[id] = clampTs(g.deleted[id], now);
      for (const id of SAFE_KEYS(g.profiles).slice(0, cfg.MAX_PROFILES)) {
        const p = g.profiles[id];
        if (!isObj(p)) continue;
        out.profiles[id] = {
          name: cleanName(p.name), created: clampTs(p.created, now), renamed: clampTs(p.renamed, now),
          items: cleanItems(p.items, now), notes: cleanNotes(p.notes, now), order: cleanOrder(p.order, now), goals: cleanGoals(p.goals, now)
        };
      }
      if (!Object.keys(out.profiles).length) out.profiles = newGame().profiles;
      out.active = out.profiles[g.active] ? g.active : firstProfile(out);
      s.games[slug] = out;
    }
    return s;
  }

  function firstProfile(game) {
    return Object.keys(game.profiles).sort((a, b) =>
      (game.profiles[a].created - game.profiles[b].created) || (a < b ? -1 : 1))[0];
  }

  // Newest change to each key wins. Ties resolve the same way on every device.
  function mergeMap(a, b) {
    const out = Object.assign({}, a);
    for (const k of Object.keys(b)) {
      const x = out[k], y = b[k];
      if (!x || y[1] > x[1] || (y[1] === x[1] && JSON.stringify(y[0]) > JSON.stringify(x[0]))) out[k] = y;
    }
    return out;
  }
  // a = this device (its settings and open profile are kept), b = the other copy.
  function merge(a, b) {
    const out = JSON.parse(JSON.stringify(a));
    for (const slug of Object.keys(b.games)) {
      const y = b.games[slug];
      if (!out.games[slug]) { out.games[slug] = JSON.parse(JSON.stringify(y)); continue; }
      const x = out.games[slug];
      x.shared = mergeMap(x.shared, y.shared);
      for (const id of Object.keys(y.deleted)) x.deleted[id] = Math.max(x.deleted[id] || 0, y.deleted[id]);
      for (const id of Object.keys(y.profiles)) {
        const p = x.profiles[id], q = y.profiles[id];
        if (!p) { x.profiles[id] = JSON.parse(JSON.stringify(q)); continue; }
        if (q.renamed > p.renamed || (q.renamed === p.renamed && q.name > p.name)) { p.name = q.name; p.renamed = q.renamed; }
        p.items = mergeMap(p.items, q.items);
        p.notes = mergeMap(p.notes, q.notes);
        p.order = mergeMap(p.order, q.order);
        p.goals = mergeMap(p.goals, q.goals);
      }
    }
    for (const slug of Object.keys(out.games)) {
      const g = out.games[slug];
      for (const id of Object.keys(g.deleted)) if (Object.keys(g.profiles).length > 1) delete g.profiles[id];
      if (!g.profiles[g.active]) g.active = firstProfile(g);
    }
    return out;
  }

  // Makes a restored backup win over synced copies: every difference is stamped as a new change.
  function asNewest(incoming, current, now) {
    const stamp = (inc, cur, empty) => {
      const out = {};
      for (const k of new Set([...Object.keys(inc || {}), ...Object.keys(cur || {})])) {
        const a = inc && inc[k], b = cur && cur[k];
        if (a && b && JSON.stringify(a[0]) === JSON.stringify(b[0])) out[k] = b;
        else out[k] = [a ? a[0] : empty, Math.max(now, b ? b[1] + 1 : 0)];
      }
      return out;
    };
    const out = JSON.parse(JSON.stringify(incoming));
    for (const slug of Object.keys(current.games)) if (!out.games[slug]) out.games[slug] = newGame();
    for (const slug of Object.keys(out.games)) {
      const g = out.games[slug], c = current.games[slug] || { profiles: {}, shared: {}, deleted: {} };
      g.shared = stamp(g.shared, c.shared, 0);
      for (const id of Object.keys(g.profiles)) {
        const p = g.profiles[id], q = c.profiles[id] || {};
        p.items = stamp(p.items, q.items, 0); p.notes = stamp(p.notes, q.notes, ''); p.order = stamp(p.order, q.order, []); p.goals = stamp(p.goals, q.goals, null);
        p.renamed = Math.max(now, (q.renamed || 0) + 1);
        if (c.deleted[id] || g.deleted[id]) { // a deleted profile comes back under a new id
          const fresh = 'r' + now.toString(36) + id.slice(0, 20);
          g.profiles[fresh] = p; delete g.profiles[id];
          if (g.active === id) g.active = fresh;
        }
      }
      const gone = Object.assign({}, c.deleted, g.deleted);
      for (const id of Object.keys(c.profiles)) if (!g.profiles[id]) gone[id] = now;
      g.deleted = gone;
    }
    return out;
  }

  const bucket = (game, profileId, list) =>
    list.scope === 'account' ? game.shared : (game.profiles[profileId] || { items: {} }).items;
  const valueOf = (map, id) => (map[id] ? map[id][0] : 0);
  const targetOf = (item) => (item.kind === 'counter' ? item.target : 1);
  const isDone = (item, v) => v >= targetOf(item);

  // Every ticked item, and every counter above zero, uses one checkoff.
  function usedCheckoffs(state) {
    let n = 0;
    const count = (m) => { for (const k of Object.keys(m)) if (m[k][0] > 0) n++; };
    for (const g of Object.values(state.games)) {
      count(g.shared);
      for (const p of Object.values(g.profiles)) count(p.items);
    }
    return n;
  }
  const GOALS = Object.freeze({ slug: 'goals', title: 'My goals', short: 'Goals', categories: ['goals'], scope: 'profile', custom: true });
  function goalItems(profile) {
    return Object.keys((profile && profile.goals) || {}).filter((id) => profile.goals[id][0])
      .map((id, i) => ({ id, kind: profile.goals[id][0].t > 1 ? 'counter' : 'check', target: profile.goals[id][0].t, name: profile.goals[id][0].n, summary: '', category: 'goals', order: i + 1, spoiler: 0, missable: false, custom: true }));
  }
  function listItems(pack, list, profile) {
    if (list.custom) return goalItems(profile);
    const cats = new Set(list.categories);
    return pack.items.filter((i) => cats.has(i.category));
  }
  function progress(pack, list, map, profile) {
    const byCat = {};
    let done = 0, sum = 0, total = 0;
    for (const c of list.categories) byCat[c] = { done: 0, total: 0, sum: 0 };
    for (const it of listItems(pack, list, profile)) {
      const v = valueOf(map, it.id), f = Math.min(1, v / targetOf(it)), c = byCat[it.category];
      total++; c.total++; sum += f; c.sum += f;
      if (isDone(it, v)) { done++; c.done++; }
    }
    // Round down so 100% only ever means finished.
    return { done, total, percent: total ? Math.floor((sum / total) * 100 + 1e-9) : 0, byCat };
  }
  // Items the game itself completes as a result of this change, such as a trophy for a mission.
  // get(id) returns the current value. Repeats, because one result can complete another.
  function autoTicks(pack, get) {
    const added = new Map(), val = (id) => (added.has(id) ? added.get(id) : get(id));
    const done = (i) => isDone(i, val(i.id));
    for (let more = true; more;) {
      more = false;
      for (const i of pack.items) {
        if (!i.auto || done(i)) continue;
        const l = i.auto.list && pack.lists.find((x) => x.slug === i.auto.list);
        if (l ? listItems(pack, l).every((x) => x.id === i.id || done(x)) : val(i.auto.item) >= i.auto.min) { added.set(i.id, targetOf(i)); more = true; }
      }
    }
    return [...added.keys()].map((id) => pack.items.find((i) => i.id === id));
  }
  // The next deadline in a sequence that still has something unfinished attached to it.
  function nextLock(pack, get) {
    const l = pack.lists.find((x) => x.sequence);
    if (!l) return null;
    const seq = listItems(pack, l), left = pack.items.filter((i) => i.missable && !isDone(i, get(i.id)));
    // Missions can be played slightly out of order, so start after the last one ticked.
    let from = -1;
    seq.forEach((m, n) => { if (isDone(m, get(m.id))) from = n; });
    for (let n = from + 1; n < seq.length; n++) {
      const items = left.filter((i) => i.missable.mission === seq[n].id);
      if (items.length) return { mission: seq[n], items };
    }
    return null;
  }
  const isLocked = (pack, item, get) => {
    if (!item.missable || isDone(item, get(item.id))) return false;
    const m = pack.items.find((i) => i.id === item.missable.mission);
    return isDone(m, get(m.id));
  };
  function totals(pack, get) {
    const out = new Map();
    for (const i of pack.items) if (i.effect) {
      const t = out.get(i.effect.stat) || { stat: i.effect.stat, unit: (pack.statUnits || {})[i.effect.stat] || '', have: 0, all: 0 };
      t.all += i.effect.amount; if (isDone(i, get(i.id))) t.have += i.effect.amount;
      out.set(i.effect.stat, t);
    }
    return [...out.values()];
  }
  function orderItems(items, order) {
    if (!order || !order.length) return items.slice();
    const pos = new Map(order.map((id, i) => [id, i]));
    return items.slice().sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e6 + a.order) - (pos.has(b.id) ? pos.get(b.id) : 1e6 + b.order));
  }
  const fold = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function matches(item, catName, q) {
    const words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return true;
    const hay = fold([item.name, item.summary, item.reward, item.tier, catName].join(' '));
    return words.every((w) => hay.includes(w));
  }

  function validatePack(p) {
    const bad = [];
    if (!isObj(p) || p.schemaVersion !== 1) return ['wrong schema'];
    for (const k of ['slug', 'gameName', 'shortName', 'publisher', 'gameVersion', 'profileNoun']) if (typeof p[k] !== 'string' || !p[k]) bad.push('missing ' + k);
    const cats = new Set((p.categories || []).map((c) => c.id)), ids = new Set();
    for (const l of p.lists || []) {
      if (!['profile', 'account'].includes(l.scope)) bad.push('bad scope ' + l.slug);
      if (!l.short || !l.title) bad.push('list needs names ' + l.slug);
      for (const c of l.categories) if (!cats.has(c)) bad.push('unknown category ' + c);
    }
    for (const i of p.items || []) {
      if (!ID.test(i.id) || ids.has(i.id)) bad.push('bad or repeated id ' + i.id);
      ids.add(i.id);
      if (!cats.has(i.category)) bad.push('unknown category on ' + i.id);
      if (i.kind === 'counter' ? !(i.target > 1) : i.kind !== 'check') bad.push('bad kind ' + i.id);
      if (i.outOf && i.outOf < i.target) bad.push('target above total ' + i.id);
      if (i.missable && (!i.missable.when || !(p.items || []).some((m) => m.id === i.missable.mission))) bad.push('bad missable ' + i.id);
      if (i.auto && !(i.auto.list ? (p.lists || []).some((l) => l.slug === i.auto.list) : (p.items || []).some((m) => m.id === i.auto.item && i.auto.min >= 1 && i.auto.min <= (m.outOf || m.target || 1)))) bad.push('bad auto ' + i.id);
      if (!i.verification || i.verification.status === 'verify' || /\[VERIFY\]/.test(JSON.stringify(i))) bad.push('unverified ' + i.id);
    }
    return bad;
  }

  TT.engine = {
    newGame, newState, sanitize, merge, asNewest, firstProfile, cleanName, bucket, valueOf, targetOf, isDone,
    usedCheckoffs, autoTicks, nextLock, isLocked, totals, GOALS, listItems, progress, orderItems, matches, validatePack
  };
})(typeof self !== 'undefined' ? self : globalThis);
