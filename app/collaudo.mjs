// Parla con la pagina dentro l'app, preme Avvia e legge cosa succede.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const note = (kind, title, v) => console.log(`::${kind} title=${title}::${JSON.stringify(v, null, 1).replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
try {
  const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const run = js => new Promise(ok => { const id = ++n; wait.set(id, d => ok(d.result?.result?.value ?? d));
    ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true, userGesture: true } })); });
  const state = `(() => { const g = i => document.getElementById(i); return {
    url: location.href, sicura: isSecureContext, stato: g('status').textContent, pulsante: g('start').textContent,
    pannello: g('f3').innerText, distanza: g('dist').textContent,
    mappa: !!document.querySelector('#map .maplibregl-canvas'), riserva: document.querySelectorAll('#map img.leaflet-tile').length,
    carattere: [...document.fonts].some(f => f.family.includes('VT323') && f.status === 'loaded'),
    margineAlto: getComputedStyle(document.querySelector('.app')).paddingTop,
    contatti: [...new Set(performance.getEntriesByType('resource').map(e => new URL(e.name).host))], browser: navigator.userAgent } })()`;
  const before = await run(state);
  note('notice', 'Apertura', before);
  // diagnosi della mappa principale, su una mappa separata
  note('notice', 'Diagnosi mappa', await run(`(async () => {
    const o = { online: navigator.onLine, finestra: [innerWidth, innerHeight, devicePixelRatio], schermo: [screen.width, screen.height], eventi: [] };
    for (const k of ['webgl', 'webgl2']) { const c = document.createElement('canvas').getContext(k); o[k] = c ? c.getParameter(c.VERSION) : null; }
    try { const r = await fetch('https://tiles.openfreemap.org/styles/liberty'); o.stile = r.status + ' ' + (await r.text()).length; } catch (e) { o.stile = String(e); }
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:9999'; document.body.append(d);
    try {
      const m = new maplibregl.Map({ container: d, style: 'https://tiles.openfreemap.org/styles/liberty', center: [12.5, 42.5], zoom: 4 });
      for (const k of ['styledata', 'load', 'idle', 'error', 'webglcontextlost']) m.on(k, e => { if (o.eventi.length < 15) o.eventi.push(Math.round(performance.now()) + ' ' + k + (e.error ? ': ' + e.error.message : '') + (e.sourceId ? ' [' + e.sourceId + ']' : '')); });
      await new Promise(r => setTimeout(r, 20000)); o.caricata = m.loaded(); m.remove();
    } catch (e) { o.errore = String(e.stack || e); }
    d.remove(); return o; })()`));
  // una destinazione di prova, scelta toccando la mappa
  await run(`(() => { const m = document.getElementById('map'), r = m.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width * .6, clientY: r.top + r.height * .4, view: window };
    for (const t of ['mousedown', 'mouseup', 'click']) m.dispatchEvent(new MouseEvent(t, o)); })()`);
  await run(`document.getElementById('start').click()`);
  await sleep(25000);
  const after = await run(state);
  note('notice', 'Dopo Avvia', after);
  const problems = [];
  if (!after.sicura) problems.push('pagina non sicura');
  if (!after.mappa) problems.push(after.riserva ? 'attiva solo la mappa di riserva' : 'nessuna mappa');
  if (!after.carattere) problems.push('carattere mancante');
  if (after.distanza === '—') problems.push('posizione o destinazione mancante');
  if (!/Guardi/.test(after.pannello)) problems.push('bussola senza segnale');
  if (problems.length) { note('error', 'Collaudo', problems); process.exit(1); }
  note('notice', 'Collaudo', 'superato');
  process.exit(0);
} catch (e) { note('error', 'Collaudo', String(e.stack || e)); process.exit(1); }
