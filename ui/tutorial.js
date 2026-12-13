/* ================= Tutorial de bienvenida de FollowLog =================
   - Se muestra la primera vez que se abre la app (y cuando se pulsa "?").
   - Mientras dura, la app usa DATOS DE SIMULACION y una API falsa:
     nada de lo que se haga en el tutorial (fijar, etiquetar, track...) toca los datos reales.
   - Pantalla oscura con un foco que se mueve y cambia de tamaño, texto animado y una flecha.
   - 7 pasos; cada uno puede tener varias fases interactivas (espera a que el usuario pulse).
   - "Siguiente" tiene una cuenta atras para que de tiempo a leer. */
(() => {
  'use strict';

  const READ_SECONDS = 8;   // segundos minimos antes de poder pulsar "Siguiente"

  /* ---------------------------------------------------------------- datos de simulacion */
  const NAMES = ['Luna','Mateo','Sofía','Diego','Valentina','Bruno','Camila','Thiago','Martina','Lucas','Renata','Gael',
    'Isabella','Joaquín','Abril','Emilio','Julieta','Santi','Daniela','Leo','Ariana','Tomás','Mía','Nico','Paula','Iker',
    'Zoe','Adrián','Elena','Hugo','Alma','Dante','Olivia','Ian','Regina','Álex','Noa','Ciro','Frida','Lía'];
  const LAST = ['R.','M.','G.','P.','S.','V.','L.','C.','T.','F.','B.','N.'];
  const TAIL = ['.fotos','.mx','_art','.run','.dev','_music','.viajes','.cocina','_gamer','.libros','.films','_daily','.plantas','.skate','.studio','_25'];
  const DAY = 86400;

  function rng(seed){ return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function makePool(){
    const r = rng(1234), now = Math.floor(Date.now() / 1000), pool = [];
    for (let i = 0; i < 230; i++){
      const first = NAMES[Math.floor(r() * NAMES.length)], last = LAST[Math.floor(r() * LAST.length)];
      const u = plain(first) + TAIL[Math.floor(r() * TAIL.length)] + (r() < .45 ? Math.floor(r() * 90 + 10) : '');
      pool.push({id: 'sim' + i, u, name: `${first} ${last}`, t: now - Math.floor(r() * 700 + 5) * DAY,
                 href: 'https://www.instagram.com/' + u, v: i % 19 === 7, sim: true});
    }
    return pool;
  }

  function fecha(daysAgo, hh = '20:30'){
    const d = new Date(Date.now() - daysAgo * DAY * 1000), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${hh}:00`;
  }

  function relationsOf(current, following, followersDate, followingDate){
    const f = new Set(current.map(p => p.id)), g = new Set(following.map(p => p.id));
    return {mutual: following.filter(p => f.has(p.id)), notBack: following.filter(p => !f.has(p.id)),
            fans: current.filter(p => !g.has(p.id)), followersDate, followingDate, following: following.length};
  }

  /* estado de simulacion. stage 0 = antes del track del tutorial, 1 = despues */
  function makeState(stage, labels){
    const pool = makePool();
    const totals = [109, 114, 112, 121, 127, 137];
    const history = [], diffs = [], fdiffs = [];
    let prev = null;
    totals.forEach((tot, i) => {
      const daysAgo = (totals.length - i) * 7, f = fecha(daysAgo), ts = f.replace(' ', '_').replace(/:/g, '-');
      let delta = null;
      if (prev !== null){
        const added = Math.max(tot - prev, 0) + (i % 2 ? 2 : 1), removed = added - (tot - prev);
        delta = {added, removed, renamed: i === 3 ? 1 : 0};
        diffs.push({added: pool.slice(140 + i * 8, 140 + i * 8 + added), removed: pool.slice(200 + i * 4, 200 + i * 4 + removed),
                    renamed: i === 3 ? [{...pool[30], old: 'antes_' + pool[30].u, new: pool[30].u}] : [],
                    from: history[history.length - 1].fecha, to: f, file: 'sim_' + ts, ts});
      }
      history.push({file: 'sim_' + ts, ts, fecha: f, origen: 'Simulación', total: tot, delta, following: 79, fdelta: null});
      prev = tot;
    });

    let current = pool.slice(0, 137);
    let following = current.filter((_, i) => i % 3 === 0).slice(0, 48).concat(pool.slice(170, 201));
    if (stage === 1){
      const nuevos = pool.slice(150, 156), fueron = [current[10], current[40]];
      const renombrado = {...current[5], u: current[5].u + '.new'};
      current = nuevos.concat(current.filter(p => !fueron.includes(p))).map(p => p.id === renombrado.id ? renombrado : p);
      const seguiste = [pool[221]], dejaste = [following[50], following[60]];
      following = seguiste.concat(following.filter(p => !dejaste.includes(p)));
      const f = fecha(0, new Date().toTimeString().slice(0, 5)), ts = f.replace(' ', '_').replace(/:/g, '-');
      const d = {added: nuevos, removed: fueron, renamed: [{...renombrado, old: pool[5].u, new: renombrado.u}],
                 from: history[history.length - 1].fecha, to: f, file: 'sim_' + ts, ts};
      const fd = {added: seguiste, removed: dejaste, renamed: [], from: history[history.length - 1].fecha, to: f, file: 'simg_' + ts, ts};
      diffs.push(d); fdiffs.push(fd);
      history.push({file: 'sim_' + ts, ts, fecha: f, origen: 'Simulación', total: current.length,
                    delta: {added: 6, removed: 2, renamed: 1}, following: following.length, fdelta: {added: 1, removed: 2, renamed: 0}});
    }
    const last = history[history.length - 1];
    return {history: history.slice().reverse(), diffs: diffs.slice().reverse(), followingDiffs: fdiffs, current,
            relations: relationsOf(current, following, last.fecha, last.fecha), canReadFollowing: false,
            photos: {}, nextAuto: null, cooldownDays: 3, account: null, logged: true, labels,
            version: realState?.version || '1.0.0', updatesConfigured: false, tutorialDone: false, dataDir: ''};
  }

  /* ---------------------------------------------------------------- API falsa */
  let realApi = null, realState = null, demoLabels = null, demoStage = 0, active = false;
  const hooks = {};
  const signal = name => { (hooks[name] || []).splice(0).forEach(fn => fn()); };
  const waitSignal = name => new Promise(res => (hooks[name] = hooks[name] || []).push(res));
  const copy = o => JSON.parse(JSON.stringify(o));

  function demoApi(){
    const ok = () => copy(demoLabels);
    return {
      get_state: async () => makeState(demoStage, ok()),
      set_pin: async (k, on) => { demoLabels.pins = demoLabels.pins.filter(x => x !== k); if (on) demoLabels.pins.push(k); setTimeout(() => signal('labeled'), 450); return ok(); },
      set_tag: async (k, c) => { if (c) demoLabels.tags[k] = c; else delete demoLabels.tags[k]; setTimeout(() => signal('labeled'), 450); return ok(); },
      add_category: async (name, color) => {
        name = String(name || '').trim().slice(0, 24);
        if (!name) return {ok: false, error: 'Escribe un nombre para la categoría.', labels: ok()};
        if (demoLabels.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) return {ok: false, error: `Ya existe la categoría "${name}".`, labels: ok()};
        const id = 'csim' + Date.now().toString(36);
        demoLabels.categories.push({id, name, color: color || '#8c8c95'});
        return {ok: true, id, labels: ok()};
      },
      delete_category: async id => { demoLabels.categories = demoLabels.categories.filter(c => c.id !== id || c.builtin); return ok(); },
      track_auto: async () => { simulateTrack(); return {ok: true}; },
      track_following: async () => ({ok: false, error: 'No disponible en el tutorial.'}),
      logout: async () => ({ok: false, error: 'No disponible en el tutorial.'}),
      delete_snapshot: async () => makeState(demoStage, ok()),
      open_url: () => toast('En el tutorial no se abren perfiles: son de simulación.'),
      open_data_folder: () => toast('En el tutorial no se abre la carpeta de datos.'),
      pick_file: async () => null,
      check_update: async () => ({ok: true, latest: null}),
      get_live_count: async () => realApi.get_live_count(),
      set_tutorial_done: async () => true,
    };
  }

  async function simulateTrack(){
    const ev = (k, p) => window.onTrackEvent(k, p), wait = ms => new Promise(r => setTimeout(r, ms));
    ev('status', {text: 'Abriendo Instagram…'}); await wait(700);
    ev('status', {text: 'Leyendo seguidores…'});
    for (let n = 17; n <= 141; n += 31){ ev('progress', {kind: 'followers', done: Math.min(n, 141), more: n < 141}); await wait(330); }
    ev('progress', {kind: 'followers', done: 141, more: false}); await wait(300);
    ev('pause', {text: 'Pausa breve para no ir rápido…'}); await wait(700);
    ev('status', {text: 'Leyendo a quién sigues…'});
    for (let n = 20; n <= 78; n += 29){ ev('progress', {kind: 'following', done: Math.min(n, 78), more: n < 78}); await wait(330); }
    ev('photos', {done: 141, total: 141}); await wait(500);
    demoStage = 1;
    const s = makeState(1, copy(demoLabels));
    ev('done', {ok: true, state: s, diff: s.diffs[0], fdiff: s.followingDiffs[0], first: false});
    setTimeout(() => signal('trackDone'), 900);
  }

  /* ---------------------------------------------------------------- foco, texto y flecha */
  let root, spot, catcher, svg, text, card, skipBtn;
  const PAD = 10;

  function build(){
    root = document.createElement('div'); root.id = 'tut';
    root.innerHTML = `<div class="tut-spot"></div><div class="tut-catch"></div>
      <svg class="tut-arrow"><g><path class="line"/><path class="head"/></g></svg>
      <div class="tut-text out"></div>
      <div class="tut-banner">Tutorial · los datos son de simulación</div>
      <button class="tut-btn tut-skip">Saltar tutorial</button>`;
    document.body.appendChild(root);
    spot = root.querySelector('.tut-spot'); catcher = root.querySelector('.tut-catch');
    svg = root.querySelector('.tut-arrow'); text = root.querySelector('.tut-text');
    skipBtn = root.querySelector('.tut-skip');
    skipBtn.onclick = () => finish(true);
    catcher.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); }, true);
    catcher.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, true);
  }

  let hole = null;   // {x,y,w,h} del foco actual
  function setHole(r, round){
    hole = r;
    if (!r){
      Object.assign(spot.style, {left: '50%', top: '50%', width: '0px', height: '0px', borderRadius: '50%'});
      catcher.style.clipPath = 'none';
      return;
    }
    Object.assign(spot.style, {left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px',
                               borderRadius: round ? '50%' : Math.min(26, r.h / 2) + 'px'});
    const W = innerWidth, H = innerHeight;
    catcher.style.clipPath = `path(evenodd, "M0 0 H${W} V${H} H0 Z M${r.x} ${r.y} H${r.x + r.w} V${r.y + r.h} H${r.x} Z")`;
  }

  /* elementos de un objetivo: un selector, o una lista de selectores (el foco los abarca a todos) */
  const $q = s => document.querySelector(s);
  function elementsOf(target){
    const list = (Array.isArray(target) ? target : [target]).map(s => $q(s))
      .filter(e => e && e.getBoundingClientRect().width > 0);
    return list;
  }

  /* hueco: circulo si es un solo elemento pequeño y casi cuadrado; si no, rectangulo redondeado */
  function holeFor(els, pad = PAD){
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    els.forEach(e => { const b = e.getBoundingClientRect(); x1 = Math.min(x1, b.left); y1 = Math.min(y1, b.top); x2 = Math.max(x2, b.right); y2 = Math.max(y2, b.bottom); });
    const w = x2 - x1, h = y2 - y1;
    if (els.length === 1 && w < 140 && w / Math.max(1, h) < 2.6){
      const d = Math.max(w, h) + pad * 2.4;
      return {r: {x: x1 + w / 2 - d / 2, y: y1 + h / 2 - d / 2, w: d, h: d}, round: true};
    }
    return {r: {x: x1 - pad, y: y1 - pad, w: w + pad * 2, h: h + pad * 2}, round: false};
  }

  /* escribe el texto letra a letra; cada palabra va entera para que no se corte al cambiar de linea */
  function typeInto(el, str, delay0 = 0, speed = 14){
    if (window.tr) str = tr(str);   // en el idioma de la app
    el.innerHTML = '';
    let i = 0;
    str.split(' ').forEach((word, wi, all) => {
      const w = document.createElement('span'); w.className = 'w';
      [...word].forEach(c => {
        const s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
        s.style.animationDelay = (delay0 + i++ * speed) + 'ms'; w.appendChild(s);
      });
      el.appendChild(w);
      if (wi < all.length - 1){ el.appendChild(document.createTextNode(' ')); i++; }
    });
    return delay0 + i * speed;
  }

  /* coloca el texto (debajo, encima o al lado del foco) y dibuja la flecha */
  function placeText(animateArrow){
    if (!hole){ svg.style.display = 'none'; return; }
    const W = innerWidth, H = innerHeight, tw = text.offsetWidth, th = text.offsetHeight, gap = 70, margin = 24;
    const cx = hole.x + hole.w / 2, cy = hole.y + hole.h / 2;
    const spaceBelow = H - (hole.y + hole.h), spaceAbove = hole.y;
    const spaceRight = W - (hole.x + hole.w), spaceLeft = hole.x;
    let left, top, side;
    if (spaceBelow >= th + gap + margin){ side = 'below'; top = hole.y + hole.h + gap; }
    else if (spaceAbove >= th + gap + 60){ side = 'above'; top = hole.y - gap - th; }
    else if (Math.max(spaceRight, spaceLeft) >= tw + gap + margin){ side = spaceRight >= spaceLeft ? 'right' : 'left'; }
    else { side = 'over'; }                                     // no cabe fuera: va encima del foco, con fondo
    if (side === 'below' || side === 'above'){
      left = cx - tw / 2 + (cx < W / 2 ? 40 : -40);
    } else if (side === 'right' || side === 'left'){
      left = side === 'right' ? hole.x + hole.w + gap : hole.x - gap - tw;
      top = cy - th / 2;
    } else {
      left = cx - tw / 2; top = Math.min(hole.y + hole.h - th - 30, H - th - 70);
    }
    left = Math.max(20, Math.min(left, W - tw - 20));
    top = Math.max(56, Math.min(top, H - th - 64));
    text.style.left = left + 'px'; text.style.top = top + 'px';
    text.classList.toggle('boxed', side === 'over');

    if (side === 'over'){ svg.style.display = 'none'; return; }
    // flecha: desde el texto hasta el borde del foco, con una curva suave
    let sx, sy, ex, ey;
    if (side === 'below' || side === 'above'){
      sx = Math.max(left + 30, Math.min(cx, left + tw - 30)); sy = side === 'below' ? top - 12 : top + th + 12;
      ex = cx + (sx > cx ? 18 : -18) * (hole.w > 160 ? 0 : 1); ey = side === 'below' ? hole.y + hole.h + 12 : hole.y - 12;
    } else {
      sx = side === 'right' ? left - 12 : left + tw + 12; sy = top + 26;
      ex = side === 'right' ? hole.x + hole.w + 12 : hole.x - 12; ey = Math.max(hole.y + 20, Math.min(cy, hole.y + hole.h - 20));
    }
    const dist = Math.hypot(ex - sx, ey - sy);
    if (dist < 26){ svg.style.display = 'none'; return; }
    svg.style.display = '';
    const mx = (sx + ex) / 2 + (sx < ex ? -1 : 1) * Math.min(60, dist * .35), my = (sy + ey) / 2 + (side === 'right' || side === 'left' ? -30 : 0);
    const line = svg.querySelector('.line'), head = svg.querySelector('.head');
    line.setAttribute('d', `M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}`);
    const ang = Math.atan2(ey - my, ex - mx), L = 14, a1 = ang + 2.6, a2 = ang - 2.6;
    head.setAttribute('d', `M${ex + Math.cos(a1) * L} ${ey + Math.sin(a1) * L} L${ex} ${ey} L${ex + Math.cos(a2) * L} ${ey + Math.sin(a2) * L}`);
    svg.style.setProperty('--nx', (Math.cos(ang) * 5).toFixed(1) + 'px');
    svg.style.setProperty('--ny', (Math.sin(ang) * 5).toFixed(1) + 'px');
    if (animateArrow){
      const len = line.getTotalLength();
      svg.classList.remove('drawn');
      line.style.transition = 'none'; line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
      line.getBoundingClientRect();
      line.style.transition = 'stroke-dashoffset .55s ease-out .35s'; line.style.strokeDashoffset = 0;
      setTimeout(() => svg.classList.add('drawn'), 900);
    }
  }

  /* ---------------------------------------------------------------- pasos */
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function waitFor(target, timeout = 4000){
    const t0 = Date.now();
    while (Date.now() - t0 < timeout){
      const els = elementsOf(target);
      if (els.length) return els;
      await sleep(80);
    }
    return null;
  }

  function scrollIntoViewIfNeeded(el){
    const b = el.getBoundingClientRect();
    if (b.top < 80 || b.bottom > innerHeight - 40){ el.scrollIntoView({block: 'start', behavior: 'smooth'}); return true; }
    return false;
  }

  /* 7 pasos. Cada fase: target (selector o lista), y "click" (espera a que pulse el objetivo),
     "signal" (espera un evento de la app) o "next" (boton Siguiente con cuenta atras) */
  const STEPS = [
    {title: 'Haz un Track', phases: [
      {before: () => go('track'), target: '#trackBtn', click: true,
       text: 'El botón Track lee quién te sigue y a quién sigues, y lo compara con la vez anterior. Púlsalo para probarlo.'},
      {target: '#hero', signal: 'trackDone', pad: 8, title: 'Leyendo tus listas…',
       text: 'En la app real va despacio a propósito para cuidar tu cuenta: tarda más o menos según tus seguidores y seguidos. Esto es una simulación rápida.'},
    ]},
    {title: 'Tus resultados', phases: [
      {target: ['#result', '#track .stats'], next: true, pad: 8,
       text: 'Aquí ves quién te siguió y quién se fue desde el último track, y tus números de un vistazo.'},
      {target: '#track .chart', next: true, pad: 8, title: 'Sube o baja',
       text: 'Cada punto del gráfico es un track: verás si ganas o pierdes seguidores. Pasa el ratón por un punto para ver el detalle.'},
    ]},
    {title: 'Fija y etiqueta', phases: [
      {target: 'nav [data-tab="followers"]', click: true,
       text: 'Pulsa Seguidores para ver tu lista completa.'},
      {before: () => sleep(400), target: '#fGrid .user:nth-child(1) .more', click: true,
       text: 'Cada persona tiene un menú. Pulsa ⋯ en esta.'},
      {target: '.menu', signal: 'labeled', pad: 8, title: 'Elige una opción',
       text: 'Fíjala (★ siempre arriba) o ponle una etiqueta como «Familia». «Círculo íntimo» se rellena sola con tus Amigos cercanos al importar el zip de Instagram.'},
      {before: () => sleep(350), target: ['#fChips', '#fGrid .user:nth-child(1)'], next: true, pad: 8, title: '¡Así se ve!',
       text: 'La estrella marca a los fijados y el color, su etiqueta. Arriba puedes filtrar por fijados o por etiqueta. Si alguno te deja de seguir, la app te avisará.'},
    ]},
    {title: 'Relaciones', phases: [
      {target: 'nav [data-tab="relations"]', click: true,
       text: 'Pulsa Relaciones para cruzar quién te sigue con a quién sigues.'},
      {before: () => sleep(400), target: ['#relations .rstats', '#seg'], next: true, pad: 8, title: 'Quién te sigue de vuelta',
       text: 'Mutuos, quién no te sigue de vuelta y a quién no sigues tú. Con el selector cambias de lista.'},
    ]},
    {title: 'Cambios', phases: [
      {target: 'nav [data-tab="changes"]', click: true,
       text: 'Pulsa Cambios para ver el detalle de cada track.'},
      {before: () => sleep(400), target: '#chBody', next: true, pad: 8, title: 'Quién llegó y quién se fue',
       text: 'Te siguieron, dejaron de seguirte y cambiaron de @. Más abajo: a quién empezaste o dejaste de seguir, y el historial.'},
    ]},
    {title: 'Siempre a mano', phases: [
      {target: ['#ver', '#helpBtn'], next: true, pad: 8,
       text: 'Abajo ves la versión (un punto naranja avisa de actualizaciones) y el botón «?» para repetir este tutorial cuando quieras.'},
    ]},
    {title: 'Seguimiento', phases: [
      {target: 'nav [data-tab="target"]', click: true,
       text: 'Pulsa Seguimiento para trackear a una persona con su @.'},
      {before: () => sleep(400), target: ['#target .ttip', '#target .tsetup'], next: true, pad: 8, title: 'Una persona a la vez',
       text: 'Escribe su @ y, al pulsar Track, elige qué leer. Si su perfil es público o la sigues, verás sus seguidores, a quién sigue y sus cambios de foto. Necesita tu sesión de Instagram: para tus propios datos es mejor el .zip.'},
    ]},
  ];

  let stepIdx = 0, phaseIdx = 0, token = 0, follow = null, countdown = null;

  // la etiqueta de simulacion baja si tapa la zona iluminada, y vuelve arriba en las demas fases
  function placeBanner(r){
    const b = document.querySelector('.tut-banner'); if (!b) return;
    const w = b.offsetWidth, h = b.offsetHeight, x = (innerWidth - w) / 2, y = 18, m = 6;
    const hit = r && r.x < x + w + m && r.x + r.w > x - m && r.y < y + h + m && r.y + r.h > y - m;
    b.classList.toggle('low', !!hit);
  }

  async function showPhase(si, pi){
    const my = ++token, step = STEPS[si], ph = step.phases[pi];
    stepIdx = si; phaseIdx = pi;
    clearInterval(follow); clearInterval(countdown);
    text.classList.add('out'); svg.classList.remove('drawn'); svg.style.display = 'none';
    if (ph.before) await ph.before();
    const els = await waitFor(ph.target);
    if (my !== token) return;
    if (!els){ advance(); return; }                     // si algo no esta, se salta la fase en vez de bloquear
    if (scrollIntoViewIfNeeded(els[0])) await sleep(450);
    const {r, round} = holeFor(els, ph.pad ?? PAD);
    setHole(r, round); placeBanner(r);
    spot.classList.toggle('click', !!ph.click);
    await sleep(380);
    if (my !== token) return;

    // texto escrito letra a letra
    const title = ph.title || step.title;
    text.innerHTML = `<div class="step">Paso ${si + 1} de ${STEPS.length}</div><h2></h2><p></p>
      ${ph.click ? '<div class="hint"><i></i>Pulsa en la zona iluminada</div>'
        : ph.signal === 'labeled' ? '<div class="hint"><i></i>Elige una opción del menú</div>'
        : ph.next ? `<div class="tut-acts"><button class="tut-btn main" disabled>Siguiente<span class="ring"></span><span class="cd">${READ_SECONDS}</span></button></div>` : ''}`;
    const t1 = typeInto(text.querySelector('h2'), title, 0, 22);
    const t2 = typeInto(text.querySelector('p'), ph.text, t1 + 80, 11);
    const h = text.querySelector('.hint, .tut-acts'); if (h) h.style.animationDelay = (t2 + 100) + 'ms';
    text.classList.remove('out');
    placeText(true);

    // cuenta atras de "Siguiente": hay que esperar READ_SECONDS para poder pulsarlo
    const nb = text.querySelector('.tut-acts .tut-btn');
    if (nb){
      const t0 = Date.now(), total = READ_SECONDS * 1000;
      countdown = setInterval(() => {
        if (my !== token) return clearInterval(countdown);
        const left = Math.max(0, total - (Date.now() - t0));
        nb.style.setProperty('--p', (100 - left / total * 100).toFixed(1) + '%');
        const cd = nb.querySelector('.cd'); if (cd) cd.textContent = Math.ceil(left / 1000);
        if (left <= 0){ clearInterval(countdown); nb.disabled = false; nb.innerHTML = 'Siguiente →'; nb.onclick = advance; }
      }, 100);
    }

    // seguir al objetivo si se mueve (menus que se abren o crecen, listas que se repintan...)
    follow = setInterval(() => {
      if (my !== token) return;
      const cur = elementsOf(ph.target);
      if (!cur.length) return;
      const n = holeFor(cur, ph.pad ?? PAD);
      if (Math.abs(n.r.x - hole.x) + Math.abs(n.r.y - hole.y) + Math.abs(n.r.w - hole.w) + Math.abs(n.r.h - hole.h) > 3){
        setHole(n.r, n.round); placeText(false); placeBanner(n.r);
      }
    }, 250);

    if (ph.click){
      const sel = Array.isArray(ph.target) ? ph.target.join(',') : ph.target;
      const handler = e => {
        if (!active || my !== token) return document.removeEventListener('click', handler, true);
        if (e.target.closest(sel)){ document.removeEventListener('click', handler, true); setTimeout(() => my === token && advance(), 380); }
      };
      document.addEventListener('click', handler, true);
    }
    if (ph.signal){ await waitSignal(ph.signal); if (my === token) advance(); }
  }

  function advance(){
    const step = STEPS[stepIdx];
    if (phaseIdx + 1 < step.phases.length) showPhase(stepIdx, phaseIdx + 1);
    else if (stepIdx + 1 < STEPS.length) showPhase(stepIdx + 1, 0);
    else showFinal();
  }

  /* ---------------------------------------------------------------- bienvenida y final */
  function showCard(html){
    clearInterval(follow); clearInterval(countdown); token++;
    setHole(null); text.classList.add('out'); svg.style.display = 'none'; spot.classList.remove('click');
    if (card) card.remove();
    card = document.createElement('div'); card.className = 'tut-card'; card.innerHTML = html;
    root.appendChild(card); requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('show')));
    return card;
  }
  function hideCard(){ if (!card) return; const c = card; card = null; c.classList.remove('show'); setTimeout(() => c.remove(), 400); }

  function showWelcome(){
    const c = showCard(`<div class="logo2"></div><h2>Bienvenido a FollowLog</h2>
      <p>Te enseño lo importante en ${STEPS.length} pasos cortos. Es interactivo: te iré señalando qué pulsar.</p>
      <span class="sim">Durante el tutorial verás datos de simulación, no los tuyos</span>
      <div class="tut-acts"><button class="tut-btn" data-a="skip">Saltar</button><button class="tut-btn main" data-a="go">Empezar</button></div>`);
    c.querySelector('[data-a=skip]').onclick = () => finish(true);
    c.querySelector('[data-a=go]').onclick = () => { hideCard(); setTimeout(() => showPhase(0, 0), 350); };
  }

  function showFinal(){
    const c = showCard(`<div class="logo2"></div><h2>¡Todo listo!</h2>
      <p>Ya sabes usar FollowLog. Ahora verás tus datos reales; lo que hiciste en el tutorial no se guardó.</p>
      <div class="tut-acts"><button class="tut-btn main" data-a="end">Empezar a usar FollowLog</button></div>`);
    c.querySelector('[data-a=end]').onclick = () => finish(false);
  }

  /* ---------------------------------------------------------------- inicio y fin */
  async function start(){
    if (active || !window.pywebview) return;
    active = true;
    realApi = window.pywebview.api;
    realState = state;
    demoStage = 0;
    // mismas etiquetas predeterminadas que la app; un par de personas de simulacion ya vienen en "Circulo intimo"
    demoLabels = {pins: [], tags: {'id:sim3': 'close', 'id:sim9': 'close'}, categories: [
      {id: 'close', name: 'Círculo íntimo', color: '#2fb35e', builtin: true, sync: 'close_friends'},
      {id: 'family', name: 'Familia', color: '#4a9eff', builtin: true},
      {id: 'partner', name: 'Pareja', color: '#e0607e', builtin: true}]};
    window.pywebview.api = demoApi();
    try { closeMenu(); } catch (e) {}
    fFilter = 'all'; rFilter = 'all'; rKind = 'notBack';
    const q1 = $q('#q'), q2 = $q('#rq'); if (q1) q1.value = ''; if (q2) q2.value = '';
    $q('#result')?.classList.remove('show');
    applyState(makeState(0, copy(demoLabels)));
    go('track');
    document.body.classList.add('tut-on');
    if (!root) build();
    root.style.display = '';
    showWelcome();
  }

  async function finish(skipped){
    clearInterval(follow); clearInterval(countdown); token++;
    active = false;
    try { closeMenu(); } catch (e) {}
    hideCard();
    root.style.transition = 'opacity .4s'; root.style.opacity = '0';
    await sleep(400);
    root.style.display = 'none'; root.style.opacity = ''; setHole(null);
    document.body.classList.remove('tut-on');
    window.pywebview.api = realApi;
    try { await realApi.set_tutorial_done(true); } catch (e) {}
    fFilter = 'all'; rFilter = 'all'; rKind = 'notBack';
    $q('#result')?.classList.remove('show'); $q('#chBadge') && ($q('#chBadge').hidden = true);
    applyState(await realApi.get_state());
    go('track');
    toast(skipped ? 'Tutorial omitido. Puedes verlo cuando quieras con «?».' : 'Tutorial terminado. Puedes repetirlo con «?».');
  }

  window.addEventListener('resize', () => { if (active && hole) placeText(false); });
  document.getElementById('helpBtn').onclick = () => start();

  // primera vez: cuando la app ha cargado sus datos, si no se ha visto el tutorial, empieza
  window.addEventListener('pywebviewready', async () => {
    for (let i = 0; i < 100 && !(state && state.version); i++) await sleep(100);
    if (state && state.version && !state.tutorialDone) setTimeout(start, 600);
  });

  window.IGTutorial = {start, finish};
})();
