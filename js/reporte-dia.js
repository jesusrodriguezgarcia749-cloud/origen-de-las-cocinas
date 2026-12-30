// reporte-dia.js — «Reporte del día» del panel docente: la evaluación formativa de una clase.
// Lee la bitácora del día de cada alumno (atlas/tarea-dia-AAAA-MM-DD) y su asistencia, y arma:
// qué preguntas fallaron más, qué actividad (objetivo) quedó floja y quiénes necesitan apoyo.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, getDocs, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const fechaLarga = f => { const [y, m, d] = f.split('-').map(Number); const dt = new Date(y, m - 1, d); return `${DIAS[dt.getDay()]} ${d} de ${MESES[m - 1]} de ${y}`; };
const hoyISO = () => new Date().toLocaleDateString('en-CA');
let CURSO = null;
const ESTADO = { presente: 'asistió', retardo: 'llegó tarde', justificado: 'falta justificada', falta: 'faltó' };

onAuthStateChanged(auth, u => { $('#rd-login').hidden = !!u; $('#rd-app').hidden = !u; if (u) iniciar(); });
$('#rd-form').addEventListener('submit', async e => {
  e.preventDefault(); const err = $('#rd-error'); err.hidden = true;
  try { await signInWithEmailAndPassword(auth, $('#rd-correo').value.trim(), $('#rd-clave').value); }
  catch { err.textContent = 'Correo o contraseña incorrectos.'; err.hidden = false; }
});
$('#rd-salir').addEventListener('click', () => signOut(auth));

async function iniciar() {
  try { CURSO = await fetch('data/curso.json').then(r => r.json()); } catch { CURSO = { sesiones: [] }; }
  const s = $('#rd-grupo');
  const snap = await getDocs(query(collection(db, 'grupos'), orderBy('nombre')));
  s.innerHTML = '<option value="">Elige un grupo</option>' + snap.docs.map(d => `<option value="${d.id}">${esc(d.data().nombre)}</option>`).join('');
  if (snap.docs.length === 1) s.value = snap.docs[0].id;
  const clases = (CURSO.sesiones || []).filter(x => x.fecha <= hoyISO());
  const fecha = $('#rd-fecha');
  fecha.value = clases.length ? clases[clases.length - 1].fecha : hoyISO();
  pintarDias();
  if (s.value) cargar();
}
function pintarDias() {
  const hoy = hoyISO(), sel = $('#rd-fecha').value;
  const ses = (CURSO.sesiones || []).filter(x => x.fecha <= hoy).slice(-12).reverse();
  $('#rd-dias').innerHTML = ses.length ? `<span class="rd-dias-t">Clases recientes:</span>` + ses.map(x => `<button type="button" class="rd-dia ${x.fecha === sel ? 'on' : ''}" data-f="${x.fecha}">${esc(x.fechaTexto || x.fecha)}</button>`).join('') : '<span class="rd-dias-t">Todavía no hay clases pasadas en el calendario. Elige cualquier fecha.</span>';
  document.querySelectorAll('.rd-dia').forEach(b => b.onclick = () => { $('#rd-fecha').value = b.dataset.f; pintarDias(); cargar(); });
}
$('#rd-grupo').addEventListener('change', cargar);
$('#rd-fecha').addEventListener('change', () => { pintarDias(); cargar(); });
$('#rd-ver').addEventListener('click', cargar);

