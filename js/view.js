// Tickthrough 1.1.1: read-only view of a share link. Nothing is sent anywhere.
(async function () {
  'use strict';
  const { engine: E, codec } = window.TT, box = document.getElementById('view');
  const add = (tag, text, parent, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; (parent || box).append(n); return n; };
  try {
    const d = await codec.decode(location.hash.slice(1));
    const slugs = await (await fetch('data/games/index.json')).json();
    if (!slugs.includes(d.g)) throw new Error('game');
    const p = await (await fetch('data/games/' + d.g + '/game.json')).json();
    const l = p.lists.find((x) => x.slug === d.l), raw = d.v && typeof d.v === 'object' ? d.v : {}, m = {};
    if (!l) throw new Error('list');
    for (const i of E.listItems(p, l)) { const n = Math.floor(Number(Object.hasOwn(raw, i.id) ? raw[i.id] : 0)); if (n > 0 && Number.isFinite(n)) m[i.id] = [Math.min(n, 999999999), 1]; }
    const pr = E.progress(p, l, m);
    box.replaceChildren();
    document.title = p.gameName + ': ' + l.title;
    add('h1', p.gameName + ': ' + l.title);
    add('p', pr.percent + '%, ' + pr.done + ' of ' + pr.total + ' finished', null, 'lead');
    add('p', 'This list may contain spoilers.', null, 'soft');
    const items = E.orderItems(E.listItems(p, l), Array.isArray(d.o) ? d.o.slice(0, 5000) : null);
    for (const c of l.categories) {
      add('h2', p.categories.find((x) => x.id === c).name);
      const ul = add('ul', '', null, 'shared');
      for (const i of items.filter((x) => x.category === c)) {
        const v = E.valueOf(m, i.id), done = E.isDone(i, v);
        add('li', (done ? 'Done: ' : 'To do: ') + i.name + (i.kind === 'counter' ? ' (' + (i.unit || '') + v.toLocaleString('en-US') + ' of ' + (i.unit || '') + i.target.toLocaleString('en-US') + ')' : ''), ul, done ? 'done' : '');
      }
    }
  } catch (e) {
    box.replaceChildren();
    add('h1', 'This link cannot be opened');
    add('p', 'It may be incomplete. Ask the person who sent it to copy it again.');
  }
})();
