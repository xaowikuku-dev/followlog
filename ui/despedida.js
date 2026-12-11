/* ================= Borrar datos y desinstalar =================
   - Pantalla de confirmacion con casillas (que se borra) y cuenta atras de 10 s en el boton final.
   - Desinstalar: despedida dramatica con boton "¡Espera, me quedo!"; al terminar, la app se cierra,
     borra lo marcado y lanza el desinstalador (lo hace app.py al cerrar la ventana). */
(() => {
  'use strict';
  const THINK_SECONDS = 10;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const fmtSize = b => b >= 1e6 ? (b / 1e6).toFixed(1).replace('.', window.LANG === 'en' ? '.' : ',') + ' MB' : b >= 1e3 ? Math.round(b / 1e3) + ' KB' : b ? b + ' B' : '—';

  async function openWipe(uninstall){
    let sum;
    try { sum = await pywebview.api.data_summary(); } catch(e){ toast('No se pudo leer qué datos hay.', true); return; }
    const avail = sum.items.filter(i => i.exists);
    const sel = new Set();
    const d = showDialog(`<div class="wico">${uninstall ? '💔' : '🗑'}</div>
      <h3>${uninstall ? 'Desinstalar FollowLog' : 'Borrar datos'}</h3>
      <p>${tr(uninstall ? 'Marca también los datos que quieras borrar. Lo que no marques se queda en tu PC por si vuelves.'
                     : 'Marca lo que quieres borrar. <b style="color:var(--bad)">No se puede deshacer.</b>')}</p>
      <div class="wlist">
        <div class="witem all" data-k="__all"><i class="cbx"></i><span>Todo</span><small>${fmtSize(avail.reduce((a, i) => a + i.size, 0))}</small></div>
        ${sum.items.map(i => `<div class="witem${i.exists ? '' : ' off'}" data-k="${i.key}"><i class="cbx"></i><span>${esc(i.label)}</span><small>${i.exists ? fmtSize(i.size) : 'vacío'}</small></div>`).join('')}
      </div>
      <p class="wnote">${uninstall
        ? tr(sum.canUninstall ? 'Se cerrará la app y se quitará de Windows.' : '<b>Esta copia es la de desarrollo:</b> verás la despedida, pero no se desinstalará nada.') + ' '
        : ''}${tr('Tus datos están en <b>{d}</b>.', {d: esc(sum.dataDir)})}${!uninstall ? ' ' + tr('La sesión de Instagram, si la marcas, se borra al cerrar la app.') : ''}</p>
      <div class="acts"><button class="btn ghost" data-a="no">Cancelar</button>
        <button class="btn danger" data-a="yes" disabled>${uninstall ? 'Desinstalar' : 'Borrar'}<span class="ring2"></span><span class="cd"> ${THINK_SECONDS}</span></button></div>`,
      {Escape: closeDialog});
    d.classList.add('wipe');
    const yes = d.querySelector('[data-a=yes]');
    let ready = false;
    const paint = () => {
      d.querySelectorAll('.witem:not(.all)').forEach(el => el.classList.toggle('on', sel.has(el.dataset.k)));
      const n = avail.filter(i => sel.has(i.key)).length, all = d.querySelector('.witem.all');
      all.classList.toggle('on', n > 0 && n === avail.length); all.classList.toggle('part', n > 0 && n < avail.length);
      yes.disabled = !ready || (!uninstall && !sel.size);
    };
    d.querySelector('.wlist').onclick = e => {
      const it = e.target.closest('.witem'); if(!it || it.classList.contains('off')) return;
      if(it.dataset.k === '__all'){ const full = avail.every(i => sel.has(i.key)); avail.forEach(i => full ? sel.delete(i.key) : sel.add(i.key)); }
      else sel.has(it.dataset.k) ? sel.delete(it.dataset.k) : sel.add(it.dataset.k);
      paint();
    };
    // cuenta atras: 10 s para pensarlo antes de poder confirmar
    const t0 = Date.now(), total = THINK_SECONDS * 1000;
    const tick = setInterval(() => {
      if(!document.body.contains(yes)) return clearInterval(tick);
      const left = Math.max(0, total - (Date.now() - t0));
      yes.style.setProperty('--p', (100 - left / total * 100).toFixed(1) + '%');
      const cd = yes.querySelector('.cd'); if(cd) cd.textContent = ' ' + Math.ceil(left / 1000);
      if(left <= 0){ clearInterval(tick); ready = true; yes.innerHTML = uninstall ? 'Desinstalar' : 'Borrar'; paint(); }
    }, 100);
    d.querySelector('[data-a=no]').onclick = () => { clearInterval(tick); closeDialog(); };
    yes.onclick = async () => {
      if(yes.disabled) return;
      clearInterval(tick); closeDialog();
      const items = [...sel];
      if(uninstall){ await wait(250); farewell(items, sum); return; }
      const r = await pywebview.api.delete_data(items, false);
      if(!r.ok){ toast(r.error, true); return; }
      applyState(r.state);
      toast(items.includes('session') ? 'Datos borrados. La sesión de Instagram se borrará al cerrar la app.' : 'Datos borrados.');
    };
    paint();
  }

  /* ---------------- despedida dramatica ---------------- */
  async function farewell(items, sum){
    const n = sum.followers || 0;
    const fw = document.createElement('div'); fw.id = 'farewell';
    fw.innerHTML = `<div class="rain">${Array.from({length: 46}, () =>
        `<i style="left:${Math.random() * 100}%;height:${40 + Math.random() * 90}px;animation-duration:${.9 + Math.random() * 1.4}s;animation-delay:${-Math.random() * 2}s"></i>`).join('')}</div>
      <div class="stage"><div class="logo beat"><div class="half l"></div><div class="half r"></div></div>
        <div class="line"></div><div class="stars"></div><div class="end">FollowLog</div></div>
      <button class="stay">¡Espera, me quedo!<small>todavía estás a tiempo</small></button>`;
    document.body.appendChild(fw);
    requestAnimationFrame(() => requestAnimationFrame(() => fw.classList.add('show')));
    const line = fw.querySelector('.line'), stars = fw.querySelector('.stars'), stay = fw.querySelector('.stay');
    let cancelled = false;
    stay.onclick = async () => {
      cancelled = true;
      fw.style.transition = 'opacity .6s'; fw.classList.remove('show');
      await wait(650); fw.remove();
      toast('¡Sabía que no te irías! 💚');
    };
    const say = async (html, ms) => {
      if(cancelled) return;
      line.classList.remove('in', 'out'); line.innerHTML = html;
      await wait(60); line.classList.add('in'); await wait(ms);
      if(cancelled) return;
      line.classList.add('out'); await wait(900);
    };
    await wait(1300);
    await say('¿Así que… esto es un adiós?', 2600);
    await say(n ? tr('<b>{n}</b> seguidores que ya nadie vigilará.', {n: num(n)}) : tr('Tantos seguidores que ya nadie vigilará.'), 2700);
    await say('Los que te dejen de seguir… se irán sin que lo sepas.', 2900);
    if(!cancelled){
      stars.innerHTML = '★★★★★'.split('').map(s => `<span>${s}</span>`).join('');
      say('Las estrellas de tus fijados se apagarán, una a una.', 3600);
      for(const s of stars.querySelectorAll('span')){ await wait(600); s.classList.add('off'); }
      await wait(1100); stars.innerHTML = '';
    }
    if(cancelled) return;
    stay.classList.add('gone');                                  // desde aqui ya no hay vuelta atras
    await say('Fue bonito mientras duró.', 2400);
    if(cancelled) return;
    fw.querySelector('.logo').classList.remove('beat');
    fw.classList.add('broken');
    await say('Adiós. 💔', 2200);
    fw.querySelector('.end').classList.add('in');
    await wait(2200);

    const r = await pywebview.api.delete_data(items, true);
    if(r.ok){ pywebview.api.close_app(); return; }
    // version de desarrollo: no hay desinstalador; se vuelve a la app
    fw.style.transition = 'opacity 1s'; fw.classList.remove('show'); await wait(1000); fw.remove();
    toast(r.error, true);
  }

  window.openWipe = openWipe;
  window.IGFarewell = farewell;
})();