async function cargar() {
  const g = $('#rd-grupo').value, f = $('#rd-fecha').value, cont = $('#rd-reporte');
  if (!g || !f) { cont.innerHTML = '<p>Elige un grupo y una fecha.</p>'; return; }
  cont.innerHTML = '<p>Armando el reporte…</p>';
  const alumnos = (await getDocs(collection(db, 'grupos', g, 'alumnos'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const filas = await Promise.all(alumnos.map(async a => {
    let B = null, asis = null;
    try { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', a.id, 'atlas', 'tarea-dia-' + f)); if (s.exists()) B = s.data().o || null; } catch { /* */ }
    try { const s = await getDocs(collection(db, 'grupos', g, 'alumnos', a.id, 'asistencias')); s.forEach(d => { const x = d.data(); if (x.fecha === f) asis = x.estado; }); } catch { /* */ }
    return { a, B, asis };
  }));
  cont.innerHTML = armar(f, filas);
  const btn = $('#rd-copiar');
  if (btn) btn.onclick = async () => { try { await navigator.clipboard.writeText(btn.dataset.txt); btn.textContent = '✓ Copiado'; } catch { btn.textContent = 'No se pudo copiar'; } };
}

function armar(f, filas) {
  const ses = (CURSO.sesiones || []).filter(x => x.fecha === f);
  const cab = `<div class="rd-cab"><p class="eyebrow">Reporte del día</p><h2>${esc(fechaLarga(f))}</h2>
    ${ses.length ? ses.map(x => `<p class="rd-ses"><strong>Sesión ${x.n}:</strong> ${esc(x.titulo || x.tema || '')}${x.objetivo ? `<br><span>Objetivo: ${esc(x.objetivo)}</span>` : ''}</p>`).join('') : '<p class="rd-ses">Ese día no hay clase en el calendario.</p>'}</div>`;
  const N = filas.length, conDatos = filas.filter(x => x.B && Object.keys(x.B).length);
  const presentes = filas.filter(x => x.asis === 'presente' || x.asis === 'retardo').length, faltaron = filas.filter(x => x.asis === 'falta');
  const listaTomada = filas.some(x => x.asis);
  if (!conDatos.length) return cab + `<div class="rd-vacio"><p><strong>No hay respuestas registradas ese día.</strong></p><p>El reporte se llena solo cuando los alumnos contestan actividades de aprendizaje, juegos de práctica o la Arena en vivo con su nombre y PIN.</p>${listaTomada ? `<p>Asistencia: ${presentes} de ${N} presentes${faltaron.length ? `; faltaron ${faltaron.length}.` : '.'}</p>` : ''}</div>`;

  // Por pregunta (agrupada por actividad) y por alumno
  const P = {}, O = {}, A = [];
  let okT = 0, malT = 0;
  conDatos.forEach(({ a, B }) => {
    let okA = 0, malA = 0; const falladasA = [];
    Object.entries(B).forEach(([oid, o]) => {
      const oo = O[oid] || (O[oid] = { n: o.n, alumnos: new Set(), ok: 0, mal: 0 });
      oo.alumnos.add(a.id);
      Object.entries(o.f || {}).forEach(([k, q]) => {
        const key = oid + '|' + k, pp = P[key] || (P[key] = { t: q.t, r: q.r || '', x: q.x || '', origen: o.n, resp: 0, fallaron: 0, veces: 0, elecciones: {} });
        pp.resp++; if (q.mal > 0) { pp.fallaron++; pp.veces += q.mal; if (q.e) pp.elecciones[q.e] = (pp.elecciones[q.e] || 0) + 1; falladasA.push(q.t); }
        if (q.r) pp.r = q.r; if (q.x) pp.x = q.x;
        oo.ok += q.ok || 0; oo.mal += q.mal || 0; okA += q.ok || 0; malA += q.mal || 0;
      });
    });
    okT += okA; malT += malA;
    A.push({ a, pct: okA + malA ? Math.round(okA / (okA + malA) * 100) : null, falladas: falladasA });
  });
  const pct = (ok, mal) => ok + mal ? Math.round(ok / (ok + mal) * 100) : 0;
  const nivel = p => p >= 80 ? ['logrado', 'Logrado'] : p >= 60 ? ['proceso', 'En proceso'] : ['flojo', 'Flojo: hay que retomarlo'];

  const resumen = `<div class="rd-resumen">
    <div><b>${conDatos.length}</b><span>de ${N} alumnos contestaron</span></div>
    <div><b>${pct(okT, malT)} %</b><span>de las respuestas fueron correctas</span></div>
    ${listaTomada ? `<div><b>${presentes}</b><span>presentes · ${faltaron.length} ${faltaron.length === 1 ? 'falta' : 'faltas'}</span></div>` : ''}</div>`;

  const top = Object.values(P).filter(p => p.fallaron > 0).sort((x, y) => y.fallaron / y.resp - x.fallaron / x.resp || y.fallaron - x.fallaron).slice(0, 8);
  const txtCopiar = top.map((p, i) => `${i + 1}. ${p.t}${p.r ? ` (Respuesta: ${p.r})` : ''}`).join('\n');
  const retomar = `<section class="rd-bloque"><h3>Lo que hay que retomar</h3>
    ${top.length ? `<p class="field-hint">Las preguntas que más alumnos fallaron. Úsalas en el juego de cinco minutos de la siguiente clase.</p>
    <ol class="rd-top">${top.map(p => { const el = Object.entries(p.elecciones).sort((x, y) => y[1] - x[1])[0];
      return `<li><p class="rd-q">${esc(p.t)}</p><p class="rd-meta">La fallaron <strong>${p.fallaron} de ${p.resp}</strong> alumnos (${Math.round(p.fallaron / p.resp * 100)} %) · ${esc(p.origen)}</p>
      ${p.r ? `<p class="rd-ok">Respuesta correcta: ${esc(p.r)}</p>` : ''}${el ? `<p class="rd-error">Error más común: ${esc(el[0])}</p>` : ''}${p.x ? `<p class="rd-x">${esc(p.x)}</p>` : ''}</li>`; }).join('')}</ol>
    <button type="button" class="btn btn-small btn-primary" id="rd-copiar" data-txt="${esc(txtCopiar)}">Copiar la lista para el juego de mañana</button>`
    : '<p>✓ Ninguna pregunta fallada: todos contestaron bien.</p>'}</section>`;

  const porAct = Object.values(O).sort((x, y) => pct(x.ok, x.mal) - pct(y.ok, y.mal));
  const actividades = `<section class="rd-bloque"><h3>Cómo les fue por actividad</h3><p class="field-hint">Cada actividad está ligada al objetivo de la clase. Si una sale floja, ese objetivo hay que reforzarlo.</p>
    <table class="pd-tabla"><thead><tr><th>Actividad</th><th>Alumnos</th><th>Aciertos</th><th>Nivel</th></tr></thead><tbody>
    ${porAct.map(o => { const p = pct(o.ok, o.mal), [c, t] = nivel(p); return `<tr><td>${esc(o.n)}</td><td>${o.alumnos.size}</td><td>${p} %</td><td><span class="rd-niv ${c}">${t}</span></td></tr>`; }).join('')}
    </tbody></table></section>`;

  const bajos = A.filter(x => x.pct !== null && x.pct < 60).sort((x, y) => x.pct - y.pct);
  const sinActividad = filas.filter(x => !(x.B && Object.keys(x.B).length) && (x.asis === 'presente' || x.asis === 'retardo'));
  const apoyo = `<section class="rd-bloque"><h3>Quiénes necesitan apoyo</h3>
    ${bajos.length ? `<p><strong>Con menos del sesenta por ciento de aciertos:</strong></p><ul class="rd-apoyo">${bajos.map(x => `<li><b>${esc(x.a.nombre)}</b> · ${x.pct} %${x.falladas.length ? `<br><small>Falló: ${x.falladas.slice(0, 3).map(esc).join(' · ')}${x.falladas.length > 3 ? ' …' : ''}</small>` : ''}</li>`).join('')}</ul>` : '<p>✓ Nadie quedó por debajo del sesenta por ciento.</p>'}
    ${faltaron.length ? `<p><strong>Faltaron:</strong> ${faltaron.map(x => esc(x.a.nombre)).join(', ')}. Conviene ponerlos al día.</p>` : ''}
    ${sinActividad.length ? `<p><strong>Asistieron pero no contestaron nada:</strong> ${sinActividad.map(x => esc(x.a.nombre)).join(', ')}.</p>` : ''}
    </section>`;

  const todos = `<details class="rd-bloque"><summary>Ver a todos los alumnos</summary><table class="pd-tabla"><thead><tr><th>Alumno</th><th>Asistencia</th><th>Aciertos del día</th></tr></thead><tbody>
    ${filas.map(x => { const r = A.find(z => z.a.id === x.a.id); return `<tr><td>${esc(x.a.nombre)}</td><td>${x.asis ? ESTADO[x.asis] || x.asis : '—'}</td><td>${r && r.pct !== null ? r.pct + ' %' : 'sin respuestas'}</td></tr>`; }).join('')}
    </tbody></table></details>`;
  return cab + resumen + retomar + actividades + apoyo + todos;
}
