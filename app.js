const keep = { get: () => { try { return localStorage.getItem('lang'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('lang', v); } catch { /* private mode */ } } };
const q = new URLSearchParams(location.search);
let lang = (q.get('lang') || keep.get() || navigator.language || 'en').startsWith('de') ? 'de' : 'en';
let role = Object.hasOwn(ROLES, q.get('for') || '') ? q.get('for') : '';
const t = (pair) => pair[lang === 'de' ? 1 : 0], $ = (s) => document.querySelector(s);
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 13l7 7 7-7"/></svg>';

function order() {
  const live = PROJECTS.filter((p) => p.live);
  return role ? [...live].sort((a, b) => (ROLES[role].order.indexOf(a.id) + 99) % 99 - (ROLES[role].order.indexOf(b.id) + 99) % 99) : live;
}
function draw() {
  const list = order(), de = lang === 'de';
  document.documentElement.lang = lang;
  document.title = t(['Saheel Khirodkar: transport projects', 'Saheel Khirodkar: Projekte im Verkehrswesen']);
  $('#lang').textContent = de ? 'English' : 'Deutsch'; $('#lang').lang = de ? 'en' : 'de';
  $('#main').innerHTML = `
  <div class="wrap hero">
    <div>
      <h1>Saheel Khirodkar</h1>
      <p class="study">${t(['M.Sc. Transportation Systems, Technical University of Munich', 'M.Sc. Transportation Systems, Technische Universität München'])}</p>
      <p class="lead">${t(['These projects use open data to answer questions from transport planning: how much traffic a building brings, which train connections fail, and what a new underground line changes.', 'Diese Projekte beantworten mit offenen Daten Fragen aus der Verkehrsplanung: wie viel Verkehr ein Gebäude bringt, welche Zuganschlüsse scheitern und was eine neue U-Bahn-Strecke ändert.'])}</p>
      <fieldset><legend>${t(['Show the best match first for', 'Passende Projekte zuerst für'])}</legend>${Object.entries(ROLES).map(([k, r]) => `<button type="button" data-role="${k}" aria-pressed="${role === k}">${t(r.label)}</button>`).join('')}</fieldset>
    </div>
    <nav class="sign" aria-label="${t(['Projects', 'Projekte'])}"><ul>${list.map((p) => `<li><a href="#${p.id}">${arrow}<span><b>${t(p.name)}</b><small>${t(p.field)}</small></span></a></li>`).join('')}</ul></nav>
  </div>
  ${list.map((p) => `<section class="wrap project" id="${p.id}" tabindex="-1">
    <div class="words">
      <p class="name">${t(p.name)}</p><h2>${t(p.finding)}</h2>
      ${role ? `<p class="why">${t(p.why[role])}</p>` : ''}
      <p>${t(p.text)}</p>
      <dl><dt>${t(['Methods', 'Methoden'])}</dt><dd>${t(p.methods)}</dd><dt>${t(['Limits', 'Grenzen'])}</dt><dd>${t(p.limit)}</dd></dl>
      <p class="links">${p.links.map(([u, l], i) => `<a href="${u}"${i ? '' : ' class="main"'}${l[0] === 'Code' ? ` aria-label="Code: ${t(p.name)}"` : ''}>${t(l)}</a>`).join('')}</p>
    </div>
    <a class="shot${p.wide ? ' wide' : ''}" href="${p.links[0][0]}" style="background:${p.color}" tabindex="-1" aria-hidden="true"><img src="${t(p.img)}" alt="" width="${p.wide ? 1310 : 880}" height="${p.wide ? 820 : p.id === 'site' ? 1110 : 1240}"></a>
  </section>`).join('')}
  <section class="wrap how"><h2>${t(['How the projects are made', 'Wie die Projekte entstehen'])}</h2>
    <p>${t(['All projects use open data and free services, and each one names its sources and limits. Automatic tests run before an update goes online. The code was developed with AI assistance (Claude Code).', 'Alle Projekte nutzen offene Daten und kostenlose Dienste und nennen ihre Quellen und Grenzen. Automatische Tests laufen, bevor eine Änderung online geht. Der Code entstand mit KI-Unterstützung (Claude Code).'])}</p></section>`;
  $('#foot').innerHTML = `<p><a href="https://github.com/Saheelism">github.com/Saheelism</a></p><p>${t(['Independent student projects, not connected with the City of Munich, MVV, MVG or Deutsche Bahn. This page sets no cookies and does not track visitors.', 'Unabhängige Studienprojekte ohne Verbindung zur Landeshauptstadt München, zu MVV, MVG oder Deutscher Bahn. Diese Seite setzt keine Cookies und verfolgt niemanden.'])}</p>
    <p>${t(['Data in the pictures: Deutsche Bahn and MVV timetables (CC BY 4.0), Zensus 2022 © Statistisches Bundesamt (Destatis), map © OpenStreetMap contributors, OpenMapTiles and OpenFreeMap.', 'Daten in den Bildern: Fahrpläne von Deutscher Bahn und MVV (CC BY 4.0), Zensus 2022 © Statistisches Bundesamt (Destatis), Karte © OpenStreetMap-Mitwirkende, OpenMapTiles und OpenFreeMap.'])}</p>`;
}
const address = () => { const u = new URL(location.href); role ? u.searchParams.set('for', role) : u.searchParams.delete('for'); if (u.searchParams.has('lang')) u.searchParams.set('lang', lang); history.replaceState(null, '', u); };
$('#lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; keep.set(lang); address(); draw(); };
$('#main').addEventListener('click', (e) => {
  const b = e.target.closest('[data-role]'); if (!b) return;
  role = role === b.dataset.role ? '' : b.dataset.role; const pressed = b.dataset.role; address(); draw(); $(`[data-role="${pressed}"]`).focus({ preventScroll: true });
});
draw();
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
