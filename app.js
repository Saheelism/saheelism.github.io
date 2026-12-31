const keep = { get: () => { try { return localStorage.getItem('lang'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('lang', v); } catch { /* private mode */ } } };
const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), touch = matchMedia('(hover: none)').matches;
let lang = (q.get('lang') || keep.get() || navigator.language || 'en').startsWith('de') ? 'de' : 'en', role = Object.hasOwn(ROLES, q.get('for') || '') ? q.get('for') : '', info = null;
const t = (pair) => pair[lang === 'de' ? 1 : 0].replace(/(\d) %/g, '$1\u00a0%'), num = (n) => new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB').format(n);

function order() {
  const live = PROJECTS.filter((p) => p.live);
  return role ? [...live].sort((a, b) => (ROLES[role].order.indexOf(a.id) + 99) % 99 - (ROLES[role].order.indexOf(b.id) + 99) % 99) : live;
}
function draw() {
  const list = order(), de = lang === 'de', name = (id) => t(PROJECTS.find((p) => p.id === id).name);
  document.documentElement.lang = lang; document.title = t(['Saheel Khirodkar: transport projects', 'Saheel Khirodkar: Projekte im Verkehrswesen']);
  $('#lang').textContent = de ? 'English' : 'Deutsch'; $('#lang').lang = de ? 'en' : 'de'; pauseLabel();
  $('#pins').setAttribute('aria-label', t(['Projects on the map', 'Projekte auf der Karte']));
  $('#pins').innerHTML = list.map((p) => `<a href="#${p.id}" data-pin="${p.id}" class="${p.side}"><b>${t(p.short)}</b><small>${t(p.field)}</small></a>`).join('');
  $('#main').innerHTML = `
  <section class="hero" id="start" data-scene="start">
    <h1>Saheel Khirodkar</h1>
    <p class="study">${t(['Transportation technologist, now studying transport systems at TU Munich', 'Transportation Technologist, jetzt im Master Transportation Systems an der TU München'])}</p>
    <p class="lead">${touch ? t(['Touch the map. The lit area is how far you get from there by public transport in 30 minutes. The signs are my projects.', 'Berühre die Karte. Hell ist, wie weit man von dort in 30 Minuten mit dem ÖPNV kommt. Die Schilder sind meine Projekte.'])
      : t(['Move across the map. The lit area is how far you get from there by public transport in 30 minutes. The signs are my projects.', 'Fahr mit der Maus über die Karte. Hell ist, wie weit man von dort in 30 Minuten mit dem ÖPNV kommt. Die Schilder sind meine Projekte.'])}</p>
    <div class="board" id="board" aria-hidden="true"></div>
    <a class="next" href="#studies">${t(['Background and projects', 'Werdegang und Projekte'])}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M5 13l7 7 7-7"/></svg></a>
  </section>
  <section class="stage" id="studies" data-scene="studies" tabindex="-1"><div class="panel">
    <h2>${t(['Technology, planning, systems', 'Technik, Planung, Systeme'])}</h2><p>${t(['One subject, seen from three sides.', 'Ein Thema, von drei Seiten gesehen.'])}</p>
    <ol class="line">${STUDIES.map((s) => `<li><small>${t(s.years)}</small><h3>${t(s.what)}</h3><p>${t(s.where)}</p><p>${t(s.text)} <a href="#${s.see}">${name(s.see)}</a></p></li>`).join('')}</ol>
    <fieldset><legend>${t(['Show the projects that fit best first for', 'Passende Projekte zuerst für'])}</legend>${Object.entries(ROLES).map(([k, r]) => `<button type="button" data-role="${k}" aria-pressed="${role === k}">${t(r.label)}</button>`).join('')}</fieldset>
  </div></section>
  ${list.map((p) => `<section class="stage" id="${p.id}" data-scene="${p.id}" tabindex="-1"><div class="panel">
    <p class="name">${t(p.name)}</p><h2>${t(p.finding)}</h2>
    ${role ? `<p class="why">${t(p.why[role])}</p>` : ''}<p>${t(p.text)}</p>
    <p class="links">${p.links.map(([u, l], i) => `<a href="${u}"${i ? '' : ' class="main"'}${l[0] === 'Code' ? ` aria-label="Code: ${t(p.name)}"` : ''}>${t(l)}</a>`).join('')}</p>
    <a class="shot${p.wide ? ' wide' : ''}" href="${p.links[0][0]}" style="background:${p.color}" tabindex="-1" aria-hidden="true"><img src="${t(p.img)}" alt="" loading="lazy" width="${p.wide ? 1310 : 880}" height="${p.wide ? 820 : p.id === 'site' ? 1110 : 1240}"></a>
    <dl><dt>${t(['Methods', 'Methoden'])}</dt><dd>${t(p.methods)}</dd><dt>${t(['Limits', 'Grenzen'])}</dt><dd>${t(p.limit)}</dd></dl>
    ${p.id === 'connections' ? `<p class="key">${t(['On the map: of 100 changes, 72 worked, 20 were missed (yellow) and 8 failed because a train was cancelled (blue).', 'Auf der Karte: Von 100 Umstiegen klappten 72, 20 wurden verpasst (gelb), 8 scheiterten an einem Zugausfall (blau).'])}</p>` : p.id === 'treffly' ? `<p class="key">${t(['On the map: three people meet at Münchner Freiheit, leaving at 08:00.', 'Auf der Karte: Drei Personen treffen sich an der Münchner Freiheit, Abfahrt 8:00 Uhr.'])}</p>` : ''}
  </div></section>`).join('')}
  <section class="stage last" id="about" data-scene="about"><div class="panel"><h2>${t(['About this page', 'Über diese Seite'])}</h2>
    <p>${t(['The map runs a real route search in your browser. It uses 55,000 departures between 07:30 and 09:00 on a Wednesday, walking and changing trains included, and follows the method of my U5 study. In a test of 2.2 million travel times, 99.99% were within 20 seconds of the study. The clock runs 40 times faster than real time.', 'Die Karte rechnet echte Routen im Browser. Sie nutzt 55.000 Abfahrten zwischen 7:30 und 9:00 Uhr an einem Mittwoch, mit Fußwegen und Umstiegen, und folgt der Methode meiner U5-Studie. In einem Test mit 2,2 Millionen Fahrzeiten lagen 99,99 % höchstens 20 Sekunden neben der Studie. Die Uhr läuft 40-mal schneller als in Wirklichkeit.'])}</p>
    <p>${t(['All projects use open data and free services, and each one names its sources and limits. Automatic tests run before an update goes online. The code was developed with AI assistance (Claude Code).', 'Alle Projekte nutzen offene Daten und kostenlose Dienste und nennen ihre Quellen und Grenzen. Automatische Tests laufen, bevor eine Änderung online geht. Der Code entstand mit KI-Unterstützung (Claude Code).'])}</p>
    <p class="links"><a class="main" href="https://github.com/Saheelism">github.com/Saheelism</a></p>
    <p class="key">${t(['Independent student projects, not connected with the City of Munich, MVV, MVG or Deutsche Bahn. No cookies, no tracking. Data: timetable MVV, CC BY 4.0; residents from Zensus 2022, © Statistisches Bundesamt (Destatis), own processing; train data Deutsche Bahn, CC BY 4.0; map in the Treffly picture © OpenStreetMap contributors, OpenMapTiles and OpenFreeMap.', 'Unabhängige Studienprojekte ohne Verbindung zur Landeshauptstadt München, zu MVV, MVG oder Deutscher Bahn. Keine Cookies, kein Tracking. Daten: Fahrplan MVV, CC BY 4.0; Bevölkerung aus dem Zensus 2022, © Statistisches Bundesamt (Destatis), eigene Berechnung; Zugdaten Deutsche Bahn, CC BY 4.0; Karte im Treffly-Bild © OpenStreetMap-Mitwirkende, OpenMapTiles und OpenFreeMap.'])}</p>
  </div></section>`;
  $('#rail').setAttribute('aria-label', t(['Parts of this page', 'Abschnitte dieser Seite']));
  $('#rail').innerHTML = [['start', t(['Map', 'Karte'])], ['studies', t(['Background', 'Werdegang'])], ...list.map((p) => [p.id, t(p.short)]), ['about', t(['About this page', 'Über diese Seite'])]].map(([id, n]) => `<a href="#${id}"><span>${n}</span></a>`).join('');
  board(); watch();
}
function board() {
  if (!info || !$('#board')) return; const p = PROJECTS.find((x) => x.id === info.goal), hh = String(Math.floor(info.clock / 60)).padStart(2, '0') + ':' + String(info.clock % 60).padStart(2, '0');
  $('#board').innerHTML = `<p><time>${hh}</time><span>${info.name || t(['Out of town', 'Außerhalb'])}</span></p><p><b>${num(Math.round(info.people / 1000) * 1000)}</b> ${t(['people within 30 minutes', 'Menschen in 30 Minuten'])}</p>${p ? `<p class="go"><b>${info.minutes ? `${info.minutes} min` : t(['over 60 min', 'über 60 min'])}</b> ${t(['to', 'bis'])} ${t(p.short)}${info.rides.length && info.minutes ? ` <span class="rides">${info.rides.map((r) => `<i>${r}</i>`).join('')}</span>` : info.minutes ? ` ${t(['on foot', 'zu Fuß'])}` : ''}</p>` : ''}`;
}
function pauseLabel() { const p = LiveMap.paused; $('#pause').textContent = p ? t(['Start map', 'Karte starten']) : t(['Pause map', 'Karte anhalten']); $('#pause').setAttribute('aria-pressed', p); }
let seen; function watch() { // the part of the page in the middle of the screen sets the camera
  seen?.disconnect(); seen = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { LiveMap.scene(e.target.dataset.scene); document.body.classList.toggle('reading', e.target.id !== 'start'); document.querySelectorAll('#rail a').forEach((a) => (a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); } }, { rootMargin: '-45% 0px -54% 0px' });
  document.querySelectorAll('[data-scene]').forEach((s) => seen.observe(s));
}
const address = () => { const u = new URL(location.href); role ? u.searchParams.set('for', role) : u.searchParams.delete('for'); if (u.searchParams.has('lang')) u.searchParams.set('lang', lang); history.replaceState(null, '', u); };
LiveMap.info((i) => { info = i; board(); });
LiveMap.moved = (X, Y) => { for (const a of document.querySelectorAll('[data-pin]')) { const p = PROJECTS.find((x) => x.id === a.dataset.pin); a.style.transform = `translate(${X(p.at[0]).toFixed(1)}px, ${Y(p.at[1]).toFixed(1)}px)`; a.classList.toggle('goal', info?.goal === p.id);
  const b = a.firstChild, l = X(p.at[0]) + b.offsetLeft, over = l < 14 ? 14 - l : Math.min(0, innerWidth - 14 - l - b.offsetWidth); if (Math.abs(over) < 60 && over) b.style.transform = `translateX(${over}px)`; else b.style.transform = ''; } };
$('#lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; keep.set(lang); address(); draw(); };
$('#pause').onclick = () => { LiveMap.pause(!LiveMap.paused); pauseLabel(); };
$('#main').addEventListener('click', (e) => { const b = e.target.closest('[data-role]'); if (!b) return; const r = b.dataset.role; role = role === r ? '' : r; address(); draw(); $(`[data-role="${r}"]`).focus({ preventScroll: true }); });
for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) { $('#pins').addEventListener(on, (e) => LiveMap.point(e.target.closest('[data-pin]')?.dataset.pin || null)); $('#pins').addEventListener(off, () => LiveMap.point(null)); }
draw();
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
LiveMap.load('city.bin').then(() => document.body.classList.add('live')).catch(() => document.body.classList.add('nomap'));
