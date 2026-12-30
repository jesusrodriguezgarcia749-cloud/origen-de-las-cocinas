import { anotar } from "./bitacora-dia.js?v=2026123001";
// tareas.js — «Tareas»: juegos didácticos del Parcial 2. Cada actividad calificable cuenta como
// una tarea del catálogo (tareas_catalogo/dig-{id}); el docente la abre o la cierra, la califica y
// el alumno la entrega aquí.
// · Cuadro mexica–maya: en equipo (grupos/{g}/equipos/{e}/atlas/act-cuadro-mm) o individual
//   (grupos/{g}/alumnos/{a}/atlas/tarea-cuadro-mm), con la clave que libera el docente.
// · Desarma el platillo: individual (grupos/{g}/alumnos/{a}/atlas/tarea-desarma).
// · ¿Aportó o llegó?: práctica sin calificación.
// · Mi atlas de cada continente vive en el Atlas (atlas.html#miatlas=continente).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, FieldPath, collection, getDocs, query, orderBy, serverTimestamp, increment } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { CUADRO_MM, CUADROS, PLATILLOS, TEMAS_TAREAS, TAREAS_DIG, califica, catalogoId, sugerirCuadro, MIN_PALABRAS_CELDA, INFLUENCIAS, sugerirInfluencias, ESPECIAS, subregionDe, sugerirEspecias, FUSION, sugerirFusion } from "./clase-datos.js?v=2026120401";
import { cierreDe, prorrogaDe, estaAbierta, reaperturaDe } from "./cierre-tareas.js?v=2026112702";
import { DocITES } from "./docx-ites.js?v=2026111202";
import { INGREDIENTES, CONTINENTES } from "./aporto-datos.js";
import { BALUARTES, CAMPECHE, QUE_INFLUENCIA, PAISES_AM, PLATILLOS_AM } from "./america-datos.js";
import { QUE_ASIA } from "./asia-datos.js";
import { QUE_EUROPA, BLOQUES_EU } from "./europa-datos.js";
import { VUELTA_MUNDO, CONTINENTES_T3 } from "./oceania-datos.js";
import { RECADOS, ORIGENES, LLEGADAS, INGS, CLAVE_RECADO, HISTORIA, LINEA_TIEMPO, recadoDe, reconocer, ingsDe, sugerirRecado, infoRecado, recadosDe, nombreRecados } from "./recado-datos.js";
import { comprimir, idFoto, MAX_FOTOS, fotosAlWord } from "./fotos.js";
import { actArmaHangi } from "./arma-hangi.js?v=2026111001";
import { FICHAS, sugerirFicha, palabrasF } from "./fichas-datos.js?v=2026111901";
import { FUNCIONES, QUE_FUNCION, CORTES, QUE_CORTE, PUESTOS, QUE_PUESTO, EPOCAS_ESC, ANTES_DESPUES, PROTAGONISTAS, QUIEN_LO_HIZO } from "./tema4-datos.js?v=2026120301";
import { wordTarea } from "./tarea-word.js?v=2026120301";
import { EPOCAS_T1, QUE_EPOCA, RELIGIONES, QUE_RELIGION, CORRIENTES, QUE_CORRIENTE } from "./repaso-datos.js?v=2026120401";
import { formacionDe, formaciones, formacionDeTarea, abiertas as inscAbiertas, equipoDe, equiposDe, tareasDeFormacion, enEquipo } from "./equipos.js";

const db = getFirestore(initializeApp(firebaseConfig));
const SESSION_KEY = 'oc_sesion_alumno';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const slug = n => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
const palabras = t => (String(t || '').trim().match(/\S+/g) || []).length;
const barajar = a => { const c = [...a]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
const punto = t => /\.$/.test(t) ? t : t + '.';
const fechaHora = ts => { const d = ts && ts.toDate ? ts.toDate() : typeof ts === 'number' ? new Date(ts) : null; return d ? d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
let sesion = null; try { sesion = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { sesion = null; }
// Juegos de práctica en vivo: el maestro ve en su Monitor quién entró, en qué pregunta va y cómo terminó.
// No cuenta para calificación. Se guarda en grupos/{g}/alumnos/{a}/atlas/tarea-juego-{id}.
let JUEGO = null, JUEGO_NOMBRE = '';
function reportarJuego(d) {
  if (!sesion || !JUEGO) return;
  setDoc(doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-juego-' + JUEGO),
    { ...d, juego: JUEGO, nombre: sesion.nombre, pinVerificado: sesion.pin, ultimoMs: Date.now(), ultimo: serverTimestamp() }, { merge: true }).catch(() => {});
}
// Preguntas que el alumno falló hoy en el juego (para «Las más falladas» del Monitor). La lista se reemplaza completa.
const textoItem = (x, html) => String(html || (x && (x.q || x.n || x.t || x.p || x.pregunta || x.nombre)) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
// Además de la pregunta, guarda la respuesta correcta (r), lo que eligió el alumno (e) y la explicación (x),
// para el resumen y el repaso de las falladas del Monitor.
const sinHTML = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
function registrarFallo(x, html, extra = {}) {
  if (!sesion || !JUEGO) return;
  const t = textoItem(x, html); if (!t) return;
  const f = new Date().toLocaleDateString('en-CA'), k = `jv_fallos_${sesion.alumnoId}_${JUEGO}_${f}`;
  let m = {}; try { m = JSON.parse(lsGet(k) || '{}'); } catch { /* */ }
  const prev = typeof m[t] === 'number' ? { n: m[t] } : (m[t] || { n: 0 });
  m[t] = { n: (prev.n || 0) + 1, r: sinHTML(extra.r) || prev.r || '', e: sinHTML(extra.e) || prev.e || '', x: sinHTML(extra.x || (x && x.x)) || prev.x || '' };
  lsSet(k, JSON.stringify(m));
  reportarJuego({ fallosHoy: { fecha: f, l: Object.entries(m).map(([tt, o]) => ({ t: tt, n: o.n || 1, r: o.r || '', e: o.e || '', x: o.x || '' })) } });
}
const textoOpcion = (P, v) => { const o = (P && P.opciones || []).find(z => z.v === v); return o ? o.t : ''; };
// La mejor ronda del día (para el ranking en vivo): 100 puntos por acierto, o los puntos del modo reto.
function hoyDe(marca, info) {
  const f = new Date().toLocaleDateString('en-CA'), k = `jv_hoy_${JUEGO}_${f}`, prev = Number(lsGet(k) || -1);
  if (marca > prev) { lsSet(k, String(marca)); return { hoy: { fecha: f, marca, ...info } }; }
  return {};
}
let EQS = null, GDATA = {}, ESTADO = {}, unsubGrupo = null, detener = null;
// Una tarea está cerrada si el docente la cerró o si ya pasó su fecha límite (grupos/{g}.tareasDig.{id}.cierre).
// Desde el 19 de noviembre, cada tarea cierra sola a las 23:59 del día de su clase (ver cierre-tareas.js); el docente
// puede cambiar la fecha o darle prórroga a un alumno.
const cierreEf = id => { const x = [prorrogaDe(ESTADO[id], sesion && sesion.alumnoId), reaperturaDe(TAREAS_DIG[id])].filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0]; return x || cierreDe(ESTADO[id], TAREAS_DIG[id]); };
const vencida = id => { const c = cierreEf(id); return !!c && Date.now() > Date.parse(c); };
const abierta = id => estaAbierta(ESTADO[id], TAREAS_DIG[id], sesion && sesion.alumnoId);
const cierreTxt = id => { const c = cierreEf(id); return c ? new Date(c).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''; };

// ======================================================= acceso y equipo
async function cargarGruposEn(sel) {
  try { const sn = await getDocs(query(collection(db, 'grupos'), orderBy('nombre'))); sel.innerHTML = '<option value="">— Elige tu grupo —</option>' + sn.docs.map(d => `<option value="${d.id}">${esc(d.data().nombre)}</option>`).join(''); }
  catch { sel.innerHTML = '<option value="">No se pudieron cargar los grupos</option>'; }
}
function formAcceso(cont, alEntrar, titulo = 'Entra con tu nombre y PIN') {
  cont.innerHTML = `<div class="ma-login cl-login"><h3>${titulo}</h3>
    <form id="cl-form"><label for="cl-grupo">Tu grupo</label><select id="cl-grupo"><option value="">Cargando grupos…</option></select>
    <label for="cl-nombre">Tu nombre completo</label><input id="cl-nombre" type="text" autocomplete="name" placeholder="Como te registró tu docente">
    <label for="cl-pin">PIN</label><input id="cl-pin" type="text" inputmode="numeric" placeholder="4 dígitos">
    <button type="submit" class="btn-at">Entrar</button><p class="ma-error" id="cl-error" hidden></p></form></div>`;
  cargarGruposEn($('#cl-grupo'));
  $('#cl-form').addEventListener('submit', async e => {
    e.preventDefault(); const err = $('#cl-error'); err.hidden = true;
    const g = $('#cl-grupo').value, n = $('#cl-nombre').value.trim(), pin = $('#cl-pin').value.trim();
    if (!g || !n || !pin) { err.textContent = 'Completa grupo, nombre y PIN.'; err.hidden = false; return; }
    try {
      const id = slug(n), s = await getDoc(doc(db, 'grupos', g, 'alumnos', id));
      if (!s.exists() || String(s.data().pin) !== pin) { err.textContent = 'No encontramos ese nombre y PIN en el grupo elegido. Verifica con tu docente.'; err.hidden = false; return; }
      sesion = { grupoId: g, alumnoId: id, nombre: s.data().nombre, pin };
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesion)); } catch { /* */ }
      EQS = null; escucharGrupo(); alEntrar();
    } catch (e2) { err.textContent = 'No se pudo entrar: ' + (e2.message || e2); err.hidden = false; }
  });
}
// Los equipos van por «formaciones»: cada tarea en equipo usa una (ver equipos.js).
async function cargarEquipos(forzar) {
  if (EQS && !forzar) return;
  const [g, sn] = await Promise.all([getDoc(doc(db, 'grupos', sesion.grupoId)), getDocs(collection(db, 'grupos', sesion.grupoId, 'equipos'))]);
  GDATA = g.exists() ? g.data() : {}; EQS = sn.docs.map(d => ({ id: d.id, ...d.data() }));
}
async function equipo(tareaId) {
  try { await cargarEquipos(); } catch { return null; }
  const eq = equipoDe(EQS, formacionDeTarea(GDATA, tareaId), sesion.alumnoId);
  if (!eq) return null;
  if (!(tareaId in SOLO)) SOLO[tareaId] = await individualPorFalta(TAREAS_DIG[tareaId], eq);
  return SOLO[tareaId] ? null : eq;
}
// Tareas en equipo que el equipo NO entregó: el alumno las hace individual (decisión del docente al reabrir
// las tareas del Parcial 2). Si el equipo sí la entregó o el alumno ya tiene calificación, sigue en equipo.
// Una vez que el alumno empezó su versión individual, se queda individual aunque termine la reapertura.
const SOLO = {};
const DOCS_TAREA = a => a.tipo === 'cuadro' ? [(CUADROS[a.id] || CUADRO_MM).id, (CUADROS[a.id] || CUADRO_MM).ind]
  : a.tipo === 'influencias' ? [INFLUENCIAS.id, 'tarea-influencias'] : a.tipo === 'especias' ? [ESPECIAS.id, 'tarea-especias']
  : a.tipo === 'recado' ? [RECADOS.id, 'tarea-recado'] : null;
async function individualPorFalta(a, eq) {
  const d = a && DOCS_TAREA(a); if (!d) return false;            // el atlas lo resuelve mi-atlas.js
  const g = sesion.grupoId, al = sesion.alumnoId;
  try {
    const [se, si, sc] = await Promise.all([getDoc(doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', d[0])), getDoc(doc(db, 'grupos', g, 'alumnos', al, 'atlas', d[1])), getDoc(doc(db, 'grupos', g, 'alumnos', al, 'tareas', catalogoId(a.id)))]);
    if (se.exists() && se.data().entregado) return false;
    if (sc.exists() && sc.data().calificacion !== undefined && sc.data().calificacion !== null && sc.data().calificacion !== '') return false;
    return si.exists() || !!reaperturaDe(a);
  } catch { return false; }
}
const quienTrabaja = (a, eq) => eq ? `👥 <b>${esc(eq.nombre)}</b>: ${esc((eq.nombres || []).join(', '))}` : `👤 <b>${esc(sesion.nombre)}</b> (individual)${SOLO[a.id] ? ' · tu equipo no entregó esta tarea, así que la haces tú solo' : ''}`;
// une al alumno al equipo del código; si se pasa la tarea, el código debe ser de sus equipos
async function unirseCodigo(codigo, tareaId) {
  codigo = String(codigo || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(codigo)) throw new Error('El código de equipo tiene 4 letras o números.');
  await cargarEquipos(true);
  const t = EQS.find(e => (e.codigo || '').toUpperCase() === codigo);
  if (!t) throw new Error(`No hay un equipo con el código ${codigo} en tu grupo.`);
  const fid = formacionDe(t), F = formaciones(GDATA)[fid] || {};
  if (tareaId && formacionDeTarea(GDATA, tareaId) !== fid) throw new Error(`El código ${codigo} es de otros equipos («${F.nombre}»), no de los de esta tarea. Revisa el código con tu maestro.`);
  const integ = t.integrantes || [];
  if (integ.includes(sesion.alumnoId)) return t;
  if (!inscAbiertas(GDATA, fid)) throw new Error('Las inscripciones a estos equipos están cerradas. Pídele a tu maestro que te agregue.');
  if (t.max && integ.length >= t.max) throw new Error(`«${t.nombre}» ya está completo (${t.max} integrantes). Elige otro equipo.`);
  const previo = equipoDe(EQS, fid, sesion.alumnoId);   // en la misma formación solo se está en un equipo
  if (previo) { const vi = previo.integrantes || [], vn = previo.nombres || [], k = vi.indexOf(sesion.alumnoId);
    await updateDoc(doc(db, 'grupos', sesion.grupoId, 'equipos', previo.id), { integrantes: vi.filter((_, i) => i !== k), nombres: vn.filter((_, i) => i !== k), ultimoAutor: sesion.alumnoId, ultimoPin: sesion.pin }); }
  await updateDoc(doc(db, 'grupos', sesion.grupoId, 'equipos', t.id), { integrantes: [...integ, sesion.alumnoId], nombres: [...(t.nombres || []), sesion.nombre], ultimoAutor: sesion.alumnoId, ultimoPin: sesion.pin });
  await cargarEquipos(true);
  return EQS.find(e => e.id === t.id) || t;
}
// estado de cada tarea (abierta/cerrada) que pone el docente en grupos/{g}.tareasDig
function escucharGrupo() {
  if (unsubGrupo) unsubGrupo();
  if (!sesion) return;
  unsubGrupo = onSnapshot(doc(db, 'grupos', sesion.grupoId), sn => {
    ESTADO = (sn.exists() && sn.data().tareasDig) || {};
    ULT_GRUPO = sn.exists() ? sn.data() : {};
    window.dispatchEvent(new CustomEvent('estado-tareas', { detail: ULT_GRUPO }));
  }, () => {});
}
// Cada 30 s se revisa si alguna tarea llegó a su fecha límite, para cerrarla en pantalla sin recargar.
let ULT_GRUPO = {};
setInterval(() => { if (Object.keys(TAREAS_DIG).some(id => cierreEf(id))) window.dispatchEvent(new CustomEvent('estado-tareas', { detail: ULT_GRUPO })); }, 30000);

// ======================================================= portada: temas que se despliegan
const ATLAS_TOTAL = {};
async function totalPaises(cont) {
  if (!ATLAS_TOTAL._ok) { try { const A = await fetch('data/atlas.json').then(r => r.json()); Object.values(A.regiones).forEach(r => { ATLAS_TOTAL[r.cont] = (ATLAS_TOTAL[r.cont] || 0) + r.paises.length; }); ATLAS_TOTAL._ok = true; } catch { /* */ } }
  return ATLAS_TOTAL[cont] || 0;
}
// Avance, entrega y calificación de una tarea para el alumno (o su equipo)
async function estadoDe(a) {
  if (!sesion || !califica(a)) return null;
  const g = sesion.grupoId, al = sesion.alumnoId, eq = enEquipo(a) ? await equipo(a.id) : null;
  const out = { avance: '', entregado: null, cal: null };
  try { const c = await getDoc(doc(db, 'grupos', g, 'alumnos', al, 'tareas', catalogoId(a.id))); if (c.exists() && c.data().calificacion !== undefined && c.data().calificacion !== null) out.cal = c.data().calificacion; } catch { /* */ }
  try {
    if (a.tipo === 'atlas') {
      let c = null;
      if (eq) { const s = await getDoc(doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', a.cont)); if (s.exists()) { const d = s.data(); c = { asign: d.asign || {}, regiones: Object.keys(d.regiones || {}) }; out.entregado = d.entregado || null; } }
      else { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al, 'atlas', 'mi-atlas')); if (s.exists()) { const d = s.data(), k = ((d.datos || {}).conts || {})[a.cont]; if (k) c = { asign: k.asign || {}, regiones: k.regiones || [] }; const en = ((d.datos || {}).entregas || {})[a.cont]; if (en) out.entregado = { t: en }; } }
      if (c) out.avance = `${Object.keys(c.asign).length}/${await totalPaises(a.cont)} países · ${c.regiones.length} regiones`;
    } else if (a.tipo === 'cuadro') {
      const A = CUADROS[a.id] || CUADRO_MM;
      const s = await getDoc(eq ? doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', A.id) : doc(db, 'grupos', g, 'alumnos', al, 'atlas', A.ind));
      if (s.exists()) { out.avance = sugerirCuadro(s.data().celdas, A).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'influencias') {
      const s = await getDoc(eq ? doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', INFLUENCIAS.id) : doc(db, 'grupos', g, 'alumnos', al, 'atlas', 'tarea-influencias'));
      if (s.exists()) { out.avance = sugerirInfluencias(s.data()).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'especias') {
      const s = await getDoc(eq ? doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', ESPECIAS.id) : doc(db, 'grupos', g, 'alumnos', al, 'atlas', 'tarea-especias'));
      if (s.exists()) { out.avance = sugerirEspecias(s.data()).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'recado') {
      const s = await getDoc(eq ? doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', RECADOS.id) : doc(db, 'grupos', g, 'alumnos', al, 'atlas', 'tarea-recado'));
      if (s.exists()) { out.avance = sugerirRecado(s.data()).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'ficha') {
      const F = FICHAS[a.id], s = await getDoc(doc(db, 'grupos', g, 'alumnos', al, 'atlas', F.ind));
      if (s.exists()) { out.avance = sugerirFicha(F, s.data()).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'fusion') {
      const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al, 'atlas', FUSION.ind));
      if (s.exists()) { out.avance = sugerirFusion(s.data()).detalle; out.entregado = s.data().entregado || null; }
    } else if (a.tipo === 'desarma') {
      const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al, 'atlas', 'tarea-desarma'));
      if (s.exists()) { const m = (s.data().datos || {}).ficha || {}; out.avance = m.nombre ? `${m.nombre}: ${(m.ingredientes || []).length} ingredientes` : ''; out.entregado = s.data().entregado || null; }
    }
  } catch { /* */ }
  return out;
}
function insignia(a, st) {
  if (a.tipo === 'practica') return '<span class="tq tq-practica">Práctica · sin calificación</span>';
  if (a.tipo === 'pronto') return '<span class="tq tq-pronto">Próximamente</span>';
  if (!st) return `<span class="tq">${abierta(a.id) ? 'Tarea' + (cierreTxt(a.id) ? ` · cierra ${esc(cierreTxt(a.id))}` : '') : '🔒 Cerrada'}</span>`;
  if (st.cal !== null) return `<span class="tq tq-cal">Calificada: <b>${st.cal}</b></span>`;
  if (st.entregado) return `<span class="tq tq-ent">Entregada ✓ ${esc(fechaHora(st.entregado.t))}</span>`;
  if (!abierta(a.id)) return '<span class="tq tq-cerr">🔒 Cerrada</span>';
  return st.avance ? '<span class="tq tq-prog">En progreso</span>' : '<span class="tq tq-pend">Pendiente</span>';
}
async function portada() {
  const d0 = new Date(), hoy = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  // se abre desplegado el tema más reciente que ya empezó
  const actual = [...TEMAS_TAREAS].reverse().find(t => t.fecha <= hoy) || TEMAS_TAREAS[0];
  const deHoy = TEMAS_TAREAS.find(t => t.fecha === hoy), proxima = deHoy ? null : TEMAS_TAREAS.find(t => t.fecha > hoy);
  const marcaHoy = t => t === deHoy ? '<span class="tq-hoy">★ Hoy</span>' : t === proxima ? '<span class="tq-hoy prox">Próxima clase</span>' : '';
  $('#cl-acceso').innerHTML = sesion ? `<div class="tq-quien">👤 <b>${esc(sesion.nombre)}</b> · aquí ves tu avance y tus calificaciones <button type="button" class="ma-link" id="tq-salir">Salir</button></div>`
    : `<div class="tq-quien">Entra con tu nombre y PIN para ver tu avance, entregar y conocer tus calificaciones. <button type="button" class="btn-at" id="tq-entrar">Entrar</button></div>`;
  if (sesion) $('#tq-salir').addEventListener('click', () => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* */ } sesion = null; EQS = null; if (unsubGrupo) unsubGrupo(); portada(); });
  else $('#tq-entrar').addEventListener('click', () => formAcceso($('#cl-acceso'), portada));
  $('#cl-sesiones').innerHTML = TEMAS_TAREAS.map((t, i) => `<details class="tq-tema${t === deHoy || t === proxima ? ' tq-destacada' : ''}" data-tema="${i}" ${t === actual || t === proxima ? 'open' : ''}><summary><span class="tq-num">${esc(t.tema)}</span><span>${marcaHoy(t)}<b>${esc(t.titulo)}</b><small>${esc(t.fechaTexto)} · ${t.acts.filter(califica).length} tarea${t.acts.filter(califica).length === 1 ? '' : 's'}</small></span></summary>
    <div class="cl-cards">${t.acts.map(a => `<a class="cl-card ${a.tipo === 'pronto' ? 'cl-pronto' : ''}" href="${a.tipo === 'atlas' ? `atlas.html#miatlas=${a.cont}` : a.tipo === 'pronto' ? '#' : '#' + a.id}" data-act="${a.id}"><span class="cl-ico">${a.icono}</span><b>${esc(a.nombre)}</b><small>${esc(a.modo)}</small><p>${esc(a.desc)}</p><span class="cl-estado" data-st="${a.id}">${insignia(a, null)}</span><p class="cl-avance" data-av="${a.id}"></p></a>`).join('')}</div></details>`).join('');
  $$('.cl-pronto').forEach(x => x.addEventListener('click', e => e.preventDefault()));
  if (sesion) {
    escucharGrupo();
    for (const a of Object.values(TAREAS_DIG).filter(califica)) estadoDe(a).then(st => { const s = $(`[data-st="${a.id}"]`), v = $(`[data-av="${a.id}"]`); if (s) s.innerHTML = insignia(a, st); if (v) v.textContent = st && st.avance ? st.avance : ''; });
    tareasNormales();
  }
}
// Tareas que el docente dejó a mano (no digitales): se acomodan en el tema de su fecha.
async function tareasNormales() {
  let cat = [];
  try { const sn = await getDocs(collection(db, 'grupos', sesion.grupoId, 'tareas_catalogo')); cat = sn.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => t.parcial === 'p2' && !t.id.startsWith('dig-')).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')); } catch { return; }
  if (!cat.length) return;
  const fechaTxt = f => { if (!f) return ''; const [y, m, d] = f.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'long' }); };
  const sueltas = [];
  for (const t of cat) {
    let cal = null;
    try { const c = await getDoc(doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'tareas', t.id)); if (c.exists() && c.data().calificacion !== undefined && c.data().calificacion !== null) cal = c.data().calificacion; } catch { /* */ }
    const html = `<div class="cl-card cl-normal"><span class="cl-ico">📝</span><b>${esc(t.nombre)}</b><small>Tarea en clase o en papel</small><p>${t.fecha ? `Fecha: ${esc(fechaTxt(t.fecha))}. ` : ''}Se entrega como indique tu maestro.</p><span class="cl-estado">${cal !== null ? `<span class="tq tq-cal">Calificada: <b>${cal}</b></span>` : '<span class="tq tq-pend">Sin calificar todavía</span>'}</span></div>`;
    const i = t.fecha ? TEMAS_TAREAS.map((x, k) => [x, k]).filter(([x]) => x.fecha <= t.fecha).map(([, k]) => k).pop() : undefined;
    const caja = i !== undefined ? $(`.tq-tema[data-tema="${i}"] .cl-cards`) : null;
    if (caja) caja.insertAdjacentHTML('beforeend', html); else sueltas.push(html);
  }
  if (sueltas.length) $('#cl-sesiones').insertAdjacentHTML('beforeend', `<details class="tq-tema" open><summary><span class="tq-num">📝</span><span><b>Otras tareas del parcial</b><small>Las que tu maestro dejó en clase o en papel</small></span></summary><div class="cl-cards">${sueltas.join('')}</div></details>`);
}

// ======================================================= navegación
function ruta() {
  const id = location.hash.slice(1).split('=')[0];
  if (detener) { detener(); detener = null; }
  const mu = location.hash.match(/^#unir-([A-Z0-9]{4})$/i);
  if (mu) return unirPorQR(mu[1].toUpperCase());
  const a = TAREAS_DIG[id];
  if (!a || a.tipo === 'atlas' || a.tipo === 'pronto') { $('#cl-sesiones').hidden = false; $('#cl-acceso').hidden = false; $('#cl-actividad').innerHTML = ''; portada(); return; }
  $('#cl-sesiones').hidden = true; $('#cl-acceso').hidden = true;
  const c = $('#cl-actividad');
  c.innerHTML = `<a class="cl-volver" href="#">← Todas las tareas</a><p class="cl-fecha">Tema ${esc(a.tema)} · ${esc(a.titulo)} · ${esc(a.fechaTexto)}</p><h2 class="cl-h2">${a.icono} ${esc(a.nombre)}</h2>
    ${califica(a) ? '<p class="cl-vale">📌 Cuenta como una tarea del Parcial 2.</p>' : '<p class="cl-vale cl-vale-p">🎯 Práctica para repasar: no lleva calificación.</p>'}<div id="cl-cuerpo"></div>`;
  if (a.tipo === 'practica' && !sesion) {   // para que el maestro lo vea en el Monitor y salga en el ranking
    JUEGO = null; $('#cl-acceso').innerHTML = '';
    formAcceso($('#cl-cuerpo'), () => ruta(), '🎮 Entra con tu nombre y PIN para jugar: así tu maestro ve tu avance y sales en el ranking');
    window.scrollTo({ top: 0 }); return;
  }
  JUEGO = a.tipo === 'practica' ? a.id : null; JUEGO_NOMBRE = a.nombre || a.titulo || ''; if (JUEGO) reportarJuego({ estado: 'menu', entroMs: Date.now() });
  (a.tipo === 'practica' ? { aporto: actAporto, campeche: actCampeche, 'que-influencia': actQueInfluencia, 'platillos-america': actPlatillosAmerica, 'que-asia': actQueAsia, 'que-europa': actQueEuropa, 'vuelta-mundo': actVueltaMundo, 'arma-hangi': c => actArmaHangi(c, sesion && sesion.nombre), 'que-funcion': actQueFuncion, 'que-corte': actQueCorte, brigada: actBrigada, 'antes-despues': actAntesDespues, 'quien-lo-hizo': actQuienLoHizo, 'que-epoca': actQueEpoca, 'que-religion': actQueReligion, 'que-corriente': actQueCorriente }[a.id] : { cuadro: c => actCuadro(c, a), desarma: actDesarma, influencias: actInfluencias, especias: actEspecias, recado: actRecado, fusion: actFusion, ficha: c => actFicha(c, a) }[a.tipo])($('#cl-cuerpo'));
  window.scrollTo({ top: 0 });
}
// El QR de un equipo abre tareas.html#unir-CODIGO (vía unir.html): entra, se une y va a su tarea.
const hrefTarea = a => a.tipo === 'atlas' ? `atlas.html#miatlas=${a.cont}` : '#' + a.id;
function unirPorQR(codigo) {
  $('#cl-sesiones').hidden = true; $('#cl-acceso').hidden = true;
  const c = $('#cl-actividad');
  c.innerHTML = `<a class="cl-volver" href="#">← Todas las tareas</a><h2 class="cl-h2">👥 Unirme a mi equipo</h2><div id="cl-cuerpo"></div>`;
  const cuerpo = $('#cl-cuerpo');
  const hacer = async () => {
    cuerpo.innerHTML = `<p class="atlas-ayuda">Uniéndote al equipo con el código <b>${esc(codigo)}</b>…</p>`;
    try {
      const t = await unirseCodigo(codigo);
      const d0 = new Date(), hoy = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
      const ts = tareasDeFormacion(GDATA, formacionDe(t), TAREAS_DIG).sort((x, y) => x.fecha.localeCompare(y.fecha));
      const abiertasT = ts.filter(a => abierta(a.id));
      const destino = [...abiertasT].reverse().find(a => a.fecha <= hoy) || abiertasT[0] || ts[ts.length - 1];
      cuerpo.innerHTML = `<div class="cl-unido"><p class="cl-unido-ok">✅ ¡Listo, ${esc(sesion.nombre.split(' ')[0])}! Ya eres parte de <b>«${esc(t.nombre)}»</b>.</p>
        <p>Integrantes: ${esc((t.nombres || []).join(', '))}</p>
        ${destino ? `<a class="btn-at cl-ir" href="${hrefTarea(destino)}">Ir a ${esc(destino.nombre)} →</a>` : '<p class="atlas-ayuda">Tu maestro todavía no asigna una tarea a estos equipos. Te avisará en clase.</p>'}
        ${ts.length > 1 ? `<p class="cl-otras">Este equipo también es para: ${ts.filter(a => a !== destino).map(a => `<a href="${hrefTarea(a)}">${esc(a.nombre)}</a>`).join(' · ')}</p>` : ''}</div>`;
      history.replaceState(null, '', location.pathname + '#');
    } catch (e) {
      cuerpo.innerHTML = `<div class="cl-sin-eq"><p class="ma-msg mal">${esc(e.message || e)}</p><a class="btn-ruta" href="#">Ver mis tareas</a></div>`;
    }
  };
  if (sesion) hacer(); else formAcceso(cuerpo, () => { escucharGrupo(); hacer(); }, `Vas a unirte al equipo <b>${esc(codigo)}</b>. Entra con tu nombre y PIN`);
}
window.addEventListener('hashchange', ruta);
ruta();

// ---- barra común: entregar tarea y aviso de tarea cerrada
function barraEntrega(cont, a, { entregado, alEntregar }) {
  const zona = $('[data-entrega]', cont);
  const pintar = () => {
    const ab = abierta(a.id);
    zona.innerHTML = !ab ? `<div class="cl-cerrada">🔒 ${vencida(a.id) ? `Esta tarea cerró el ${esc(cierreTxt(a.id))}` : 'Tu maestro cerró esta tarea'}: ya no se guardan cambios.${entregado() ? ` Entregada el ${esc(punto(fechaHora(entregado().t)))}` : ''}</div>`
      : entregado() ? `<div class="cl-entregada">✅ Entregada el ${esc(entregado().por ? fechaHora(entregado().t) + ' por ' + entregado().por + '.' : punto(fechaHora(entregado().t)))} Aún puedes corregir mientras la tarea siga abierta.</div>`
      : `<div class="cl-entregar"><span>¿Ya terminaron? Entreguen la tarea para que su maestro la califique.${cierreTxt(a.id) ? ` <b>Cierra: ${esc(cierreTxt(a.id))}.</b>` : ''}</span><button type="button" class="btn-at" data-entregar>📤 Entregar tarea</button></div>`;
    const b = $('[data-entregar]', zona); if (b) b.addEventListener('click', async () => { if (!confirm('¿Entregar la tarea? Podrás seguir corrigiendo mientras tu maestro no la cierre.')) return; b.disabled = true; try { await alEntregar(); } catch (e) { alert('No se pudo entregar: ' + (e.message || e)); b.disabled = false; } pintar(); });
    $$('textarea, input:not([type=hidden])', cont).forEach(t => { if (!t.closest('[data-entrega]')) t.readOnly = !ab; });
  };
  window.addEventListener('estado-tareas', pintar);
  pintar();
  return pintar;
}

// ======================================================= 1. CUADRO COMPARATIVO (en equipo o individual, en vivo)
function actCuadro(cont, a0) {
  const A = CUADROS[a0 && a0.id] || CUADRO_MM;
  const entrar = async () => {
    escucharGrupo();
    cont.innerHTML = '<p class="atlas-ayuda">Buscando a tu equipo…</p>';
    const eq = await equipo(A.tarea);
    if (eq) return cuadro(cont, eq, A);
    if (SOLO[A.tarea] || reaperturaDe(TAREAS_DIG[A.tarea])) return cuadro(cont, null, A);   // reapertura: individual
    cont.innerHTML = `<div class="cl-sin-eq"><p><b>Todavía no estás en un equipo.</b> Escribe el código de 4 letras de tu equipo (o escanea el QR que proyecta tu maestro).</p>
      <form id="cl-unir" class="ma-unir"><div><input id="cl-cod" maxlength="4" autocomplete="off" placeholder="ABCD" aria-label="Código del equipo"><button class="btn-at" type="submit">Unirme</button></div></form>
      <p class="ma-msg mal" id="cl-unir-msg" hidden></p><p class="cl-o">o</p><button type="button" class="btn-ruta" id="cl-solo">Hacerla solo (se guarda en tu cuenta)</button></div>`;
    $('#cl-unir').addEventListener('submit', async e => { e.preventDefault(); try { cuadro(cont, await unirseCodigo($('#cl-cod').value, A.tarea), A); } catch (er) { const m = $('#cl-unir-msg'); m.textContent = er.message || er; m.hidden = false; } });
    $('#cl-solo').addEventListener('click', () => cuadro(cont, null, A));
  };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
function cuadro(cont, eq, A = CUADRO_MM) {
  const a = TAREAS_DIG[A.tarea], claves = A.filas.flatMap(([f]) => A.columnas.map(([c]) => `${f}_${c}`));
  let S = { celdas: {}, por: {}, entregado: null }, clave = false, pend = new Map(), vuelo = new Map(), pendT = null, existe = false, ultima = '';
  const ref = eq ? doc(db, 'grupos', sesion.grupoId, 'equipos', eq.id, 'atlas', A.id) : doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', A.ind);
  const nInv = A.filas.filter(x => x[3]).length;
  cont.innerHTML = `<div class="ma-barra"><span>${quienTrabaja(a, eq)}</span><span class="ma-estado" id="cu-estado"></span>
      <button type="button" class="btn-ruta" id="cu-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <p class="atlas-ayuda">${A.ayuda} Las filas marcadas <b>🔎 Investiga</b> no vienen en el compendio: búsquenlas en internet${eq ? ', repártanselas entre el equipo' : ''} y anoten de dónde sacaron la información. Se guarda solo${eq ? ' y todos ven al instante lo que escriben los demás' : ''}.</p>
    ${A.ejemplo ? `<div class="cu-ej-aviso"><b>💡 Debajo de cada fila hay un ejemplo</b> resuelto con otro caso: <i>${esc(A.ejemplo.caso)}</i>. Úsenlo para ver qué se pide y cuánto escribir, pero <b>no lo copien</b>: escriban sobre su propia comparación.</div>` : ''}
    <p class="cu-progreso" id="cu-progreso"></p>
    <div class="cu-clave" id="cu-clave" hidden><b>🔑 Su maestro liberó la clave.</b> <button type="button" class="btn-at" id="cu-ver-clave" aria-pressed="false">Comparar con la clave</button></div>
    <div class="cu-tabla">${A.filas.map(([f, t, ayuda, inv]) => `<section class="cu-fila ${inv ? 'cu-inv' : ''}"><h3>${inv ? '<span class="cu-tag">🔎 Investiga</span>' : ''}${esc(t)}<small>${esc(ayuda)}</small></h3>${A.ejemplo && A.ejemplo.celdas[f] ? `<p class="cu-ej"><b>Ejemplo guía</b>${esc(A.ejemplo.celdas[f])}</p>` : ''}
      <div class="cu-celdas">${A.columnas.map(([c, nc], ci) => `<label class="cu-celda cu-${c}"><span>${esc(nc)} <small class="ma-autor" data-autor="${f}_${c}"></small></span><textarea data-k="${f}_${c}" rows="3"></textarea>
        <p class="cu-resp" data-resp="${f}_${c}" hidden><b>${inv ? 'Respuesta de referencia' : 'Según el compendio'}:</b> ${esc(A.respuestas[f][ci])}</p></label>`).join('')}</div>
      ${inv ? `<label class="cu-fuente"><span>📚 Fuente: ¿de dónde lo sacaron? <small class="ma-autor" data-autor="${f}_fuente"></small></span><input data-k="${f}_fuente" type="text" placeholder="Autor o sitio, título y enlace (URL)"></label>` : ''}</section>`).join('')}</div>`;
  const estado = (t, c = '') => { const e = $('#cu-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  const pintar = () => {
    const act = document.activeElement;
    $$('[data-k]', cont).forEach(t => { const v = S.celdas[t.dataset.k] || ''; if (t !== act && t.value !== v) t.value = v; });
    $$('[data-autor]', cont).forEach(s => { const au = eq && S.por[s.dataset.autor]; s.textContent = au ? `✍️ ${au}` : ''; });
    const pal = k => ((S.celdas[k] || '').trim().match(/\S+/g) || []).length;
    const n = claves.filter(k => pal(k) >= MIN_PALABRAS_CELDA).length, inv = A.filas.filter(x => x[3]), fu = inv.filter(([f]) => (S.celdas[`${f}_fuente`] || '').trim()).length;
    $$('[data-k]', cont).forEach(t => { const k = t.dataset.k; if (!k.endsWith('_fuente')) t.classList.toggle('cu-corta', pal(k) > 0 && pal(k) < MIN_PALABRAS_CELDA); });
    $('#cu-progreso').innerHTML = `<b>${n} de ${claves.length}</b> celdas llenas · <b>${fu} de ${inv.length}</b> fuentes <span class="ma-barra-p"><i style="width:${Math.round(100 * n / claves.length)}%"></i></span><small class="cu-regla">Una celda cuenta cuando tiene al menos ${MIN_PALABRAS_CELDA} palabras. Las celdas valen 8 puntos y las ${nInv} fuentes de investigación, 2.</small>`;
  };
  const aplicar = d => { const c = { celdas: { ...(d.celdas || {}) }, por: { ...(d.por || {}) }, entregado: d.entregado || null }; [...vuelo.values(), ...pend.values()].forEach(([r, v]) => { c[r[0]][r[1]] = v; }); return c; };
  const firma = () => eq ? { ultimoAutor: sesion.alumnoId, ultimoPin: sesion.pin, ultimoNombre: sesion.nombre } : { pinVerificado: sesion.pin, nombre: sesion.nombre };
  const flush = async () => {
    clearTimeout(pendT); pendT = null; if (!pend.size) return;
    const lote = [...pend.values()]; pend.forEach((v, k) => vuelo.set(k, v)); pend.clear();
    try {
      if (!eq) {
        await setDoc(ref, { celdas: S.celdas, ...firma(), ultimoCambio: ultima, actualizado: serverTimestamp() }, { merge: true });
      } else {
        if (!existe) { const s0 = await getDoc(ref); if (!s0.exists()) await setDoc(ref, { celdas: {}, por: {}, ...firma(), actualizado: serverTimestamp() }); existe = true; }
        const args = []; lote.forEach(([r, v]) => args.push(new FieldPath(...r), v));
        args.push('ultimoAutor', sesion.alumnoId, 'ultimoPin', sesion.pin, 'ultimoNombre', sesion.nombre, 'ultimoCambio', ultima, 'actualizado', serverTimestamp());
        await updateDoc(ref, ...args);
      }
      lote.forEach(([r]) => vuelo.delete(r.join('|')));
      if (!pend.size) estado(eq ? 'Guardado y compartido con tu equipo ✓' : 'Guardado en tu cuenta ✓', 'ok');
    } catch {
      lote.forEach(([r, v]) => { const k = r.join('|'); vuelo.delete(k); if (!pend.has(k)) pend.set(k, [r, v]); });
      estado('No se pudo guardar. Reintentando…', 'mal'); pendT = setTimeout(flush, 4000);
    }
  };
  $$('[data-k]', cont).forEach(t => t.addEventListener('input', () => {
    if (!abierta(a.id)) return;
    const k = t.dataset.k; S.celdas[k] = t.value; S.por[k] = sesion.nombre;
    const [f, c] = k.split('_'); ultima = `escribe ${A.filas.find(x => x[0] === f)[1].toLowerCase()} (${c === 'fuente' ? 'la fuente' : A.columnas.find(x => x[0] === c)[1]})`;
    pend.set('celdas|' + k, [['celdas', k], t.value]); pend.set('por|' + k, [['por', k], sesion.nombre]);
    estado('Guardando…'); clearTimeout(pendT); pendT = setTimeout(flush, 700); pintar();
  }));
  const subs = []; let repEntrega = () => {};
  estado('Conectando…');
  subs.push(onSnapshot(ref, sn => { existe = sn.exists(); S = aplicar(sn.exists() ? sn.data() : {}); if (!pend.size && !vuelo.size) estado(eq ? 'Sincronizado con tu equipo ✓' : 'Guardado en tu cuenta ✓', 'ok'); pintar(); repEntrega(); }, () => estado('Sin conexión. Revisa tu internet.', 'mal')));
  const verClave = d => { clave = !!((d.claves || {})[A.clave]); $('#cu-clave').hidden = !clave; if (!clave) $$('.cu-resp', cont).forEach(p => { p.hidden = true; }); };
  const onEstado = e => verClave(e.detail || {});
  window.addEventListener('estado-tareas', onEstado);
  getDoc(doc(db, 'grupos', sesion.grupoId)).then(s => verClave(s.exists() ? s.data() : {})).catch(() => {});
  $('#cu-ver-clave').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.textContent = on ? 'Ocultar la clave' : 'Comparar con la clave'; $$('.cu-resp', cont).forEach(p => { p.hidden = !on; }); });
  repEntrega = barraEntrega(cont, a, {
    entregado: () => S.entregado,
    alEntregar: async () => {
      await flush();
      const en = { t: serverTimestamp(), por: sesion.nombre };
      if (eq) { if (!existe) await setDoc(ref, { celdas: {}, por: {}, ...firma(), actualizado: serverTimestamp() }, { merge: true }); await updateDoc(ref, { entregado: en, ...firma(), ultimoCambio: 'entregó la tarea', actualizado: serverTimestamp() }); }
      else await setDoc(ref, { celdas: S.celdas, entregado: en, ...firma(), actualizado: serverTimestamp() }, { merge: true });
      S.entregado = { t: Date.now(), por: sesion.nombre };
    },
  });
  $('#cu-word').addEventListener('click', async () => {
    await flush();
    const D = new DocITES(); await D.cargarLogo();
    D.portada({ kicker: A.kicker, titulo: A.wordTitulo, subtitulo: 'Cuadro comparativo', etiqueta: eq ? `Equipo «${eq.nombre}»` : 'Alumno', personas: eq ? eq.nombres || [] : [sesion.nombre] });
    D.h1('Cuadro comparativo', A.wordIntro);
    const celda = k => { const t = (S.celdas[k] || '').trim(), au = eq && S.por[k]; return { runs: [[t || '(sin escribir)', t ? {} : { i: true, color: '9A9389' }], ...(au ? [[`\n✍ ${au}`, { color: '3F7A4F', tam: 8 }]] : [])] }; };
    const cab = (f, t, inv) => { const fu = (S.celdas[`${f}_fuente`] || '').trim(); return inv ? { runs: [[t, { b: true }], [`\n🔎 Investigación${fu ? ' · Fuente: ' + fu : ' · sin fuente'}`, { color: '6B6358', tam: 8, i: !fu }]], fondo: 'F4EFE4' } : { t, b: true, fondo: 'F4EFE4' }; };
    D.tabla([['Apartado', ...A.columnas.map(c => c[1])], ...A.filas.map(([f, t, , inv]) => [cab(f, t, inv), ...A.columnas.map(([c]) => celda(`${f}_${c}`))])], { anchos: [1700, ...A.columnas.map(() => Math.floor(7660 / A.columnas.length))] });
    if (clave) {
      D.h1('Comparación con la clave', 'La clave que liberó el maestro (del compendio y, en las filas de investigación, respuestas de referencia), para revisar lo que escribimos.');
      D.tabla([['Apartado', ...A.columnas.map(c => c[1])], ...A.filas.map(([f, t]) => [{ t, b: true, fondo: 'F4EFE4' }, ...A.respuestas[f]])], { anchos: [1700, ...A.columnas.map(() => Math.floor(7660 / A.columnas.length))] });
    }
    D.descargar(`${A.archivo}_${slug(eq ? 'equipo ' + eq.nombre : sesion.nombre)}`);
  });
  pintar();
  const salir = () => flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { subs.forEach(u => u()); window.removeEventListener('estado-tareas', onEstado); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('beforeunload', salir); flush(); };
}

// ======================================================= 2. ¿APORTÓ O LLEGÓ? (práctica)
function actAporto(cont) {
  const NIVELES = [
    { id: 'basico', n: 'Básico', ico: '🌱', preg: 10, desc: '10 ingredientes conocidos para calentar.', pool: x => x.niv === 1 },
    { id: 'intermedio', n: 'Intermedio', ico: '🔥', preg: 20, desc: '20 ingredientes, con algunas trampas.', pool: x => x.niv <= 2 },
    { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: '20 con muchas trampas y, si llegó, ¿de qué continente es originario?', pool: () => true },
  ];
  const SEG = 10, NC = Object.fromEntries(CONTINENTES);
  let reto = lsGet('clase_aporto_reto') === '1', N = null, items = [], i = 0, bien = 0, contB = 0, contT = 0, pts = 0, racha = 0, mejorRacha = 0, fallos = [], reloj = null, t0 = 0;
  const parar = () => { clearInterval(reloj); reloj = null; };
  detener = parar;
  const mejor = id => lsGet('clase_aporto_mejor_' + id) || '—';
  const origenHTML = x => `<p class="ap-orig">📍 <b>Origen:</b> ${esc(x.origen)}</p>${x.r === 'l' ? `<p class="ap-orig">⛵ <b>Llegó a México:</b> ${esc(x.llego)}</p>` : ''}<p class="ap-dato">${esc(x.dato)}</p>`;
  const elegir = nv => {
    const pool = barajar(INGREDIENTES.filter(nv.pool));
    if (nv.id === 'basico') return pool.slice(0, nv.preg);
    const dif = nv.id === 'experto' ? 3 : 2, duros = pool.filter(x => x.niv === dif), resto = pool.filter(x => x.niv !== dif);
    const k = Math.min(duros.length, Math.round(nv.preg * (nv.id === 'experto' ? 0.5 : 0.6)));
    return barajar([...duros.slice(0, k), ...resto.slice(0, nv.preg - k)]);
  };
  const inicio = () => {
    parar();
    cont.innerHTML = `<p class="atlas-ayuda">¿Este ingrediente <b>ya estaba en México antes de 1521</b> o <b>llegó después</b>, con la conquista y el comercio? Al responder verás de dónde es originario: aprovecha para estudiar. Hay ${INGREDIENTES.length} ingredientes.</p>
      <div class="ap-niveles">${NIVELES.map(nv => `<button type="button" class="ap-nivel" data-n="${nv.id}"><span>${nv.ico}</span><b>${nv.n}</b><small>${esc(nv.desc)}</small><em>Tu mejor marca: ${mejor(nv.id)}</em></button>`).join('')}</div>
      <label class="ap-reto"><input type="checkbox" id="ap-reto" ${reto ? 'checked' : ''}> ⏱ <b>Modo reto:</b> ${SEG} segundos por pregunta; respondiendo rápido ganas más puntos y sumas racha.</label>
      <button type="button" class="btn-ruta" id="ap-estudiar">📚 Estudiar la tabla de ingredientes</button>`;
    $('#ap-reto').addEventListener('change', e => { reto = e.target.checked; lsSet('clase_aporto_reto', reto ? '1' : '0'); });
    $$('.ap-nivel', cont).forEach(b => b.addEventListener('click', () => { N = NIVELES.find(x => x.id === b.dataset.n); nueva(); }));
    $('#ap-estudiar').addEventListener('click', estudiar);
  };
  const nueva = () => { items = elegir(N); i = 0; bien = 0; contB = 0; contT = 0; pts = 0; racha = 0; mejorRacha = 0; fallos = [];
    reportarJuego({ estado: 'jugando', nivel: N.n, nivelId: N.id, i: 0, n: items.length, bien: 0, malos: 0, pts: 0, reto }); pregunta(); };
  const marcador = () => `<div class="ap-marcador"><span>${N.ico} ${N.n} · ${i + 1} de ${items.length}</span><span>✅ ${bien}${N.id === 'experto' ? ` · 🌍 ${contB}/${contT}` : ''}</span>${reto ? `<span>⭐ ${pts} pts · 🔥 racha ${racha}</span>` : ''}</div>`;
  const pregunta = () => {
    parar();
    if (i >= items.length) return fin();
    const x = items[i];
    cont.innerHTML = `${marcador()}${reto ? '<div class="ap-tiempo"><i id="ap-t"></i></div>' : ''}
      <div class="ap-carta"><span class="ap-emo">${x.e}</span><b>${esc(x.n)}</b></div>
      <div class="ap-botones"><button type="button" class="ap-bot ap-a" data-r="a">🇲🇽 Ya estaba en México antes de 1521</button><button type="button" class="ap-bot ap-l" data-r="l">⛵ Llegó a México desde 1521</button></div>
      <div id="ap-fb" aria-live="polite"></div>`;
    $$('.ap-bot', cont).forEach(b => b.addEventListener('click', () => responder(b.dataset.r)));
    if (reto) { t0 = Date.now(); reloj = setInterval(() => { const q = Math.max(0, SEG - (Date.now() - t0) / 1000), b = $('#ap-t'); if (b) b.style.width = (100 * q / SEG) + '%'; if (q <= 0) { parar(); responder(null); } }, 100); }
  };
  const quedan = () => reto ? Math.max(0, SEG - (Date.now() - t0) / 1000) : 0;
  const responder = r => {
    const q = quedan(); parar();
    const x = items[i], ok = r === x.r;
    $$('.ap-bot', cont).forEach(b => { b.disabled = true; if (b.dataset.r === x.r) b.classList.add('ok'); else if (b.dataset.r === r) b.classList.add('mal'); });
    if (ok) { bien++; racha++; mejorRacha = Math.max(mejorRacha, racha); if (reto) pts += 100 + Math.round(10 * q); } else { racha = 0; fallos.push(x); const lbl = z => z === 'a' ? 'Ya estaba en México antes de 1521' : 'Llegó a México desde 1521'; registrarFallo(x, null, { r: lbl(x.r), e: r === null ? 'Se le acabó el tiempo' : lbl(r) }); }
    anotar(db, sesion, { id: 'juego-' + JUEGO, nombre: 'Juego · ' + (JUEGO_NOMBRE || JUEGO) }, { t: textoItem(x), r: x.r, e: r, x: x.x }, ok);
    reportarJuego({ estado: 'jugando', i: i + 1, bien, malos: i + 1 - bien, pts });
    const tit = r === null ? `⏱ Se acabó el tiempo: ${esc(x.n)} ${x.r === 'a' ? 'ya estaba en México' : 'llegó desde 1521'}.` : ok ? '¡Correcto!' : `No: ${esc(x.n)} ${x.r === 'a' ? 'ya estaba en México antes de 1521' : 'llegó a México desde 1521'}.`;
    // experto: si llegó y acertó, ¿de qué continente es originario?
    if (ok && x.r === 'l' && N.id === 'experto') {
      $('#ap-fb').innerHTML = `<div class="aviso ok"><strong>${tit}</strong> Ahora, ¿de qué continente es originario?</div>
        <div class="ap-conts">${CONTINENTES.map(([k, n]) => `<button type="button" class="ap-bot ap-c" data-c="${k}">${n}</button>`).join('')}</div>`;
      $$('.ap-c', cont).forEach(b => b.addEventListener('click', () => {
        const bueno = x.cont.includes(b.dataset.c); contT++; if (bueno) { contB++; if (reto) pts += 50; } else if (!fallos.includes(x)) fallos.push(x);
        $$('.ap-c', cont).forEach(c => { c.disabled = true; if (x.cont.includes(c.dataset.c)) c.classList.add('ok'); else if (c === b) c.classList.add('mal'); });
        mostrar(`<div class="aviso ${bueno ? 'ok' : 'mal'}"><strong>${bueno ? '¡Exacto!' : `No: es originario de ${x.cont.map(c => NC[c]).join(' / ')}.`}</strong>${origenHTML(x)}</div>`);
      }));
      return;
    }
    mostrar(`<div class="aviso ${ok ? 'ok' : 'mal'}"><strong>${tit}</strong>${origenHTML(x)}</div>`);
  };
  const mostrar = html => {
    const fb = $('#ap-fb'); fb.innerHTML = html + `<button class="btn-at" id="ap-sig" type="button">${i + 1 < items.length ? 'Siguiente →' : 'Ver resultado'}</button>`;
    $('#ap-sig').addEventListener('click', () => { i++; pregunta(); }); $('#ap-sig').focus({ preventScroll: true });
    const mk = cont.querySelector('.ap-marcador'); if (mk) mk.outerHTML = marcador();
  };
  const fin = () => {
    parar();
    const marca = reto ? pts : bien, clave = 'clase_aporto_mejor_' + N.id, previa = Number((lsGet(clave) || '0').split(' ')[0]) || 0, record = marca > previa;
    if (record) lsSet(clave, reto ? `${pts} pts` : `${bien}/${items.length}`);
    reportarJuego({ estado: 'termino', i: items.length, n: items.length, bien, malos: items.length - bien, pts, reto, nivel: N.n, nivelId: N.id, rondas: increment(1), [`mejor_${N.id}`]: lsGet(clave) || '', ...hoyDe(reto ? pts : bien * 100, { bien, n: items.length, nivel: N.n, reto }) });
    cont.innerHTML = `<div class="resumen"><h3>${N.ico} ${N.n}: ${bien} de ${items.length}</h3>
      <p>${N.id === 'experto' ? `Continentes acertados: ${contB} de ${contT}. ` : ''}${reto ? `⭐ <b>${pts} puntos</b> · mejor racha: ${mejorRacha}. ` : ''}${record ? '🏅 ¡Nueva mejor marca!' : ''}</p>
      <p>${!fallos.length ? '¡Ronda perfecta! Ya dominas este nivel.' : 'Estudia los que fallaste:'}</p>
      ${fallos.length ? `<ul class="ap-fallos">${fallos.map(x => `<li>${x.e} <b>${esc(x.n)}</b>: ${x.r === 'a' ? 'ya estaba en México antes de 1521' : 'llegó a México desde 1521'}.${origenHTML(x)}</li>`).join('')}</ul>` : ''}
      <div class="ap-fin-bot"><button class="btn-at" id="ap-otra" type="button">Otra ronda</button><button class="btn-ruta" id="ap-niv" type="button">Cambiar de nivel</button><button class="btn-ruta" id="ap-est" type="button">📚 Estudiar la tabla</button></div></div>`;
    $('#ap-otra').addEventListener('click', nueva); $('#ap-niv').addEventListener('click', inicio); $('#ap-est').addEventListener('click', estudiar);
  };
  // ---- tabla para estudiar, con filtros y buscador
  const estudiar = () => {
    parar(); reportarJuego({ estado: 'estudiando' });
    const F = [['todos', 'Todos'], ['a', '🇲🇽 Ya estaban'], ...CONTINENTES.map(([k, n]) => ['c:' + k, `⛵ De ${n}`])];
    let f = 'todos', qq = '';
    cont.innerHTML = `<button type="button" class="ma-link" id="ap-volver">← Volver al juego</button>
      <p class="atlas-ayuda">Los ${INGREDIENTES.length} ingredientes del juego: de dónde es originario cada uno y cómo llegó a México. Estúdialos y vuelve a jugar.</p>
      <div class="atlas-zoom" id="ap-filtros">${F.map(([k, n]) => `<button type="button" class="chip-at" data-f="${k}" aria-pressed="${k === f}">${n}</button>`).join('')}</div>
      <input id="ap-buscar" class="ap-buscar" type="search" placeholder="Buscar un ingrediente…" aria-label="Buscar un ingrediente">
      <p class="ap-cuenta" id="ap-cuenta"></p><div class="ap-tabla" id="ap-tabla"></div>`;
    const sin = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const pintar = () => {
      const xs = INGREDIENTES.filter(x => (f === 'todos' || (f === 'a' ? x.r === 'a' : x.r === 'l' && x.cont[0] === f.slice(2))) && (!qq || sin(x.n).includes(sin(qq)))).sort((a, b) => a.r.localeCompare(b.r) || a.n.localeCompare(b.n, 'es'));
      $('#ap-cuenta').textContent = `${xs.length} ingrediente${xs.length === 1 ? '' : 's'}`;
      $('#ap-tabla').innerHTML = xs.map(x => `<div class="ap-fila ap-${x.r}"><span class="ap-fe">${x.e}</span><div><b>${esc(x.n)}</b> <small class="ap-tag">${x.r === 'a' ? '🇲🇽 Ya estaba' : `⛵ Llegó · ${x.cont.map(c => NC[c]).join(' / ')}`}</small>${origenHTML(x)}</div></div>`).join('') || '<p class="atlas-ayuda">No hay ingredientes con ese nombre.</p>';
    };
    $$('#ap-filtros .chip-at').forEach(b => b.addEventListener('click', () => { f = b.dataset.f; $$('#ap-filtros .chip-at').forEach(x => x.setAttribute('aria-pressed', String(x === b))); pintar(); }));
    $('#ap-buscar').addEventListener('input', e => { qq = e.target.value.trim(); pintar(); });
    $('#ap-volver').addEventListener('click', inicio);
    pintar(); window.scrollTo({ top: 0 });
  };
  inicio();
}

// ======================================================= 3. DESARMA EL PLATILLO (individual, en la cuenta)
function actDesarma(cont) {
  if (!sesion) { formAcceso(cont, () => actDesarma(cont), 'Entra con tu nombre y PIN: esta tarea se guarda en tu cuenta'); return; }
  escucharGrupo();
  const a = TAREAS_DIG.desarma, ref = doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-desarma');
  const local = `clase_miplatillo_${sesion.grupoId}_${sesion.alumnoId}`;
  let M = normDesarma({}), entregado = null, timer = null, rep = () => {};
  try { M = normDesarma(JSON.parse(lsGet(local) || 'null') || {}); } catch { /* */ }
  cont.innerHTML = `<p class="atlas-ayuda">La cocina mexicana no es «prehispánica» ni «española»: es <b>mestiza</b>. <b>1.</b> Practica con los platillos de ejemplo. <b>2.</b> Investiga un platillo nuevo: esa es la tarea que se califica. <b>3.</b> Aparte, arma la ficha del platillo de tu proyecto con la misma estructura.</p>
    <h3 class="de-paso">1 · Practica <small>no lleva calificación</small></h3>
    <div class="atlas-zoom" id="de-platos">${PLATILLOS.map((p, i) => `<button type="button" class="chip-at" data-p="${p.id}" aria-pressed="${i === 0}">${p.emoji} ${esc(p.nombre)}</button>`).join('')}</div>
    <div id="de-juego"></div>
    <div class="ma-barra de-barra"><span>👤 <b>${esc(sesion.nombre)}</b></span><span class="ma-estado" id="de-estado"></span></div>
    ${fichaDesarmaHTML('fh', '2 · La tarea: investiga un platillo nuevo', 'Elige un platillo mexicano <b>distinto</b> al de tu proyecto y a los de la práctica (pregúntale a tu maestro si tienes duda). Investígalo en internet y anota tus fuentes. <b>Esta es la que se califica.</b>', 'Ejemplo: pozole, tamales colados, chiles rellenos…', true)}
    ${fichaDesarmaHTML('pr', '3 · Para tu proyecto: el platillo de «Mi Plato, Mi Historia»', 'Es la pregunta 14 de tu proyecto: <i>¿qué parte de mi platillo es herencia prehispánica y qué parte fue adoptada tras la conquista?</i> Hazla con la misma estructura y descárgala en Word para agregarla a tu proyecto. <b>No cuenta para la tarea de hoy.</b>', 'El platillo de tu proyecto', false)}`;
  const estado = (t, c = 'ok') => { const e = $('#de-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  const subir = async () => { clearTimeout(timer); timer = null; try { await setDoc(ref, { datos: M, pinVerificado: sesion.pin, nombre: sesion.nombre, actualizado: serverTimestamp() }, { merge: true }); estado('Guardado en tu cuenta ✓'); } catch { estado('Guardado solo en este dispositivo (no se pudo subir).', 'mal'); } };
  // la ficha calificada se congela cuando el maestro cierra la tarea; la del proyecto siempre se puede editar
  const guardar = k => { if (k === 'ficha' && !abierta(a.id)) return false; M._t = Date.now(); lsSet(local, JSON.stringify(M)); estado('Guardando…', ''); clearTimeout(timer); timer = setTimeout(subir, 1000); return true; };
  const fichas = { ficha: conectarFichaDesarma($('#de-fh'), () => M.ficha, () => guardar('ficha'), 'ficha'), proyecto: conectarFichaDesarma($('#de-pr'), () => M.proyecto, () => guardar('proyecto'), 'proyecto') };
  getDoc(ref).then(s => {
    if (!s.exists()) return; const d = s.data(); entregado = d.entregado || null; rep();
    if (d.datos && (d.datos._t || 0) > (M._t || 0)) { M = normDesarma(d.datos); fichas.ficha.cargar(); fichas.proyecto.cargar(); }
    estado('Guardado en tu cuenta ✓');
  }).catch(() => {});
  // ---- práctica con platillos de ejemplo
  const juego = id => {
    const p = PLATILLOS.find(x => x.id === id), resp = {}, orden = barajar(p.ing);
    $$('#de-platos .chip-at').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === id)));
    $('#de-juego').innerHTML = `<div class="de-plato"><h3>${p.emoji} ${esc(p.nombre)} <small class="cl-tag">práctica</small></h3><p>${esc(p.intro)}</p>
      <ul class="de-ings">${orden.map(([n], i) => `<li data-i="${i}"><span>${esc(n)}</span><div><button type="button" data-v="n">🌎 De América</button><button type="button" data-v="l">⛵ Llegó después</button></div></li>`).join('')}</ul>
      <button type="button" class="btn-at" id="de-revisar">Revisar</button><div id="de-res" aria-live="polite"></div></div>`;
    $$('#de-juego .de-ings li').forEach(li => li.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { resp[li.dataset.i] = b.dataset.v; li.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); li.classList.remove('ok', 'mal'); })));
    $('#de-revisar').addEventListener('click', () => {
      let bien = 0, sin = 0;
      orden.forEach(([, v], i) => { const li = $(`#de-juego .de-ings li[data-i="${i}"]`); if (!resp[i]) { sin++; return; } const ok = resp[i] === v; if (ok) bien++; li.classList.toggle('ok', ok); li.classList.toggle('mal', !ok); });
      const am = orden.filter(([, v]) => v === 'n').map(([n]) => n), ll = orden.filter(([, v]) => v === 'l').map(([n]) => n);
      $('#de-res').innerHTML = sin ? `<p class="ma-msg mal">Te faltan ${sin} ingrediente${sin === 1 ? '' : 's'} por clasificar.</p>`
        : `<div class="aviso ${bien === orden.length ? 'ok' : 'mal'}"><strong>${bien} de ${orden.length} correctas.</strong> ${bien === orden.length ? '¡Perfecto!' : 'Los marcados en rojo están en la otra columna.'}<br>
          <b>🌎 De América (${am.length}):</b> ${esc(am.join(', '))}.<br><b>⛵ Llegaron después de 1521 (${ll.length}):</b> ${esc(ll.join(', '))}.<br>
          ${esc(p.nombre)} es mestizo: ${Math.round(100 * am.length / orden.length)} % de sus ingredientes son americanos y ${Math.round(100 * ll.length / orden.length)} % llegaron después.</div>`;
    });
  };
  $$('#de-platos .chip-at').forEach(b => b.addEventListener('click', () => juego(b.dataset.p)));
  juego(PLATILLOS[0].id);
  rep = barraEntrega($('#de-fh'), a, {
    entregado: () => entregado,
    alEntregar: async () => {
      if (!(M.ficha.nombre || '').trim() || !(M.ficha.ingredientes || []).length) throw new Error('Escribe el nombre del platillo que investigaste y al menos un ingrediente.');
      await subir(); await setDoc(ref, { entregado: { t: serverTimestamp(), por: sesion.nombre }, pinVerificado: sesion.pin, nombre: sesion.nombre }, { merge: true }); entregado = { t: Date.now() };
    },
  });
  $$('[data-de-word]', cont).forEach(b => b.addEventListener('click', () => wordDesarma(b.dataset.deWord === 'fh' ? M.ficha : M.proyecto, b.dataset.deWord === 'fh')));
  const salir = () => { if (timer) subir(); };
  window.addEventListener('beforeunload', salir);
  detener = () => { window.removeEventListener('beforeunload', salir); window.removeEventListener('estado-tareas', rep); salir(); };
}
// ---- Ficha de un platillo (la de la tarea y la del proyecto usan la misma)
const DE_ING = [['n', '🌎 De América'], ['l', '⛵ Llegó después'], ['x', '❓ No sé']];
const DE_TEC = [['n', '🌎 Prehispánica'], ['l', '⛵ Llegó con los europeos'], ['x', '❓ No sé']];
const DE_DE = [['europa', 'Europa'], ['asia', 'Asia'], ['africa', 'África'], ['otro', 'Otro / no sé']];
const DE_COLOR = { america: '#3F9A55', europa: '#2E6FA8', asia: '#B5486E', africa: '#E07B39', otro: '#8E5BA8', sin: '#C9C0B2' };
const DE_NOM = { america: 'América', europa: 'Europa', asia: 'Asia', africa: 'África', otro: 'Otro o sin saber de dónde', sin: 'Sin clasificar' };
const DE_PREG = [
  ['q1', '¿Qué parte de este platillo es herencia prehispánica?', 'Los ingredientes y las técnicas que ya existían antes de 1521…'],
  ['q2', '¿Qué se adoptó después de la conquista y de dónde llegó?', 'Por ejemplo: el cerdo y la manteca llegaron de Europa; la canela, de Asia…'],
  ['q3', '¿Por qué decimos que es un platillo mestizo?', 'Explica con tus palabras cómo se mezclaron las dos tradiciones…'],
];
const fichaVacia = () => ({ nombre: '', region: '', historia: '', ingredientes: [], tecnicas: [], q1: '', q2: '', q3: '', fuentes: '' });
// antes solo había el platillo del proyecto ({nombre, ingredientes, reflexion}): pasa a la ficha del proyecto
function normDesarma(d) {
  d = d || {};
  if (!d.ficha && !d.proyecto && (d.nombre || (d.ingredientes || []).length || d.reflexion)) return { ficha: fichaVacia(), proyecto: { ...fichaVacia(), nombre: d.nombre || '', ingredientes: d.ingredientes || [], q1: d.reflexion || '' }, _t: d._t || 0 };
  return { ficha: { ...fichaVacia(), ...(d.ficha || {}) }, proyecto: { ...fichaVacia(), ...(d.proyecto || {}) }, _t: d._t || 0 };
}
const origenDe = x => x.o === 'n' ? 'america' : x.o === 'l' ? (x.de || 'otro') : 'sin';
function fichaDesarmaHTML(p, titulo, ayuda, ejemplo, calificada) {
  return `<section class="de-mio ${calificada ? 'de-cal' : 'de-proy'}" id="de-${p}"><h3 class="de-paso">${titulo}</h3><p class="atlas-ayuda">${ayuda}</p>
    <div class="de-acc"><button type="button" class="btn-ruta" data-de-word="${p}">⬇ Descargar en Word</button></div>
    ${calificada ? '<div data-entrega></div>' : ''}
    <h4 class="de-sub">📋 Ficha del platillo</h4>
    <div class="de-campos"><label>Nombre del platillo<input data-f="nombre" placeholder="${esc(ejemplo)}"></label><label>Estado o región de donde es<input data-f="region" placeholder="Ejemplo: Campeche, Puebla, Oaxaca…"></label></div>
    <label class="de-lbl">Su historia: ¿dónde y cómo surgió?<textarea data-f="historia" rows="3" placeholder="Cuenta en pocas líneas su origen…"></textarea></label>
    <h4 class="de-sub">🧺 Ingredientes</h4>
    <label class="de-lbl">Sus ingredientes principales, uno por renglón<textarea data-lista="ingredientes" rows="5" placeholder="Maíz\nCerdo\nChile\nCebolla…"></textarea></label>
    <p class="de-hint">Clasifica cada uno. Si llegó después de 1521, elige también de dónde llegó.</p>
    <ul class="de-ings de-mios" data-clas="ingredientes"></ul>
    <div class="de-graf" data-graf></div>
    <h4 class="de-sub">🔥 Técnicas</h4>
    <label class="de-lbl">¿Cómo se prepara? Las técnicas, una por renglón<textarea data-lista="tecnicas" rows="3" placeholder="Nixtamalizar\nCocer en el pib\nFreír en manteca…"></textarea></label>
    <p class="de-hint">Prehispánicas: nixtamalizar, cocer en comal, al vapor o en el pib, moler en metate. Llegaron con los europeos: freír en manteca o aceite, hornear, guisar con vino.</p>
    <ul class="de-ings de-mios" data-clas="tecnicas"></ul>
    <h4 class="de-sub">💭 Conclusión</h4>
    ${DE_PREG.map(([k, t, ph]) => `<label class="de-lbl">${t}<textarea data-f="${k}" rows="3" placeholder="${esc(ph)}"></textarea><small class="de-pal" data-pal="${k}"></small></label>`).join('')}
    <h4 class="de-sub">📚 Fuentes</h4>
    <label class="de-lbl">¿De dónde sacaste la información? (autor o sitio, título y enlace)<textarea data-f="fuentes" rows="3" placeholder="Autor, A. (año). Título. Sitio. URL"></textarea></label></section>`;
}
function conectarFichaDesarma(sec, F, guardar, tipo) {
  const pintarPal = () => DE_PREG.forEach(([k]) => { const n = palabras(F()[k]); const s = $(`[data-pal="${k}"]`, sec); if (s) s.textContent = `${n} palabra${n === 1 ? '' : 's'}${tipo === 'ficha' ? (n >= 25 ? ' ✓' : ' · escribe al menos 25') : ''}`; });
  const grafica = () => {
    const ings = F().ingredientes || [], g = $('[data-graf]', sec);
    if (!ings.length) { g.innerHTML = ''; return; }
    const cuenta = {}; ings.forEach(x => { const k = origenDe(x); cuenta[k] = (cuenta[k] || 0) + 1; });
    const ks = Object.keys(DE_COLOR).filter(k => cuenta[k]), am = Math.round(100 * (cuenta.america || 0) / ings.length);
    g.innerHTML = `<p><b>¿De dónde vienen sus ingredientes?</b> ${am} % de América y ${Math.round(100 * ings.filter(x => x.o === 'l').length / ings.length)} % llegaron después.</p>
      <div class="de-barra-o">${ks.map(k => `<i style="flex:${cuenta[k]};background:${DE_COLOR[k]}" title="${DE_NOM[k]}: ${cuenta[k]}"></i>`).join('')}</div>
      <p class="de-ley">${ks.map(k => `<span><i style="background:${DE_COLOR[k]}"></i>${DE_NOM[k]} (${cuenta[k]})</span>`).join('')}</p>`;
  };
  const clasif = lista => {
    const ul = $(`[data-clas="${lista}"]`, sec), xs = F()[lista] || [], OPC = lista === 'ingredientes' ? DE_ING : DE_TEC;
    ul.innerHTML = xs.map((x, i) => `<li><span>${esc(x.n)}</span><div>${OPC.map(([v, t]) => `<button type="button" data-i="${i}" data-v="${v}" aria-pressed="${x.o === v}">${t}</button>`).join('')}</div>
      ${lista === 'ingredientes' && x.o === 'l' ? `<div class="de-de"><small>¿De dónde llegó?</small>${DE_DE.map(([v, t]) => `<button type="button" data-i="${i}" data-de="${v}" aria-pressed="${x.de === v}">${t}</button>`).join('')}</div>` : ''}</li>`).join('');
    $$('button[data-v]', ul).forEach(b => b.addEventListener('click', () => { const x = F()[lista][+b.dataset.i]; const antes = x.o; x.o = b.dataset.v; if (x.o !== 'l') delete x.de; if (!guardar()) { x.o = antes; return; } clasif(lista); grafica(); }));
    $$('button[data-de]', ul).forEach(b => b.addEventListener('click', () => { const x = F()[lista][+b.dataset.i]; const antes = x.de; x.de = b.dataset.de; if (!guardar()) { x.de = antes; return; } clasif(lista); grafica(); }));
  };
  $$('[data-f]', sec).forEach(i => i.addEventListener('input', () => { F()[i.dataset.f] = i.value; guardar(); if (i.dataset.f.startsWith('q')) pintarPal(); }));
  $$('[data-lista]', sec).forEach(t => t.addEventListener('input', () => {
    const k = t.dataset.lista, viejos = Object.fromEntries((F()[k] || []).map(x => [x.n.toLowerCase(), x]));
    F()[k] = t.value.split('\n').map(x => x.trim()).filter(Boolean).map(n => { const v = viejos[n.toLowerCase()]; return v ? { ...v, n } : { n, o: '' }; });
    guardar(); clasif(k); if (k === 'ingredientes') grafica();
  }));
  const cargar = () => {
    $$('[data-f]', sec).forEach(i => { i.value = F()[i.dataset.f] || ''; });
    $$('[data-lista]', sec).forEach(t => { t.value = (F()[t.dataset.lista] || []).map(x => x.n).join('\n'); });
    clasif('ingredientes'); clasif('tecnicas'); grafica(); pintarPal();
  };
  cargar();
  return { cargar };
}
// gráfica de barras de los orígenes, como imagen para el Word
async function graficaDesarmaPNG(ings) {
  const cuenta = {}; ings.forEach(x => { const k = origenDe(x); cuenta[k] = (cuenta[k] || 0) + 1; });
  const ks = Object.keys(DE_COLOR).filter(k => cuenta[k]), W = 1600, fila = 90, H = 60 + ks.length * fila;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
  const max = Math.max(...ks.map(k => cuenta[k])), x0 = 420, ancho = W - x0 - 160;
  ks.forEach((k, i) => {
    const y = 30 + i * fila;
    c.fillStyle = '#1C1B19'; c.font = 'bold 40px Arial'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillText(DE_NOM[k].replace(' o sin saber de dónde', ''), x0 - 24, y + fila / 2 - 8);
    c.fillStyle = DE_COLOR[k]; c.fillRect(x0, y + 8, Math.max(8, ancho * cuenta[k] / max), fila - 32);
    c.fillStyle = '#1C1B19'; c.textAlign = 'left'; c.fillText(`${cuenta[k]} (${Math.round(100 * cuenta[k] / ings.length)} %)`, x0 + ancho * cuenta[k] / max + 18, y + fila / 2 - 8);
  });
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), W, H };
}
async function wordDesarma(F, calificada) {
  if (!(F.nombre || '').trim() || !(F.ingredientes || []).length) { alert('Escribe el nombre del platillo y al menos un ingrediente.'); return; }
  const D = new DocITES(); await D.cargarLogo();
  D.portada({ kicker: calificada ? 'Tema 3.2 · Tarea: Desarma el platillo' : 'Proyecto «Mi Plato, Mi Historia» · Pregunta 14', titulo: F.nombre.trim(), subtitulo: '¿Qué parte es herencia prehispánica y qué parte fue adoptada tras la conquista?', etiqueta: 'Alumno', personas: [sesion.nombre] });
  D.h1('Ficha del platillo');
  D.ficha([['Platillo', F.nombre], ['Estado o región', F.region], ['Historia', F.historia]]);
  const ings = F.ingredientes, nom = { n: 'De América (prehispánico)', l: 'Llegó después de 1521', x: 'Por investigar', '': 'Sin clasificar' }, fondo = { n: 'E3F1E6', l: 'DCE7F3', x: 'F1F1F1', '': 'FFFFFF' };
  D.h1('Ingredientes', `${ings.filter(x => x.o === 'n').length} de América · ${ings.filter(x => x.o === 'l').length} llegaron después de 1521 · ${ings.filter(x => !x.o || x.o === 'x').length} por investigar`);
  D.tabla([['Ingrediente', 'Origen', '¿De dónde llegó?'], ...ings.map(x => [{ t: x.n, b: true }, { t: nom[x.o || ''], fondo: fondo[x.o || ''] }, x.o === 'l' ? DE_NOM[x.de || 'otro'] : x.o === 'n' ? 'América' : '—'])], { anchos: [3120, 3120, 3120], cebra: false });
  try { const g = await graficaDesarmaPNG(ings); D.h2('¿De dónde vienen sus ingredientes?'); D.imagen(g.bytes, g.W, g.H, 14); } catch { /* sin gráfica */ }
  const tecs = F.tecnicas || [], nomT = { n: 'Prehispánica', l: 'Llegó con los europeos', x: 'Por investigar', '': 'Sin clasificar' };
  D.h1('Técnicas');
  if (tecs.length) D.tabla([['Técnica', 'Origen'], ...tecs.map(x => [{ t: x.n, b: true }, { t: nomT[x.o || ''], fondo: fondo[x.o || ''] }])], { anchos: [4680, 4680], cebra: false }); else D.texto('');
  D.h1('Conclusión');
  DE_PREG.forEach(([k, t]) => { D.h2(t); D.texto(F[k]); });
  D.h1('Fuentes consultadas'); D.texto(F.fuentes);
  D.descargar(`${calificada ? 'Desarma_el_platillo' : 'Mi_platillo_pregunta14'}_${slug(F.nombre)}_${slug(sesion.nombre)}`);
}

// ======================================================= JUEGOS DE PRÁCTICA del 3.2 (segunda parte)
// Motor común: niveles, modo reto con reloj, mejor marca, repaso de fallos y tabla para estudiar.
function juegoPreguntas(cont, C) {
  const SEG = C.seg || 15;
  let reto = lsGet('clase_' + C.clave + '_reto') === '1', N = null, items = [], i = 0, bien = 0, pts = 0, racha = 0, mejorRacha = 0, fallos = [], reloj = null, t0 = 0, malos = 0;
  const parar = () => { clearInterval(reloj); reloj = null; };
  detener = parar;
  const mejor = id => lsGet(`clase_${C.clave}_mejor_${id}`) || '—';
  const inicio = () => {
    parar();
    cont.innerHTML = `<p class="atlas-ayuda">${C.intro}</p>
      <div class="ap-niveles">${C.niveles.map(nv => `<button type="button" class="ap-nivel" data-n="${nv.id}"><span>${nv.ico}</span><b>${nv.n}</b><small>${esc(nv.desc)}</small><em>Tu mejor marca: ${mejor(nv.id)}</em></button>`).join('')}</div>
      <label class="ap-reto"><input type="checkbox" id="ap-reto" ${reto ? 'checked' : ''}> ⏱ <b>Modo reto:</b> ${SEG} segundos por pregunta; respondiendo rápido ganas más puntos y sumas racha.</label>
      <button type="button" class="btn-ruta" id="ap-estudiar">📚 ${esc(C.estudiar.boton)}</button>`;
    $('#ap-reto').addEventListener('change', e => { reto = e.target.checked; lsSet('clase_' + C.clave + '_reto', reto ? '1' : '0'); });
    $$('.ap-nivel', cont).forEach(b => b.addEventListener('click', () => { N = C.niveles.find(x => x.id === b.dataset.n); nueva(); }));
    $('#ap-estudiar').addEventListener('click', estudiar);
    reportarJuego({ estado: 'menu' });
  };
  const nueva = () => { items = barajar(C.items.filter(N.filtro)).slice(0, N.preg); i = 0; bien = 0; pts = 0; racha = 0; mejorRacha = 0; fallos = []; malos = 0;
    reportarJuego({ estado: 'jugando', nivel: N.n, nivelId: N.id, i: 0, n: C.termina ? 0 : items.length, bien: 0, malos: 0, pts: 0, reto }); pregunta(); };
  const marcador = () => `${C.cabecera ? C.cabecera(bien, malos) : ''}<div class="ap-marcador"><span>${N.ico} ${N.n} · ${C.termina ? `pregunta ${i + 1}` : `${Math.min(i + 1, items.length)} de ${items.length}`}</span><span>✅ ${bien}</span>${reto ? `<span>⭐ ${pts} pts · 🔥 racha ${racha}</span>` : ''}</div>`;
  const terminado = () => i >= items.length || (C.termina && C.termina(bien, malos));
  const pregunta = () => {
    parar();
    if (terminado()) return fin();
    const x = items[i], P = C.preparar(x);
    cont.innerHTML = `<div id="ap-mk">${marcador()}</div>${reto ? '<div class="ap-tiempo"><i id="ap-t"></i></div>' : ''}
      <div class="ap-carta jp-carta">${P.carta}</div>
      <div class="jp-opciones ${P.clase || ''}">${P.opciones.map(o => `<button type="button" class="ap-bot jp-op" data-v="${esc(o.v)}" ${o.style ? `style="${o.style}"` : ''}>${o.t}</button>`).join('')}</div>
      <div id="ap-fb" aria-live="polite"></div>`;
    $$('.jp-op', cont).forEach(b => b.addEventListener('click', () => responder(b.dataset.v, P)));
    if (reto) { t0 = Date.now(); reloj = setInterval(() => { const q = Math.max(0, SEG - (Date.now() - t0) / 1000), b = $('#ap-t'); if (b) b.style.width = (100 * q / SEG) + '%'; if (q <= 0) { parar(); responder(null, P); } }, 100); }
  };
  const responder = (v, P) => {
    const q = reto ? Math.max(0, SEG - (Date.now() - t0) / 1000) : 0; parar();
    const x = items[i], ok = v !== null && P.correctas.includes(v);
    $$('.jp-op', cont).forEach(b => { b.disabled = true; if (P.correctas.includes(b.dataset.v)) b.classList.add('ok'); else if (b.dataset.v === v) b.classList.add('mal'); });
    if (ok) { bien++; racha++; mejorRacha = Math.max(mejorRacha, racha); if (reto) pts += 100 + Math.round(10 * q); } else { malos++; racha = 0; fallos.push(x); registrarFallo(x, P && P.carta, { r: (P && P.correctas || []).map(c => sinHTML(textoOpcion(P, c))).join(' / '), e: v === null ? 'Se le acabó el tiempo' : textoOpcion(P, v) }); }
    anotar(db, sesion, { id: 'juego-' + JUEGO, nombre: 'Juego · ' + (JUEGO_NOMBRE || JUEGO) }, { t: textoItem(x, P && P.carta), r: (P && P.correctas || []).map(c => sinHTML(textoOpcion(P, c))).join(' / '), e: v === null ? 'Se le acabó el tiempo' : textoOpcion(P, v), x: x && x.x }, ok);
    reportarJuego({ estado: 'jugando', i: i + 1, bien, malos, pts });
    const tit = v === null ? '⏱ Se acabó el tiempo.' : ok ? (C.bien ? C.bien(x, bien) : '¡Correcto!') : (C.mal ? C.mal(x, malos) : 'No es esa.');
    $('#ap-fb').innerHTML = `<div class="aviso ${ok ? 'ok' : 'mal'}"><strong>${tit}</strong>${C.explicar(x, ok)}</div><div id="jp-extra"></div><button class="btn-at" id="ap-sig" type="button">${terminado() || i + 1 >= items.length ? 'Ver resultado' : 'Siguiente →'}</button>`;
    if (C.despues) C.despues(x, v, $('#jp-extra'));
    $('#ap-mk').innerHTML = marcador();
    if (C.escena) C.escena(ok, bien, malos);
    $('#ap-sig').addEventListener('click', () => { i++; pregunta(); }); $('#ap-sig').focus({ preventScroll: true });
  };
  const fin = async () => {
    parar();
    if (C.escenaFinal) { const e = C.escenaFinal(bien, malos); if (e) { cont.innerHTML = ''; await e; } }
    const marca = reto ? pts : bien, clave = `clase_${C.clave}_mejor_${N.id}`, previa = Number((lsGet(clave) || '0').split(/[ /]/)[0]) || 0, record = marca > previa;
    if (record) lsSet(clave, reto ? `${pts} pts` : `${bien}/${Math.min(i, items.length)}`);
    reportarJuego({ estado: 'termino', i: Math.min(i, items.length), n: Math.min(i, items.length), bien, malos, pts, reto, nivel: N.n, nivelId: N.id, rondas: increment(1), [`mejor_${N.id}`]: lsGet(clave) || '', ...hoyDe(reto ? pts : bien * 100, { bien, n: Math.min(i, items.length), nivel: N.n, reto }) });
    cont.innerHTML = `<div class="resumen">${C.final ? C.final(bien, malos) : ''}<h3>${N.ico} ${N.n}: ${bien} acierto${bien === 1 ? '' : 's'} de ${Math.min(i, items.length)}</h3>
      <p>${reto ? `⭐ <b>${pts} puntos</b> · mejor racha: ${mejorRacha}. ` : ''}${record ? '🏅 ¡Nueva mejor marca!' : ''}</p>
      <p>${!fallos.length ? '¡Sin errores! Ya dominas este nivel.' : 'Estudia los que fallaste:'}</p>
      ${fallos.length ? `<ul class="ap-fallos">${fallos.map(x => `<li>${C.repaso(x)}</li>`).join('')}</ul>` : ''}
      <div class="ap-fin-bot"><button class="btn-at" id="ap-otra" type="button">Otra ronda</button>${C.niveles.length > 1 ? '<button class="btn-ruta" id="ap-niv" type="button">Cambiar de nivel</button>' : ''}<button class="btn-ruta" id="ap-est" type="button">📚 Estudiar</button></div></div>`;
    $('#ap-otra').addEventListener('click', nueva); const bn = $('#ap-niv'); if (bn) bn.addEventListener('click', inicio); $('#ap-est').addEventListener('click', estudiar);
  };
  const estudiar = () => {
    parar(); reportarJuego({ estado: 'estudiando' });
    const E = C.estudiar; let f = E.filtros[0][0], qq = '';
    cont.innerHTML = `<button type="button" class="ma-link" id="ap-volver">← Volver al juego</button>
      <p class="atlas-ayuda">${E.intro}</p>
      ${E.filtros.length > 1 ? `<div class="atlas-zoom" id="ap-filtros">${E.filtros.map(([k, n]) => `<button type="button" class="chip-at" data-f="${k}" aria-pressed="${k === f}">${n}</button>`).join('')}</div>` : ''}
      <input id="ap-buscar" class="ap-buscar" type="search" placeholder="Buscar…" aria-label="Buscar">
      <p class="ap-cuenta" id="ap-cuenta"></p><div class="ap-tabla ${E.clase || ''}" id="ap-tabla"></div>`;
    const sin = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const pintar = () => {
      const fn = E.filtros.find(x => x[0] === f)[2];
      const xs = C.items.filter(x => fn(x) && (!qq || sin(E.texto(x)).includes(sin(qq))));
      $('#ap-cuenta').textContent = `${xs.length} ${xs.length === 1 ? E.uno : E.varios}`;
      $('#ap-tabla').innerHTML = xs.map(E.fila).join('') || '<p class="atlas-ayuda">No hay resultados.</p>';
    };
    $$('#ap-filtros .chip-at').forEach(b => b.addEventListener('click', () => { f = b.dataset.f; $$('#ap-filtros .chip-at').forEach(x => x.setAttribute('aria-pressed', String(x === b))); pintar(); }));
    $('#ap-buscar').addEventListener('input', e => { qq = e.target.value.trim(); pintar(); });
    $('#ap-volver').addEventListener('click', inicio);
    pintar(); window.scrollTo({ top: 0 });
  };
  inicio();
}

// ---- Escenas a pantalla completa de «Defiende Campeche» (4-5 s, se saltan tocando) y sonidos sintetizados
const CP_SON = { ctx: null };
const cpSonidoOn = () => lsGet('clase_campeche_sonido') !== '0';
function cpAudio() { if (!CP_SON.ctx) { try { CP_SON.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (CP_SON.ctx.state === 'suspended') CP_SON.ctx.resume(); return CP_SON.ctx; }
function cpRuido(a, dur, frec, tipo, vol, t0) {
  const n = a.createBufferSource(), b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 2);
  const f = a.createBiquadFilter(); f.type = tipo; f.frequency.value = frec; const g = a.createGain(); g.gain.value = vol;
  n.buffer = b; n.connect(f).connect(g).connect(a.destination); n.start(t0);
}
function cpTono(a, frec, dur, tipo, vol, t0, hasta) {
  const o = a.createOscillator(), g = a.createGain(); o.type = tipo; o.frequency.setValueAtTime(frec, t0); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .05);
}
function cpSonido(tipo) {
  if (!cpSonidoOn()) return; const a = cpAudio(); if (!a) return; const t = a.currentTime;
  if (tipo === 'obra') { for (let k = 0; k < 7; k++) { cpRuido(a, .07, 2600, 'bandpass', .5, t + .15 + k * .38); cpTono(a, 180, .12, 'square', .08, t + .15 + k * .38, 90); } }
  if (tipo === 'bandera') { [523, 659, 784, 1047].forEach((f, k) => cpTono(a, f, .35, 'triangle', .22, t + k * .13)); }
  if (tipo === 'olas') { cpRuido(a, 2.2, 500, 'lowpass', .25, t); }
  if (tipo === 'canon') { cpRuido(a, 1.2, 380, 'lowpass', 1, t); cpTono(a, 110, .9, 'sine', .7, t, 35); }
  if (tipo === 'victoria') { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, k) => cpTono(a, f, .45, 'triangle', .22, t + k * .16)); cpRuido(a, .4, 3000, 'highpass', .15, t + 1.3); cpRuido(a, .4, 3000, 'highpass', .15, t + 1.8); }
  if (tipo === 'derrota') { [392, 349, 311, 262].forEach((f, k) => cpTono(a, f, .6, 'sawtooth', .12, t + k * .32)); cpRuido(a, 1.2, 300, 'lowpass', .8, t + .2); }
}
function cpEscena(tipo, o = {}) {
  return new Promise(res => {
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = quieto ? 1800 : (tipo === 'victoria' || tipo === 'derrota' ? 5200 : 4600);
    const el = document.createElement('div'); el.className = `cp-escena cp-${tipo}${quieto ? ' cp-quieto' : ''}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-live', 'assertive');
    const v = o.n || 0, pied = ['#D8C3A0', '#CDB592', '#E0CBA6', '#C9AE86', '#D4BE98', '#BFA27A', '#DCC7A2', '#C4AA82'][v % 8], band = ['#C0503F', '#2E6FA8', '#D9A441', '#3F9A55', '#8E5BA8', '#C0503F', '#2BA3A0', '#E07B39'][v % 8];
    const hileras = 6, garitas = v % 3 === 2 ? 2 : 1, canones = 1 + (v % 3);
    const baluarte = () => {
      let r = '';
      for (let h = 0; h < hileras; h++) { const y = 300 - h * 30, x0 = 40 + h * 9, ancho = 320 - h * 18, n = 7 - (h % 2); let row = ''; for (let k = 0; k < n; k++) { const w = ancho / n; row += `<rect x="${(x0 + k * w).toFixed(1)}" y="${y}" width="${(w - 3).toFixed(1)}" height="27" rx="2" fill="${pied}" stroke="#8A7458" stroke-width="1.5"/>`; } r += `<g class="cp-hil" style="--d:${(.15 + h * .38).toFixed(2)}s">${row}<g class="cp-polvo"><circle cx="${x0 + 10}" cy="${y + 28}" r="10"/><circle cx="${x0 + ancho - 10}" cy="${y + 28}" r="12"/></g></g>`; }
      const top = 300 - (hileras - 1) * 30, xt = 40 + (hileras - 1) * 9, at = 320 - (hileras - 1) * 18;
      let alm = ''; for (let k = 0; k < 6; k++) alm += `<rect x="${xt + k * (at / 6) + 2}" y="${top - 18}" width="${at / 12}" height="18" fill="${pied}" stroke="#8A7458" stroke-width="1.5"/>`;
      let gar = ''; for (let k = 0; k < garitas; k++) { const gx = garitas === 1 ? xt + at - 34 : (k ? xt + at - 34 : xt + 6); gar += `<g><rect x="${gx}" y="${top - 58}" width="28" height="40" rx="3" fill="${pied}" stroke="#8A7458" stroke-width="1.5"/><path d="M${gx - 4} ${top - 58} L${gx + 14} ${top - 78} L${gx + 32} ${top - 58} Z" fill="#9C4A35"/><rect x="${gx + 10}" y="${top - 46}" width="8" height="14" fill="#3A2E22"/></g>`; }
      let can = ''; for (let k = 0; k < canones; k++) can += `<rect x="${xt + 40 + k * 46}" y="${top - 30}" width="30" height="9" rx="4" fill="#2F2F33" transform="rotate(-12 ${xt + 40 + k * 46} ${top - 26})"/>`;
      const trab = [0, 1, 2].map(k => `<g class="cp-trab" style="--t:${k * .9}s"><circle cx="0" cy="-34" r="6" fill="#4A3426"/><line x1="0" y1="-28" x2="0" y2="-8" stroke="#4A3426" stroke-width="4"/><line x1="0" y1="-8" x2="-6" y2="8" stroke="#4A3426" stroke-width="4"/><line x1="0" y1="-8" x2="6" y2="8" stroke="#4A3426" stroke-width="4"/><line x1="0" y1="-22" x2="9" y2="-34" stroke="#4A3426" stroke-width="3.5"/><rect x="4" y="-46" width="16" height="11" rx="2" fill="${pied}" stroke="#8A7458"/></g>`).join('');
      return `<svg viewBox="0 0 400 380" class="cp-svg" aria-hidden="true"><rect x="0" y="328" width="400" height="60" fill="#3E7C9B"/><path class="cp-ola" d="M0 334 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#9FD0E3" stroke-width="3" fill="none"/>
        <rect x="20" y="320" width="360" height="12" fill="#B39A73"/>${r}<g class="cp-alm">${alm}${gar}${can}</g>
        <g class="cp-mastil"><line x1="${xt + at / 2}" y1="${top - 18}" x2="${xt + at / 2}" y2="${top - 110}" stroke="#3A2E22" stroke-width="4"/><path class="cp-bandera" d="M${xt + at / 2} ${top - 110} l46 10 l-46 12 z" fill="${band}"/></g>
        <g class="cp-trabs">${trab}</g></svg>`;
    };
    const barco = (x = 0, s = 1) => `<g transform="translate(${x} 0) scale(${s})"><path d="M60 270 L340 270 L300 320 L100 320 Z" fill="#5A3A22" stroke="#2E1E12" stroke-width="3"/><rect x="195" y="120" width="8" height="150" fill="#2E1E12"/><path d="M203 128 L290 175 L203 225 Z" fill="#EDE3CF" stroke="#8A7458"/><path d="M195 135 L120 180 L195 228 Z" fill="#EDE3CF" stroke="#8A7458"/><rect x="203" y="96" width="40" height="26" fill="#1C1B19"/><text x="223" y="115" font-size="18" text-anchor="middle" fill="#fff">☠</text><circle cx="130" cy="290" r="6" fill="#1C1B19"/><circle cx="170" cy="290" r="6" fill="#1C1B19"/><circle cx="210" cy="290" r="6" fill="#1C1B19"/><circle cx="250" cy="290" r="6" fill="#1C1B19"/></g>`;
    const pirata = () => `<svg viewBox="0 0 400 380" class="cp-svg" aria-hidden="true"><rect x="0" y="300" width="400" height="80" fill="#2F6A86"/><path class="cp-ola" d="M0 306 q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#9FD0E3" stroke-width="3" fill="none"/><g class="cp-barco">${barco()}</g><g class="cp-fogon"><circle cx="70" cy="285" r="22" fill="#FFD166"/><circle cx="50" cy="275" r="30" fill="#EDE3CF" opacity=".85"/><circle cx="25" cy="262" r="26" fill="#D8D2C4" opacity=".7"/></g></svg>`;
    const final = ok => {
      const pts = Array.from({ length: 6 }, (_, k) => { const an = Math.PI / 3 * k - Math.PI / 2, rr = k % 2 ? 125 : 140; return [200 + rr * Math.cos(an), 190 + rr * Math.sin(an) * .82]; });
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], marcas = [pts[0], mid(pts[0], pts[1]), pts[1], pts[2], pts[3], mid(pts[3], pts[4]), pts[4], pts[5]];   // los 8 baluartes
      return `<svg viewBox="0 0 400 380" class="cp-svg" aria-hidden="true"><rect x="0" y="0" width="400" height="380" fill="${ok ? '#1F3A57' : '#3A1E1E'}"/>
        <polygon class="cp-hex" points="${pts.map(p => p.join(',')).join(' ')}" fill="${ok ? 'rgba(217,164,65,.18)' : 'rgba(192,80,63,.2)'}" stroke="${ok ? '#D9A441' : '#C0503F'}" stroke-width="8" stroke-linejoin="round"/>
        ${marcas.map((p, k) => `<g class="cp-punto" style="--d:${(1 + k * .25).toFixed(2)}s"><circle cx="${p[0]}" cy="${p[1]}" r="15" fill="${ok ? '#F2D27A' : '#7A2A22'}" stroke="#fff" stroke-width="3"/></g>`).join('')}
        <text x="200" y="205" text-anchor="middle" font-size="56">${ok ? '🏰' : '🔥'}</text>
        ${ok ? Array.from({ length: 5 }, (_, k) => `<g class="cp-fuego" style="--d:${(2 + k * .35).toFixed(2)}s;--x:${60 + k * 70}px;--y:${50 + (k % 2) * 40}px">${Array.from({ length: 10 }, (_, j) => `<circle r="4" fill="${['#F2D27A', '#E07B39', '#9FD0E3', '#F7A9C4', '#B7E4A1'][j % 5]}" style="--a:${j * 36}deg"/>`).join('')}</g>`).join('') : [0, 1, 2].map(k => `<g class="cp-barco-f" style="--d:${(.6 + k * .4).toFixed(2)}s">${barco(-40 + k * 120, .38)}</g>`).join('')}</svg>`;
    };
    const textos = {
      baluarte: [`¡Baluarte de ${o.nombre} levantado!`, `${v + 1} de 8 baluartes`],
      pirata: ['¡Se acerca un barco pirata!', `${o.n} de 4 barcos`],
      victoria: ['¡Campeche quedó amurallado!', 'Los 8 baluartes resistieron a los piratas'],
      derrota: ['¡Lorencillo saqueó la villa!', 'Estudia y vuelve a defenderla'],
    }[tipo];
    el.innerHTML = `<div class="cp-cielo"></div>${tipo === 'baluarte' ? baluarte() : tipo === 'pirata' ? pirata() : final(tipo === 'victoria')}
      <div class="cp-letrero"><b>${esc(textos[0])}</b><span>${esc(textos[1])}</span></div><small class="cp-saltar">Toca para continuar</small>`;
    document.body.appendChild(el); document.body.classList.add('cp-sin-scroll');
    if (tipo === 'baluarte') { cpSonido('obra'); setTimeout(() => cpSonido('bandera'), quieto ? 0 : 2900); }
    if (tipo === 'pirata') { cpSonido('olas'); setTimeout(() => { cpSonido('canon'); el.classList.add('cp-tiembla'); }, quieto ? 0 : 2100); }
    if (tipo === 'victoria' || tipo === 'derrota') cpSonido(tipo);
    let hecho = false;
    const cerrar = () => { if (hecho) return; hecho = true; el.classList.add('cp-fuera'); setTimeout(() => { el.remove(); document.body.classList.remove('cp-sin-scroll'); res(); }, 280); };
    const t = setTimeout(cerrar, dur);
    el.addEventListener('click', () => { clearTimeout(t); cerrar(); });
    const tecla = e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); clearTimeout(t); cerrar(); document.removeEventListener('keydown', tecla); } };
    document.addEventListener('keydown', tecla);
  });
}

// ---- 🏰 Defiende Campeche: cada acierto levanta un baluarte; cada error acerca un barco pirata
function actCampeche(cont) {
  const META = BALUARTES.length, BARCOS = 4;
  if (!cont._cpSon) { cont._cpSon = true; cont.addEventListener('click', e => { const b = e.target.closest('#cp-son'); if (!b) return; const on = !cpSonidoOn(); lsSet('clase_campeche_sonido', on ? '1' : '0'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '🔊 Sonido' : '🔇 Sin sonido'; if (on) { cpAudio(); cpSonido('bandera'); } }); }
  juegoPreguntas(cont, {
    clave: 'campeche', seg: 20,
    intro: 'Es 1686: después del saqueo de Lorencillo, la Corona decide amurallar Campeche. <b>Cada respuesta correcta levanta uno de los 8 baluartes</b>; cada error acerca un barco pirata. Si llegan <b>4 barcos</b> antes de terminar la muralla, ¡saquean la villa!',
    niveles: [{ id: 'muralla', n: 'Defender la muralla', ico: '🏰', preg: 40, desc: 'Levanta los 8 baluartes antes de que lleguen 4 barcos piratas.', filtro: () => true }],
    items: CAMPECHE,
    termina: (b, m) => b >= META || m >= BARCOS,
    escena: (ok, b, m) => ok ? (b <= META ? cpEscena('baluarte', { n: b - 1, nombre: BALUARTES[b - 1] }) : null) : (m <= BARCOS ? cpEscena('pirata', { n: m }) : null),
    escenaFinal: (b, m) => b >= META ? cpEscena('victoria') : m >= BARCOS ? cpEscena('derrota') : null,
    cabecera: (b, m) => `<button type="button" class="cp-son" id="cp-son" aria-pressed="${cpSonidoOn()}">${cpSonidoOn() ? '🔊 Sonido' : '🔇 Sin sonido'}</button><div class="cp-muralla" aria-label="${Math.min(b, META)} de ${META} baluartes y ${Math.min(m, BARCOS)} de ${BARCOS} barcos">
      <div class="cp-bal">${BALUARTES.map((n, k) => `<span class="${k < b ? 'si' : ''}" title="Baluarte de ${n}">${k < b ? '🏰' : '🧱'}</span>`).join('')}</div>
      <div class="cp-mar">${Array.from({ length: BARCOS }, (_, k) => `<span class="${k < m ? 'si' : ''}">${k < m ? '🏴‍☠️' : '🌊'}</span>`).join('')}</div></div>`,
    preparar: x => { const ops = barajar(x.o); return { carta: `<span class="jp-q">${esc(x.q)}</span>`, opciones: ops.map(o => ({ v: o, t: esc(o) })), correctas: [x.o[0]], clase: 'jp-lista' }; },
    bien: (x, b) => b <= META ? `¡Correcto! Se levanta el baluarte de ${BALUARTES[b - 1]}.` : '¡Correcto!',
    mal: (x, m) => `No. 🏴‍☠️ Se acerca un barco pirata (${Math.min(m, BARCOS)} de ${BARCOS}). La respuesta era: ${esc(x.o[0])}.`,
    explicar: x => `<p class="ap-dato">${esc(x.x)}</p>`,
    final: (b, m) => b >= META ? '<p class="cp-final ok">🏰 ¡Campeche quedó amurallado! Los piratas ya no pudieron entrar.</p>' : m >= BARCOS ? '<p class="cp-final mal">🏴‍☠️ ¡Llegaron los piratas y saquearon la villa! Estudia y vuelve a defenderla.</p>' : '',
    repaso: x => `<b>${esc(x.q)}</b><br>✔ ${esc(x.o[0])}. <span class="ap-dato">${esc(x.x)}</span>`,
    estudiar: { boton: 'Estudiar la historia de Campeche', intro: 'Todas las preguntas del juego con su respuesta. Salen del compendio, subtema 3.2: «Campeche: piratas, murallas y mestizaje de puerto» y «El recetario campechano».', filtros: [['todos', 'Todas', () => true]], uno: 'pregunta', varios: 'preguntas', texto: x => x.q + ' ' + x.o[0] + ' ' + x.x,
      fila: x => `<div class="ap-fila"><span class="ap-fe">🏰</span><div><b>${esc(x.q)}</b><p class="ap-orig">✔ ${esc(x.o[0])}</p><p class="ap-dato">${esc(x.x)}</p></div></div>` },
  });
}

// ---- ⚖️ ¿Qué influencia es?: las siete influencias de la cocina campechana
function actQueInfluencia(cont) {
  const L = INFLUENCIAS.lista, nom = k => (L.find(x => x[0] === k) || [])[1];
  juegoPreguntas(cont, {
    clave: 'influencia', seg: 12,
    intro: 'El maestro Rafael E. Meneses López identifica <b>siete influencias</b> en la cocina campechana. Aparece un ingrediente, una técnica, un platillo o un hecho: ¿a qué influencia corresponde? Es el calentamiento para la tarea en equipo de las siete influencias.',
    niveles: [{ id: 'ronda', n: 'Ronda de 15', ico: '⚖️', preg: 15, desc: '15 preguntas al azar de las siete influencias.', filtro: () => true }, { id: 'todas', n: 'Todas', ico: '🏆', preg: 99, desc: `Las ${QUE_INFLUENCIA.length} preguntas, para dominarlas.`, filtro: () => true }],
    items: QUE_INFLUENCIA,
    preparar: x => ({ carta: `<span class="ap-emo">${x.e}</span><b class="jp-q">${esc(x.q)}</b>`, opciones: L.map(([k, n, col]) => ({ v: k, t: esc(n), style: `--c:${col}` })), correctas: [x.c], clase: 'jp-infl' }),
    mal: x => `No: es la influencia ${nom(x.c).toLowerCase()}.`,
    explicar: x => `<p class="ap-dato">${esc(x.x)}</p>`,
    repaso: x => `${x.e} <b>${esc(x.q)}</b> → ${esc(nom(x.c))}. <span class="ap-dato">${esc(x.x)}</span>`,
    estudiar: { boton: 'Estudiar las siete influencias', intro: 'Cada influencia con su explicación del compendio y los ejemplos del juego.', filtros: [['todos', 'Todas', () => true], ...L.map(([k, n]) => [k, n, x => x.c === k])], uno: 'ejemplo', varios: 'ejemplos', texto: x => x.q + ' ' + nom(x.c),
      fila: x => { const I = L.find(y => y[0] === x.c); return `<div class="ap-fila" style="border-left-color:${I[2]}"><span class="ap-fe">${x.e}</span><div><b>${esc(x.q)}</b> <small class="ap-tag">${esc(I[1])}</small><p class="ap-dato">${esc(x.x)}</p></div></div>`; } },
  });
}

// ---- 🌎 Platillos de América: ¿de qué país es? Al responder se ilumina en el mapa
let MAPA_AM = null;
async function mapaAmerica() {
  if (MAPA_AM) return MAPA_AM;
  const A = await fetch('data/atlas.json').then(r => r.json()), ids = new Set();
  Object.values(A.regiones).forEach(r => { if (r.cont === 'america') r.paises.forEach(p => ids.add(p.id)); });
  MAPA_AM = { A, ids }; return MAPA_AM;
}
function actPlatillosAmerica(cont) {
  const todos = Object.keys(PAISES_AM);
  juegoPreguntas(cont, {
    clave: 'platillosam', seg: 12,
    intro: 'Un recorrido por la mesa de América: Centroamérica, el Caribe, los Andes, la Amazonía y Brasil, el Cono Sur, Norteamérica y las migraciones. Aparece un platillo: <b>¿de qué país es?</b> Al responder se ilumina en el mapa y ves qué raíces tiene. Te sirve para tu Mi atlas: América.',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 10, desc: 'Los platillos más famosos del continente.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 16, desc: 'Todos, incluidas las cocinas chifa, nikkei, andina, amazónica y de las migraciones.', filtro: () => true }],
    items: PLATILLOS_AM,
    preparar: x => { const malas = barajar(todos.filter(k => !x.ok.includes(k))).slice(0, 3), ops = barajar([x.ok[0], ...malas]); return { carta: `<span class="ap-emo">${x.e}</span><b>${esc(x.p)}</b><small class="jp-pista">${esc(x.d)}</small>`, opciones: ops.map(k => ({ v: k, t: esc(PAISES_AM[k]) })), correctas: x.ok }; },
    mal: x => `No: es de ${x.ok.map(k => PAISES_AM[k]).join(' y ')}.`,
    explicar: x => `<p class="ap-orig">🌱 <b>Raíces:</b> ${esc(x.raices)}</p><p class="ap-dato">${esc(x.x)}</p>`,
    despues: async (x, v, el) => {
      try {
        const { A, ids } = await mapaAmerica(), [bx, by, bw, bh] = A.mundo.cajas.america;
        el.innerHTML = `<svg class="jp-mapa" viewBox="${bx} ${by} ${bw} ${bh}" role="img" aria-label="Mapa de América: ${esc(x.ok.map(k => PAISES_AM[k]).join(' y '))}">${A.mundo.paises.filter(p => p.i && ids.has(p.i)).map(p => `<path d="${p.d}" class="${x.ok.includes(p.i) ? 'si' : p.i === v ? 'no' : ''}"/>`).join('')}</svg>`;
      } catch { /* sin mapa */ }
    },
    repaso: x => `${x.e} <b>${esc(x.p)}</b>: ${esc(x.ok.map(k => PAISES_AM[k]).join(' y '))}. <span class="ap-dato">Raíces: ${esc(x.raices)}. ${esc(x.x)}</span>`,
    estudiar: { boton: 'Estudiar los platillos de América', intro: 'Los platillos del juego, con su país y sus raíces.', filtros: [['todos', 'Todos', () => true], ['cen', 'México y Centroamérica', x => x.ok.some(k => ['MEX', 'GTM', 'SLV', 'CRI', 'NIC'].includes(k))], ['car', 'Caribe', x => x.ok.some(k => ['CUB', 'DOM', 'PRI', 'JAM'].includes(k))], ['sur', 'Sudamérica', x => x.ok.some(k => ['PER', 'BOL', 'ECU', 'BRA', 'ARG', 'URY', 'PRY', 'CHL'].includes(k))], ['nor', 'Norteamérica', x => x.ok.some(k => ['USA', 'CAN'].includes(k))]], uno: 'platillo', varios: 'platillos', texto: x => x.p + ' ' + x.ok.map(k => PAISES_AM[k]).join(' ') + ' ' + x.raices,
      fila: x => `<div class="ap-fila"><span class="ap-fe">${x.e}</span><div><b>${esc(x.p)}</b> <small class="ap-tag">${esc(x.ok.map(k => PAISES_AM[k]).join(' / '))}</small><p class="ap-orig">${esc(x.d)}</p><p class="ap-orig">🌱 ${esc(x.raices)}</p><p class="ap-dato">${esc(x.x)}</p></div></div>` },
  });
}

// ======================================================= 4. LAS SIETE INFLUENCIAS (en equipo o individual, en vivo, con votación)
// Documento vivo genérico: guarda campo por campo, mezcla los cambios de los demás y no le quita el cursor a nadie.
// copia sin referencias; las fechas de Firestore se vuelven milisegundos
const plano = v => v && typeof v.toMillis === 'function' ? v.toMillis() : Array.isArray(v) ? v.map(plano) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plano(x)])) : v;
function docVivo(ref, eq, alCambiar) {
  let S = {}, pend = new Map(), vuelo = new Map(), t = null, existe = false, ultima = '';
  const base = () => eq ? { ultimoAutor: sesion.alumnoId, ultimoPin: sesion.pin, ultimoNombre: sesion.nombre } : { pinVerificado: sesion.pin, nombre: sesion.nombre };
  const fijar = (obj, ruta, v) => { let o = obj; ruta.slice(0, -1).forEach(k => { o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {}; o = o[k]; }); o[ruta[ruta.length - 1]] = v; };
  const flush = async () => {
    clearTimeout(t); t = null; if (!pend.size) return;
    const lote = [...pend.values()]; pend.forEach((v, k) => vuelo.set(k, v)); pend.clear();
    try {
      if (!existe) { const s0 = await getDoc(ref); if (!s0.exists()) await setDoc(ref, { ...base(), actualizado: serverTimestamp() }); existe = true; }
      const args = []; lote.forEach(([r, v]) => args.push(new FieldPath(...r), v));
      if (eq) args.push(new FieldPath('aportes', sesion.alumnoId), sesion.nombre);   // quién aportó (para el cero automático)
      args.push(...Object.entries(base()).flat(), 'ultimoCambio', ultima, 'actualizado', serverTimestamp());
      await updateDoc(ref, ...args);
      lote.forEach(([r]) => vuelo.delete(r.join('|')));
      alCambiar(S, pend.size ? 'guardando' : 'ok');
    } catch {
      lote.forEach(([r, v]) => { const k = r.join('|'); vuelo.delete(k); if (!pend.has(k)) pend.set(k, [r, v]); });
      alCambiar(S, 'error'); t = setTimeout(flush, 4000);
    }
  };
  const unsub = onSnapshot(ref, sn => {
    existe = sn.exists(); S = sn.exists() ? plano(sn.data()) : {};
    [...vuelo.values(), ...pend.values()].forEach(([r, v]) => fijar(S, r, v));
    alCambiar(S, pend.size || vuelo.size ? 'guardando' : 'ok');
  }, () => alCambiar(S, 'error'));
  return {
    get S() { return S; },
    poner(ruta, v, nota, rapido) { fijar(S, ruta, v); pend.set(ruta.join('|'), [ruta, v]); if (nota) ultima = nota; clearTimeout(t); t = setTimeout(flush, rapido ? 250 : 700); alCambiar(S, 'guardando'); },
    flush, cerrar() { unsub(); return flush(); },
    async entregar() { await flush(); if (!existe) { await setDoc(ref, { ...base(), actualizado: serverTimestamp() }, { merge: true }); existe = true; } await updateDoc(ref, { entregado: { t: serverTimestamp(), por: sesion.nombre }, ...base(), ultimoCambio: 'entregó la tarea', actualizado: serverTimestamp() }); S.entregado = { t: Date.now(), por: sesion.nombre }; },
  };
}
function actInfluencias(cont) {
  const entrar = async () => {
    escucharGrupo();
    cont.innerHTML = '<p class="atlas-ayuda">Buscando a tu equipo…</p>';
    const eq = await equipo('influencias');
    if (eq) return influencias(cont, eq);
    if (SOLO.influencias || reaperturaDe(TAREAS_DIG.influencias)) return influencias(cont, null);
    cont.innerHTML = `<div class="cl-sin-eq"><p><b>Todavía no estás en un equipo.</b> Escribe el código de 4 letras de tu equipo (o escanea el QR que proyecta tu maestro).</p>
      <form id="cl-unir" class="ma-unir"><div><input id="cl-cod" maxlength="4" autocomplete="off" placeholder="ABCD" aria-label="Código del equipo"><button class="btn-at" type="submit">Unirme</button></div></form>
      <p class="ma-msg mal" id="cl-unir-msg" hidden></p><p class="cl-o">o</p><button type="button" class="btn-ruta" id="cl-solo">Hacerla solo (se guarda en tu cuenta)</button></div>`;
    $('#cl-unir').addEventListener('submit', async e => { e.preventDefault(); try { influencias(cont, await unirseCodigo($('#cl-cod').value, 'influencias')); } catch (er) { const m = $('#cl-unir-msg'); m.textContent = er.message || er; m.hidden = false; } });
    $('#cl-solo').addEventListener('click', () => influencias(cont, null));
  };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
function influencias(cont, eq) {
  const a = TAREAS_DIG.influencias, I = INFLUENCIAS;
  const ref = eq ? doc(db, 'grupos', sesion.grupoId, 'equipos', eq.id, 'atlas', I.id) : doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-influencias');
  cont.innerHTML = `<div class="ma-barra"><span>${quienTrabaja(a, eq)}</span><span class="ma-estado" id="in-estado"></span>
      <button type="button" class="btn-ruta" id="in-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <div id="in-voto"></div>
    <p class="atlas-ayuda">El maestro <b>Rafael Enrique Meneses López</b>, de la Escuela de Gastronomía del Instituto Campechano, identifica siete influencias en la cocina campechana. Elijan un platillo y demuestren cuáles se ven en él: un ingrediente, una técnica, su nombre o su historia (compendio, subtema 3.2).</p>
    <section class="in-paso"><h3><span class="tq-num">1</span> Nuestro platillo</h3>
      <div class="in-platos">${I.platillos.map(p => `<button type="button" class="chip-at" data-plato="${esc(p)}">${esc(p)}</button>`).join('')}<button type="button" class="chip-at" data-plato="__otro">Otro…</button></div>
      <label class="in-otro" hidden>¿Cuál?<input id="in-otro" maxlength="60" placeholder="Nombre del platillo campechano"></label>
      <p class="in-elegido" id="in-elegido"></p></section>
    <section class="in-paso"><h3><span class="tq-num">2</span> Las siete influencias <small id="in-cuenta"></small></h3>
      <div class="in-grid">${I.lista.map(([k, n, col, pista]) => `<article class="in-inf" data-inf="${k}" style="--c:${col}">
        <header><b>${esc(n)}</b><small class="ma-autor" data-autor="${k}"></small><div class="in-si"><button type="button" data-si="${k}" data-v="1">Sí está</button><button type="button" data-si="${k}" data-v="0">No está</button></div></header>
        <details><summary>Pista del compendio</summary><p>${esc(pista)}</p></details>
        <textarea data-ev="${k}" rows="3" placeholder="¿En qué se nota en nuestro platillo? (ingrediente, técnica, nombre, historia)"></textarea></article>`).join('')}</div></section>
    <section class="in-paso"><h3><span class="tq-num">3</span> Nuestro argumento</h3>
      <label class="de-lbl">¿Por qué nuestro platillo representa la cocina campechana y sus influencias? <small class="ma-autor" data-autor="argumento"></small><textarea id="in-arg" rows="5" placeholder="Nuestro platillo representa la cocina campechana porque…"></textarea></label>
      <label class="de-lbl">Fuentes consultadas (APA 7) <small class="ma-autor" data-autor="fuentes"></small><textarea id="in-fuentes" rows="3" placeholder="Autor, A. (año). Título. Editorial o sitio. URL"></textarea></label></section>`;
  const estado = (t, c = '') => { const e = $('#in-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  const pintar = S => {
    const act = document.activeElement, inf = S.inf || {}, por = S.por || {};
    const p = S.platillo || '';
    $$('[data-plato]', cont).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plato === p || (b.dataset.plato === '__otro' && p && !I.platillos.includes(p)))));
    const esOtro = p && !I.platillos.includes(p); $('.in-otro', cont).hidden = !(esOtro || S._otro); if ($('#in-otro') !== act && esOtro) $('#in-otro').value = p;
    $('#in-elegido').innerHTML = p ? `🍽️ <b>${esc(p)}</b>${por.platillo ? ` <small class="ma-autor">✍️ ${esc(por.platillo)}</small>` : ''}` : '<i>Todavía no eligen platillo.</i>';
    I.lista.forEach(([k]) => {
      const v = inf[k] || {};
      $$(`[data-si="${k}"]`, cont).forEach(b => b.setAttribute('aria-pressed', String(v.si === (b.dataset.v === '1') && v.si !== undefined)));
      const ta = $(`[data-ev="${k}"]`, cont); if (ta !== act && ta.value !== (v.ev || '')) ta.value = v.ev || '';
      $(`[data-inf="${k}"]`, cont).classList.toggle('si', v.si === true); $(`[data-inf="${k}"]`, cont).classList.toggle('no', v.si === false);
      const au = eq && por[k]; $(`[data-autor="${k}"]`, cont).textContent = au ? `✍️ ${au}` : '';
    });
    [['in-arg', 'argumento'], ['in-fuentes', 'fuentes']].forEach(([id, f]) => { const ta = $('#' + id); if (ta !== act && ta.value !== (S[f] || '')) ta.value = S[f] || ''; const au = eq && por[f]; $(`[data-autor="${f}"]`, cont).textContent = au ? `✍️ ${au}` : ''; });
    const si = I.lista.filter(([k]) => inf[k] && inf[k].si).length;
    $('#in-cuenta').textContent = `· ${si} de 7 presentes`;
    repEntrega();
  };
  let repEntrega = () => {};
  const V = docVivo(ref, eq, (S, st) => { pintar(S); estado(st === 'ok' ? (eq ? 'Sincronizado con tu equipo ✓' : 'Guardado en tu cuenta ✓') : st === 'error' ? 'No se pudo guardar. Reintentando…' : 'Guardando…', st === 'ok' ? 'ok' : st === 'error' ? 'mal' : ''); });
  const puede = () => abierta(a.id);
  const autor = campo => V.poner(['por', campo], sesion.nombre);
  $$('[data-plato]', cont).forEach(b => b.addEventListener('click', () => {
    if (!puede()) return;
    if (b.dataset.plato === '__otro') { V.S._otro = true; $('.in-otro', cont).hidden = false; $('#in-otro').focus(); return; }
    V.poner(['platillo'], b.dataset.plato, `eligió ${b.dataset.plato}`, true); autor('platillo');
  }));
  $('#in-otro').addEventListener('input', e => { if (!puede()) return; V.poner(['platillo'], e.target.value.trim(), 'escribe el nombre del platillo'); autor('platillo'); });
  $$('[data-si]', cont).forEach(b => b.addEventListener('click', () => { if (!puede()) return; const k = b.dataset.si; V.poner(['inf', k, 'si'], b.dataset.v === '1', `marcó la influencia ${I.lista.find(x => x[0] === k)[1].toLowerCase()}`, true); autor(k); }));
  $$('[data-ev]', cont).forEach(ta => ta.addEventListener('input', () => { if (!puede()) return; const k = ta.dataset.ev; V.poner(['inf', k, 'ev'], ta.value, `escribe la evidencia ${I.lista.find(x => x[0] === k)[1].toLowerCase()}`); autor(k); }));
  $('#in-arg').addEventListener('input', e => { if (!puede()) return; V.poner(['argumento'], e.target.value, 'escribe el argumento'); autor('argumento'); });
  $('#in-fuentes').addEventListener('input', e => { if (!puede()) return; V.poner(['fuentes'], e.target.value, 'escribe las fuentes'); autor('fuentes'); });
  repEntrega = barraEntrega(cont, a, { entregado: () => V.S.entregado, alEntregar: async () => { if (!(V.S.platillo || '').trim()) throw new Error('Primero elijan su platillo.'); await V.entregar(); } });
  // ---- votación en vivo (la abre el docente desde el Monitor)
  const refVoto = doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-voto-influencias');
  let miVoto = null;
  getDoc(refVoto).then(s => { miVoto = s.exists() ? s.data().voto || null : null; }).catch(() => {});
  const pintarVoto = async det => {
    const z = $('#in-voto'); if (!z) return;
    const ab = ((det || {}).votaciones || {})[I.votacion] === 'abierta';
    if (!ab) { z.innerHTML = ''; return; }
    let cands = [];
    try {
      await cargarEquipos(true);
      cands = (await Promise.all(equiposDe(EQS, formacionDeTarea(GDATA, 'influencias')).map(async d => { const s = await getDoc(doc(db, 'grupos', sesion.grupoId, 'equipos', d.id, 'atlas', I.id)).catch(() => null); const pl = s && s.exists() ? (s.data().platillo || '') : ''; return pl ? { id: d.id, eq: d.nombre, pl } : null; }))).filter(Boolean);
    } catch { /* */ }
    z.innerHTML = `<div class="in-votacion"><h3>🗳️ Votación abierta</h3><p>¿Qué platillo representa <b>mejor</b> las siete influencias de la cocina campechana? Vota por los argumentos, no por amistad${eq ? ' (no puedes votar por tu propio equipo)' : ''}.</p>
      <div class="in-cands">${cands.map(c => `<button type="button" data-voto="${c.id}" aria-pressed="${miVoto === c.id}" ${eq && c.id === eq.id ? 'disabled' : ''}><b>${esc(c.pl)}</b><small>${esc(c.eq)}</small></button>`).join('') || '<p class="atlas-ayuda">Todavía ningún equipo eligió platillo.</p>'}</div>
      <p class="ma-msg ok" id="in-voto-msg">${miVoto ? '✓ Tu voto quedó registrado. Puedes cambiarlo mientras la votación siga abierta.' : ''}</p></div>`;
    $$('[data-voto]', z).forEach(b => b.addEventListener('click', async () => {
      try { await setDoc(refVoto, { voto: b.dataset.voto, pinVerificado: sesion.pin, nombre: sesion.nombre, actualizado: serverTimestamp() }); miVoto = b.dataset.voto; $$('[data-voto]', z).forEach(x => x.setAttribute('aria-pressed', String(x === b))); $('#in-voto-msg').textContent = '✓ Tu voto quedó registrado. Puedes cambiarlo mientras la votación siga abierta.'; }
      catch (e) { $('#in-voto-msg').textContent = 'No se pudo registrar tu voto: ' + (e.message || e); }
    }));
  };
  const onEst = e => pintarVoto(e.detail);
  window.addEventListener('estado-tareas', onEst);
  getDoc(doc(db, 'grupos', sesion.grupoId)).then(s => pintarVoto(s.exists() ? s.data() : {})).catch(() => {});
  // ---- Word
  $('#in-word').addEventListener('click', async () => {
    await V.flush(); const S = V.S, inf = S.inf || {}, por = S.por || {};
    const D = new DocITES(); await D.cargarLogo();
    D.portada({ kicker: 'Tema 3.2 · Campeche y el resto de América', titulo: S.platillo || 'Nuestro platillo campechano', subtitulo: 'Las siete influencias de la cocina campechana', etiqueta: eq ? `Equipo «${eq.nombre}»` : 'Alumno', personas: eq ? eq.nombres || [] : [sesion.nombre] });
    const si = I.lista.filter(([k]) => inf[k] && inf[k].si).length;
    D.h1('Las siete influencias', `En ${S.platillo || 'nuestro platillo'} encontramos ${si} de las 7 influencias que identifica el maestro Rafael Enrique Meneses López.`);
    D.tabla([['Influencia', '¿Está presente?', '¿En qué se nota?'], ...I.lista.map(([k, n, col]) => { const v = inf[k] || {}; return [{ runs: [['■ ', { color: col.slice(1), b: true }], [n, { b: true }], ...(eq && por[k] ? [[`\n✍ ${por[k]}`, { color: '3F7A4F', tam: 8 }]] : [])] }, { t: v.si === true ? 'Sí' : v.si === false ? 'No' : '—', b: v.si === true, fondo: v.si === true ? 'E3F1E6' : null }, (v.ev || '').trim() || '—']; })], { anchos: [2300, 1500, 5560] });
    D.h1('Nuestro argumento'); D.texto(S.argumento);
    D.h2('Fuentes consultadas'); D.texto(S.fuentes);
    D.descargar(`Siete_influencias_${slug(eq ? 'equipo ' + eq.nombre : sesion.nombre)}`);
  });
  const salir = () => V.flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { V.cerrar(); window.removeEventListener('estado-tareas', onEst); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('beforeunload', salir); };
}

// ---- 🧭 ¿De qué parte de Asia es? (calentamiento para «Las especias de Asia»)
function actQueAsia(cont) {
  const L = ESPECIAS.subregiones, nom = k => (L.find(x => x[0] === k) || [])[1];
  juegoPreguntas(cont, {
    clave: 'queasia', seg: 12,
    intro: 'Asia no es una sola cocina: hoy recorremos <b>cinco subregiones</b>. Aparece un platillo, un ingrediente, una técnica o un hecho: <b>¿de qué parte de Asia es?</b> Cuidado con las trampas del Galeón de Manila y del chile mexicano. Es el calentamiento para la tarea en equipo de las especias de Asia.',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Los platillos y rasgos más conocidos de cada subregión.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todo, con las trampas: especias, técnicas, el Galeón y el taco al pastor.', filtro: () => true }],
    items: QUE_ASIA,
    preparar: x => ({ carta: `<span class="ap-emo">${x.e}</span><b class="jp-q">${esc(x.q)}</b>`, opciones: L.map(([k, n, col]) => ({ v: k, t: esc(n), style: `--c:${col}` })), correctas: [x.c], clase: 'jp-infl' }),
    mal: x => `No: es de ${nom(x.c)}.`,
    explicar: x => `<p class="ap-dato">${esc(x.x)}</p>`,
    repaso: x => `${x.e} <b>${esc(x.q)}</b> → ${esc(nom(x.c))}. <span class="ap-dato">${esc(x.x)}</span>`,
    estudiar: { boton: 'Estudiar las cinco subregiones', intro: 'Cada subregión de Asia con sus platillos, especias, técnicas y datos del juego.', filtros: [['todos', 'Todas', () => true], ...L.map(([k, n]) => [k, n, x => x.c === k])], uno: 'ejemplo', varios: 'ejemplos', texto: x => x.q + ' ' + nom(x.c) + ' ' + x.x,
      fila: x => { const S = L.find(y => y[0] === x.c); return `<div class="ap-fila" style="border-left-color:${S[2]}"><span class="ap-fe">${x.e}</span><div><b>${esc(x.q)}</b> <small class="ap-tag">${esc(S[1])}</small><p class="ap-dato">${esc(x.x)}</p></div></div>`; } },
  });
}

// ======================================================= FICHAS (tareas individuales con ejemplo guía)
function actFicha(cont, a) {
  const entrar = () => { escucharGrupo(); ficha(cont, a); };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
function ficha(cont, a) {
  const F = FICHAS[a.id], ref = doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', F.ind);
  cont.innerHTML = `<div class="ma-barra"><span>👤 <b>${esc(sesion.nombre)}</b> (individual)</span><span class="ma-estado" id="fi-estado"></span>
      <button type="button" class="btn-ruta" id="fi-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <p class="atlas-ayuda">${F.intro} Se guarda solo en tu cuenta.</p>
    <div class="cu-ej-aviso"><b>💡 Debajo de cada espacio hay un ejemplo</b> resuelto con otro caso: <i>${esc(F.ejemploCaso)}</i>. Úsalo para ver qué se pide y cuánto escribir, pero <b>no lo copies</b>: escribe sobre tu propio caso.</div>
    ${F.elegir ? `<section class="fi-elegir"><h3>${esc(F.elegir.titulo)}</h3><p class="es-ayuda">${esc(F.elegir.ayuda)}</p>
      <div class="fi-opciones">${F.elegir.opciones.map(o => `<div class="fi-op" data-op="${o.id}" role="radio" tabindex="0"><input type="radio" name="fi-elegir" value="${o.id}" tabindex="-1">
        <span class="fi-op-cab"><b>${esc(o.nombre)}</b><small>${esc(o.cuando)}</small></span>
        <span class="fi-op-pista">${esc(o.pista)}</span>
        <span class="fi-op-corte">Corte sugerida: ${esc(o.corte)}</span>
        <span class="fi-op-fuentes">📖 ${o.fuentes.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</span></div>`).join('')}</div></section>
      <h3 class="fi-h2">2. Investiga y escribe</h3>` : ''}
    <div class="es-campos">${F.campos.map(([k, t, ayuda, min, ej]) => `<label class="es-campo"><span class="es-cab"><b>${t}</b></span><small class="es-ayuda">${esc(ayuda)}</small>
      <textarea data-k="${k}" rows="${k === 'fuentes' ? 3 : min >= 25 ? 5 : 4}"></textarea><small class="es-cuenta" data-cuenta="${k}"></small>
      <p class="cu-ej"><b>💡 Ejemplo</b> ${esc(ej)}</p></label>`).join('')}</div>
    <p class="es-sug" id="fi-sug"></p>`;
  const estado = (t, c = '') => { const e = $('#fi-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  let repEntrega = () => {};
  const pintar = S => {
    const act = document.activeElement, c = S.campos || {};
    F.campos.forEach(([k, , , min]) => {
      const ta = $(`[data-k="${k}"]`, cont); if (ta !== act && ta.value !== (c[k] || '')) ta.value = c[k] || '';
      const n = palabrasF(c[k]), el = $(`[data-cuenta="${k}"]`, cont), ok = k === 'fuentes' ? !!(c[k] || '').trim() : n >= min;
      el.textContent = k === 'fuentes' ? (ok ? '✓ con fuentes' : 'faltan las fuentes') : `${n} palabra${n === 1 ? '' : 's'}${ok ? ' ✓' : ` · mínimo ${min}`}`;
      el.className = 'es-cuenta ' + (ok ? 'ok' : '');
    });
    if (F.elegir) { const v = c[F.elegir.clave] || ''; $$('.fi-op', cont).forEach(l => { const on = l.dataset.op === v; l.classList.toggle('on', on); l.setAttribute('aria-checked', on); $('input', l).checked = on; }); }
    $('#fi-sug').textContent = `Avance: ${sugerirFicha(F, S).detalle}.`;
    repEntrega();
  };
  const V = docVivo(ref, null, (S, st) => { pintar(S); estado(st === 'ok' ? 'Guardado en tu cuenta ✓' : st === 'error' ? 'No se pudo guardar. Reintentando…' : 'Guardando…', st === 'ok' ? 'ok' : st === 'error' ? 'mal' : ''); });
  $$('[data-k]', cont).forEach(ta => ta.addEventListener('input', () => { if (!abierta(a.id)) return; V.poner(['campos', ta.dataset.k], ta.value, 'escribe'); }));
  if (F.elegir) $$('.fi-op', cont).forEach(op => {
    const elegir = ev => { if (ev.target.closest('a')) return; ev.preventDefault(); if (abierta(a.id)) V.poner(['campos', F.elegir.clave], op.dataset.op); pintar(V.S); };
    op.addEventListener('click', elegir);
    op.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') elegir(ev); });
  });
  repEntrega = barraEntrega(cont, a, { entregado: () => V.S.entregado, alEntregar: async () => { if (!F.campos.some(([k]) => ((V.S.campos || {})[k] || '').trim())) throw new Error('Primero llena tu tarea.'); await V.entregar(); } });
  $('#fi-word').addEventListener('click', async () => {
    await V.flush();
    const { blob, archivo } = await wordTarea(a, V.S, { nombre: sesion.nombre, alumnoId: sesion.alumnoId });
    const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    const l = document.createElement('a'); l.href = url; l.download = archivo; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  const salir = () => V.flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { V.cerrar(); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('beforeunload', salir); };
}
function actQueFuncion(cont) {
  juegoOpciones(cont, {
    clave: 'quefuncion', items: QUE_FUNCION, opciones: FUNCIONES, que: '',
    intro: 'Comer empezó como <b>necesidad biológica</b>, pero se volvió cultura: <b>identidad, religión, economía, poder y vínculo social</b>. Aparece una comida, una costumbre o una escena romana: <b>¿qué función cumple?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Los casos más claros de cada función.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todos, con Roma y casos que hay que pensar dos veces.', filtro: () => true }],
    estudiarBoton: 'Estudiar las funciones de la comida', estudiarIntro: 'Cada función de la comida con sus ejemplos del juego.',
  });
}

function actQueCorte(cont) {
  juegoOpciones(cont, {
    clave: 'quecorte', items: QUE_CORTE, opciones: CORTES, que: '',
    intro: 'La mesa fue un instrumento de poder en cortes que <b>nunca se conocieron</b>. Aparece una costumbre, un platillo o una escena: <b>¿de qué corte es?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Los casos más claros de cada corte.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todos, con los detalles finos.', filtro: () => true }],
    estudiarBoton: 'Estudiar las cortes', estudiarIntro: 'Cada corte con sus pistas del juego.',
  });
}

// ---------- 4.5 La cocina profesional: juego de entrada, intermedio y de salida
function actBrigada(cont) {
  juegoOpciones(cont, {
    clave: 'brigada', items: QUE_PUESTO, opciones: PUESTOS, que: '',
    intro: 'Escoffier organizó la cocina en una <b>brigada</b>: cada quien su estación y su jefe. Aparece una tarea de cocina: <b>¿de qué puesto de la brigada es?</b> Responde con lo que ya sabes; al contestar lee por qué.',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Las tareas más claras de cada puesto.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todas, con los casos que hay que pensar dos veces.', filtro: () => true }],
    estudiarBoton: 'Estudiar los puestos de la brigada', estudiarIntro: 'Cada puesto de la brigada clásica con sus tareas.',
  });
}
function actAntesDespues(cont) {
  juegoOpciones(cont, {
    clave: 'antesdespues', items: ANTES_DESPUES, opciones: EPOCAS_ESC, que: '',
    intro: 'Escoffier (1846-1935) partió en dos la historia del oficio. Aparece un hecho de todo el Tema 4: <b>¿fue antes de Escoffier, en su época o después?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 11, desc: 'Los hechos más conocidos.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todos, con fechas que hay que pensar.', filtro: () => true }],
    estudiarBoton: 'Estudiar la línea antes y después de Escoffier', estudiarIntro: 'Cada época con sus hechos y sus fechas.',
  });
}
function actQuienLoHizo(cont) {
  juegoOpciones(cont, {
    clave: 'quienlohizo', items: QUIEN_LO_HIZO, opciones: PROTAGONISTAS, que: '',
    intro: 'El cierre del libro: la cocina se vuelve profesión. Aparece un logro o un dato: <b>¿quién lo hizo?</b> Escoffier, Le Cordon Bleu, Julia Child, Anthony Bourdain, la UNESCO o Paul Bocuse.',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Lo esencial de cada protagonista.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todo, con los detalles finos para el Examen Final.', filtro: () => true }],
    estudiarBoton: 'Estudiar a los protagonistas de 4.5', estudiarIntro: 'Cada protagonista de la cocina profesional con sus datos del juego.',
  });
}

// ---------- Repaso para el Examen Final: juegos de los Temas 1 y 2
function actQueEpoca(cont) {
  juegoOpciones(cont, {
    clave: 'queepoca', items: QUE_EPOCA, opciones: EPOCAS_T1, que: '',
    intro: 'El repaso del <b>Tema 1</b>: la historia de la cocina, de las tablillas de Mesopotamia a las cocinas actuales. Aparece un libro, un personaje o un invento: <b>¿en qué época fue?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Lo más importante de cada época.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todo, con los detalles finos para el Examen Final.', filtro: () => true }],
    estudiarBoton: 'Estudiar las épocas del Tema 1', estudiarIntro: 'Cada época con sus libros, personajes y datos del juego.',
  });
}
function actQueReligion(cont) {
  juegoOpciones(cont, {
    clave: 'quereligion', items: QUE_RELIGION, opciones: RELIGIONES, que: '',
    intro: 'El repaso del <b>Tema 2.3</b>: la religión y la comida. Aparece una norma, un ayuno o una costumbre: <b>¿qué religión lo manda?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 11, desc: 'Lo esencial de cada religión.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todo, con los detalles finos para el Examen Final.', filtro: () => true }],
    estudiarBoton: 'Estudiar las religiones y la comida', estudiarIntro: 'Cada religión con sus normas, ayunos y datos del juego.',
  });
}
function actQueCorriente(cont) {
  juegoOpciones(cont, {
    clave: 'quecorriente', items: QUE_CORRIENTE, opciones: CORRIENTES, que: '',
    intro: 'El repaso del <b>Tema 2.4</b> (y de las cocinas actuales del 1.6): cada corriente nace como reacción a la anterior. Aparece un chef, un manifiesto o una idea: <b>¿qué corriente es?</b>',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Lo esencial de cada corriente.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 19, desc: 'Todo, con los detalles finos para el Examen Final.', filtro: () => true }],
    estudiarBoton: 'Estudiar las corrientes', estudiarIntro: 'Cada corriente con sus chefs, manifiestos y datos del juego.',
  });
}

// ======================================================= 7. UN PLATILLO DE FUSIÓN (3.5 · individual)
function actFusion(cont) {
  const entrar = () => { escucharGrupo(); fusion(cont); };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
function fusion(cont) {
  const a = TAREAS_DIG.fusion, E = FUSION, ref = doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', E.ind);
  cont.innerHTML = `<div class="ma-barra"><span>👤 <b>${esc(sesion.nombre)}</b> (individual)</span><span class="ma-estado" id="fu-estado"></span>
      <button type="button" class="btn-ruta" id="fu-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <p class="atlas-ayuda">Elige <b>un platillo de fusión de Australia o de Nueva Zelanda</b> (por ejemplo, algo que se coma en una barbie, en un hangi moderno o en un café) e investiga sus <b>tres capas históricas</b>. Se guarda solo en tu cuenta.</p>
    <div class="cu-ej-aviso"><b>💡 Debajo de cada espacio hay un ejemplo</b> resuelto con otro platillo: <i>${esc(E.ejemploCaso)}</i>. Úsalo para ver qué se pide y cuánto escribir, pero <b>no lo copies</b>: el tuyo debe ser de Australia o Nueva Zelanda.</div>
    <div class="es-campos">${E.campos.map(([k, t, ayuda, min, ej]) => `<label class="es-campo" data-c="${k}"><span class="es-cab"><b>${t}</b></span><small class="es-ayuda">${esc(ayuda)}</small>
      <textarea data-k="${k}" rows="${k === 'conclusion' ? 5 : k === 'fuentes' ? 3 : 4}"></textarea><small class="es-cuenta" data-cuenta="${k}"></small>
      <p class="cu-ej"><b>💡 Ejemplo</b> ${esc(ej)}</p></label>`).join('')}</div>
    <p class="es-sug" id="fu-sug"></p>`;
  const estado = (t, c = '') => { const e = $('#fu-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  let repEntrega = () => {};
  const pintar = S => {
    const act = document.activeElement, c = S.campos || {};
    E.campos.forEach(([k, , , min]) => {
      const ta = $(`[data-k="${k}"]`, cont); if (ta !== act && ta.value !== (c[k] || '')) ta.value = c[k] || '';
      const n = palabras(c[k]), el = $(`[data-cuenta="${k}"]`, cont);
      el.textContent = k === 'fuentes' ? ((c[k] || '').trim() ? '✓ con fuentes' : 'faltan las fuentes') : `${n} palabra${n === 1 ? '' : 's'}${n >= min ? ' ✓' : ` · mínimo ${min}`}`;
      el.className = 'es-cuenta ' + ((k === 'fuentes' ? (c[k] || '').trim() : n >= min) ? 'ok' : '');
    });
    $('#fu-sug').textContent = `Avance: ${sugerirFusion(S).detalle}.`;
    repEntrega();
  };
  const V = docVivo(ref, null, (S, st) => { pintar(S); estado(st === 'ok' ? 'Guardado en tu cuenta ✓' : st === 'error' ? 'No se pudo guardar. Reintentando…' : 'Guardando…', st === 'ok' ? 'ok' : st === 'error' ? 'mal' : ''); });
  $$('[data-k]', cont).forEach(ta => ta.addEventListener('input', () => { if (!abierta(a.id)) return; V.poner(['campos', ta.dataset.k], ta.value, 'escribe'); }));
  repEntrega = barraEntrega(cont, a, { entregado: () => V.S.entregado, alEntregar: async () => { if (!E.campos.some(([k]) => ((V.S.campos || {})[k] || '').trim())) throw new Error('Primero llena tu investigación.'); await V.entregar(); } });
  $('#fu-word').addEventListener('click', async () => {
    await V.flush();
    const { blob, archivo } = await wordTarea(a, V.S, { nombre: sesion.nombre, alumnoId: sesion.alumnoId });
    const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    const l = document.createElement('a'); l.href = url; l.download = archivo; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  const salir = () => V.flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { V.cerrar(); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('beforeunload', salir); };
}

// ======================================================= 5. LAS ESPECIAS DE ASIA (en equipo o individual, en vivo)
function actEspecias(cont) {
  const entrar = async () => {
    escucharGrupo();
    cont.innerHTML = '<p class="atlas-ayuda">Buscando a tu equipo…</p>';
    const eq = await equipo('especias');
    if (eq) return especias(cont, eq);
    if (SOLO.especias || reaperturaDe(TAREAS_DIG.especias)) return especias(cont, null);
    cont.innerHTML = `<div class="cl-sin-eq"><p><b>Todavía no estás en un equipo.</b> Escribe el código de 4 letras de tu equipo (o escanea el QR que proyecta tu maestro).</p>
      <form id="cl-unir" class="ma-unir"><div><input id="cl-cod" maxlength="4" autocomplete="off" placeholder="ABCD" aria-label="Código del equipo"><button class="btn-at" type="submit">Unirme</button></div></form>
      <p class="ma-msg mal" id="cl-unir-msg" hidden></p><p class="cl-o">o</p><button type="button" class="btn-ruta" id="cl-solo">Hacerla solo (se guarda en tu cuenta)</button></div>`;
    $('#cl-unir').addEventListener('submit', async e => { e.preventDefault(); try { especias(cont, await unirseCodigo($('#cl-cod').value, 'especias')); } catch (er) { const m = $('#cl-unir-msg'); m.textContent = er.message || er; m.hidden = false; } });
    $('#cl-solo').addEventListener('click', () => especias(cont, null));
  };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
function especias(cont, eq) {
  const a = TAREAS_DIG.especias, E = ESPECIAS, [sk, sn, scol, spista] = subregionDe(eq, sesion.alumnoId);
  const ref = eq ? doc(db, 'grupos', sesion.grupoId, 'equipos', eq.id, 'atlas', E.id) : doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-especias');
  cont.innerHTML = `<div class="ma-barra"><span>${quienTrabaja(a, eq)}</span><span class="ma-estado" id="es-estado"></span>
      <button type="button" class="btn-ruta" id="es-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <div class="es-sub" style="--c:${scol}"><small>${eq ? 'Por sorteo, a su equipo le tocó' : 'Por sorteo, te tocó'}</small><b>${esc(sn)}</b><p>${esc(spista)}</p></div>
    <p class="atlas-ayuda">Llenen la ficha de su subregión con el compendio (subtema 3.3) y lo que investiguen. ${eq ? 'Repártanse los apartados: cada quien escribe desde su celular y todo se guarda solo.' : 'Se guarda solo en tu cuenta.'} Al final la <b>exponen al grupo</b>.</p>
    <div class="es-campos">${E.campos.map(([k, t, ayuda, min], i) => `<label class="es-campo" data-c="${k}"><span class="es-cab"><b>${t}</b><small class="ma-autor" data-autor="${k}"></small></span><small class="es-ayuda">${esc(ayuda)}</small>
      <textarea data-k="${k}" rows="${k === 'porque' ? 5 : k === 'fuente' ? 2 : 3}"></textarea><small class="es-cuenta" data-cuenta="${k}"></small></label>`).join('')}</div>
    <div class="ft-caja" id="es-fotos"></div>
    <p class="es-sug" id="es-sug"></p>`;
  const estado = (t, c = '') => { const e = $('#es-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  const pintar = S => {
    const act = document.activeElement, c = S.campos || {}, por = S.por || {};
    E.campos.forEach(([k, , , min]) => {
      const ta = $(`[data-k="${k}"]`, cont); if (ta !== act && ta.value !== (c[k] || '')) ta.value = c[k] || '';
      const n = palabras(c[k]), el = $(`[data-cuenta="${k}"]`, cont);
      el.textContent = k === 'fuente' ? ((c[k] || '').trim() ? '✓ con fuente' : 'falta la fuente') : `${n} palabra${n === 1 ? '' : 's'}${n >= min ? ' ✓' : ` · mínimo ${min}`}`;
      el.className = 'es-cuenta ' + ((k === 'fuente' ? (c[k] || '').trim() : n >= min) ? 'ok' : '');
      const au = eq && por[k]; $(`[data-autor="${k}"]`, cont).textContent = au ? `✍️ ${au}` : '';
    });
    const sg = sugerirEspecias(S); $('#es-sug').textContent = `Avance: ${sg.detalle}.`;
    repEntrega();
  };
  let repEntrega = () => {};
  const V = docVivo(ref, eq, (S, st) => { pintar(S); estado(st === 'ok' ? (eq ? 'Sincronizado con tu equipo ✓' : 'Guardado en tu cuenta ✓') : st === 'error' ? 'No se pudo guardar. Reintentando…' : 'Guardando…', st === 'ok' ? 'ok' : st === 'error' ? 'mal' : ''); });
  const puede = () => abierta(a.id);
  if (!V.S.subregion) V.poner(['subregion'], sk, `les tocó ${sn}`, true);
  $$('[data-k]', cont).forEach(ta => ta.addEventListener('input', () => {
    if (!puede()) return; const k = ta.dataset.k, t = E.campos.find(x => x[0] === k)[1].replace(/^\S+\s/, '').toLowerCase();
    V.poner(['campos', k], ta.value, `escribe ${t}`); V.poner(['por', k], sesion.nombre); V.poner(['subregion'], sk);
  }));
  const F = fotosUI($('#es-fotos'), { eq, idEq: E.id, idInd: 'tarea-especias', puede });
  repEntrega = barraEntrega(cont, a, { entregado: () => V.S.entregado, alEntregar: async () => { if (!E.campos.some(([k]) => ((V.S.campos || {})[k] || '').trim())) throw new Error('Primero llenen su ficha.'); await V.entregar(); } });
  $('#es-word').addEventListener('click', async () => {
    await V.flush(); const S = V.S, c = S.campos || {}, por = S.por || {};
    const D = new DocITES(); await D.cargarLogo();
    D.portada({ kicker: 'Tema 3.3 · Cocinas asiáticas', titulo: `Las especias de Asia: ${sn}`, subtitulo: 'Ficha de una subregión de Asia', etiqueta: eq ? `Equipo «${eq.nombre}»` : 'Alumno', personas: eq ? eq.nombres || [] : [sesion.nombre] });
    D.h1(sn, spista);
    D.ficha(E.campos.map(([k, t]) => [t.replace(/^\S+\s/, ''), c[k], eq ? por[k] : '']));
    await fotosAlWord(D, F.fotos());
    D.descargar(`Especias_de_Asia_${slug(eq ? 'equipo ' + eq.nombre : sesion.nombre)}`);
  });
  const salir = () => V.flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { V.cerrar(); F.cerrar(); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('beforeunload', salir); };
}

// ---- Fotos para la exposición (equipo o individual). Se achican solas en el celular antes de subirse.
function fotosUI(caja, { eq, idEq, idInd, puede }) {
  const g = sesion.grupoId, refs = [1, 2].map(i => eq ? doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', idFoto(idEq, i)) : doc(db, 'grupos', g, 'alumnos', sesion.alumnoId, 'atlas', idFoto(idInd, i)));
  const datos = [null, null], base = () => eq ? { ultimoAutor: sesion.alumnoId, ultimoPin: sesion.pin, ultimoNombre: sesion.nombre } : { pinVerificado: sesion.pin, nombre: sesion.nombre };
  caja.innerHTML = `<div class="ft-cab"><b>📷 Fotos para la exposición</b><small>Hasta ${MAX_FOTOS}: del recado, del guiso, del mercado o de su cocina. Tómenla o elíjanla de la galería; la plataforma la achica sola.</small></div><div class="ft-grid">${refs.map((_, i) => `<div class="ft-slot" data-slot="${i}"></div>`).join('')}</div><p class="ma-msg mal" data-ft-msg hidden></p>`;
  const msg = t => { const m = $('[data-ft-msg]', caja); m.textContent = t || ''; m.hidden = !t; };
  const subir = async (i, file) => {
    if (!puede()) return msg('La tarea está cerrada: ya no se pueden subir fotos.');
    const slot = $(`[data-slot="${i}"]`, caja); slot.classList.add('ft-subiendo'); msg('');
    try { const f = await comprimir(file); await setDoc(refs[i], { img: f.img, w: f.w, h: f.h, pie: (datos[i] && datos[i].pie) || '', por: sesion.nombre, ...base(), actualizado: serverTimestamp() }); }
    catch (e) { msg('No se pudo subir la foto: ' + (e.message || e)); }
    finally { slot.classList.remove('ft-subiendo'); }
  };
  const pintar = i => {
    const slot = $(`[data-slot="${i}"]`, caja), d = datos[i];
    if (!slot) return;
    const act = document.activeElement;
    if (act && slot.contains(act) && act.matches('input[type=text]')) return;
    slot.innerHTML = d && d.img
      ? `<img src="${d.img}" alt="Foto ${i + 1} de la exposición"><input type="text" maxlength="120" placeholder="Pie de foto: ¿qué se ve?" value="${esc(d.pie || '')}" data-pie><div class="ft-acc"><small>📷 ${esc(d.por || '')}</small><label class="btn-ruta ft-cambiar">Cambiar<input type="file" accept="image/*" hidden data-file></label><button type="button" class="btn-ruta" data-quitar>Quitar</button></div><span class="ft-cargando">Subiendo…</span>`
      : `<label class="ft-vacio"><span>📷</span><b>Agregar foto ${i + 1}</b><small>Toca para tomarla o elegirla</small><input type="file" accept="image/*" hidden data-file></label><span class="ft-cargando">Subiendo…</span>`;
    const fi = $('[data-file]', slot); fi.addEventListener('change', () => { if (fi.files[0]) subir(i, fi.files[0]); fi.value = ''; });
    const q = $('[data-quitar]', slot); if (q) q.addEventListener('click', async () => { if (!puede() || !confirm('¿Quitar esta foto?')) return; try { await setDoc(refs[i], { img: '', pie: '', por: sesion.nombre, ...base(), actualizado: serverTimestamp() }); } catch (e) { msg('No se pudo quitar: ' + (e.message || e)); } });
    const p = $('[data-pie]', slot); if (p) { p.readOnly = !puede(); p.addEventListener('change', async () => { if (!puede()) return; try { await setDoc(refs[i], { ...datos[i], pie: p.value.trim(), ...base(), actualizado: serverTimestamp() }); } catch { /* */ } }); }
  };
  refs.forEach((_, i) => pintar(i));
  const subs = refs.map((r, i) => onSnapshot(r, sn => { datos[i] = sn.exists() ? sn.data() : null; pintar(i); }, () => {}));
  return { cerrar: () => subs.forEach(u => u()), fotos: () => datos.filter(d => d && d.img) };
}

// ======================================================= 6. EL RECADO CAMPECHANO (en equipo o individual, en vivo, con fotos)
function actRecado(cont) {
  const entrar = async () => {
    escucharGrupo();
    cont.innerHTML = '<p class="atlas-ayuda">Buscando a tu equipo…</p>';
    const eq = await equipo('recado');
    if (eq) return recado(cont, eq);
    if (SOLO.recado || reaperturaDe(TAREAS_DIG.recado)) return recado(cont, null);
    cont.innerHTML = `<div class="cl-sin-eq"><p><b>Todavía no estás en un equipo.</b> Escribe el código de 4 letras de tu equipo (o escanea el QR que proyecta tu maestro).</p>
      <form id="cl-unir" class="ma-unir"><div><input id="cl-cod" maxlength="4" autocomplete="off" placeholder="ABCD" aria-label="Código del equipo"><button class="btn-at" type="submit">Unirme</button></div></form>
      <p class="ma-msg mal" id="cl-unir-msg" hidden></p><p class="cl-o">o</p><button type="button" class="btn-ruta" id="cl-solo">Hacerla solo (se guarda en tu cuenta)</button></div>`;
    $('#cl-unir').addEventListener('submit', async e => { e.preventDefault(); try { recado(cont, await unirseCodigo($('#cl-cod').value, 'recado')); } catch (er) { const m = $('#cl-unir-msg'); m.textContent = er.message || er; m.hidden = false; } });
    $('#cl-solo').addEventListener('click', () => recado(cont, null));
  };
  if (sesion) entrar(); else formAcceso(cont, entrar, 'Entra con tu nombre y PIN para trabajar en esta tarea');
}
const nomOrigen = k => (ORIGENES.find(x => x[0] === k) || [, ''])[1];
const colOrigen = k => (ORIGENES.find(x => x[0] === k) || [, , '#C9BFAE'])[2];
const nomLlegada = k => (LLEGADAS.find(x => x[0] === k) || [, ''])[1];
function recado(cont, eq) {
  const a = TAREAS_DIG.recado, R = RECADOS, [rk] = recadoDe(eq, sesion.alumnoId);
  let REC = rk;   // el recado del equipo: el que quedó guardado en su trabajo (el docente lo puede cambiar) o el del sorteo
  const ref = eq ? doc(db, 'grupos', sesion.grupoId, 'equipos', eq.id, 'atlas', R.id) : doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-recado');
  cont.innerHTML = `<div class="ma-barra"><span>${quienTrabaja(a, eq)}</span><span class="ma-estado" id="re-estado"></span>
      <button type="button" class="btn-ruta" id="re-word">⬇ Descargar en Word</button></div>
    <div data-entrega></div>
    <div id="re-sub"></div>
    <p class="atlas-ayuda">Un recado es <b>un mapa del mundo en una pasta</b>: cada ingrediente llegó de un lugar distinto. Investiguen ${eq ? 'en equipo' : ''} qué lleva su recado, en qué guisos se usa y <b>de dónde viene cada ingrediente y cómo llegó a Campeche</b>. ${eq ? 'Repártanse los ingredientes: cada quien desde su celular, todo se guarda solo.' : 'Se guarda solo en tu cuenta.'} Al final lo <b>exponen al grupo</b> con sus fotos.</p>
    <div class="re-claves" id="re-claves" hidden></div>
    <h3 class="re-h">1 · Los ingredientes de nuestro recado</h3>
    <p class="re-ayuda">Agreguen uno por uno. En cada tarjeta digan <b>de dónde es originario</b>, <b>cómo llegó a Campeche</b> y cuenten su ruta: de dónde salió, por dónde pasó y quién lo trajo.</p>
    <div class="re-ings" id="re-ings"></div>
    <form class="re-agregar" id="re-agregar"><input id="re-nuevo" maxlength="40" autocomplete="off" placeholder="Ej.: clavo, naranja agria…" aria-label="Nuevo ingrediente"><button type="submit" class="btn-at">＋ Agregar ingrediente</button></form>
    <h3 class="re-h">2 · Guisos, conclusión y fuentes</h3>
    <div class="es-campos">${R.campos.map(([k, t, ayuda, min]) => `<label class="es-campo" data-c="${k}"><span class="es-cab"><b>${t}</b><small class="ma-autor" data-autor="${k}"></small></span><small class="es-ayuda">${esc(ayuda)}</small>
      <textarea data-k="${k}" rows="${k === 'fuentes' ? 2 : 4}"></textarea><small class="es-cuenta" data-cuenta="${k}"></small></label>`).join('')}</div>
    <h3 class="re-h">3 · Fotos</h3>
    <div class="ft-caja" id="re-fotos"></div>
    <p class="es-sug" id="re-sug"></p>`;
  const estado = (t, c = '') => { const e = $('#re-estado'); if (e) { e.textContent = t; e.className = 'ma-estado ' + c; } };
  const puede = () => abierta(a.id);
  const opts = (L, v, vacio) => `<option value="">${vacio}</option>` + L.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
  let subPintado = '';
  const opcRec = () => '<option value="">— ¿De qué recado? —</option>' + recadosDe(REC).map(k => `<option value="${k}">${esc(infoRecado(k)[1])}</option>`).join('') + (recadosDe(REC).length > 1 ? '<option value="ambos">De los dos</option>' : '');
  const pintarSub = () => {
    const L = recadosDe(REC), clave = L.join('+'); if (clave === subPintado) return; subPintado = clave;
    const dos = L.length > 1, [, n1, c1, p1, o1] = infoRecado(L[0]);
    $('#re-sub').innerHTML = dos
      ? `<div class="es-sub re-sub" style="--c:${c1}"><small>${eq ? 'A su equipo le tocaron dos recados: compárenlos' : 'Te tocaron dos recados: compáralos'}</small><b>🫙 ${esc(L.map(k => infoRecado(k)[1]).join(' y 🫙 '))}</b>${L.map(k => { const [, n, , p, o] = infoRecado(k); return `<p><b>${esc(n)}:</b> ${esc(p)} <i>${esc(o)}</i></p>`; }).join('')}<p>💡 <b>Para la conclusión:</b> uno es el recado que casi no viajó y el otro, uno de los que más viajaron. ¿Qué nos dice esa diferencia sobre Campeche antes y después de 1521?</p></div>`
      : `<div class="es-sub re-sub" style="--c:${c1}"><small>${eq ? 'Por sorteo, a su equipo le tocó' : 'Por sorteo, te tocó'}</small><b>🫙 ${esc(n1)}</b><p>${esc(p1)} <i>${esc(o1)}</i></p></div>`;
    $$('.re-ing [data-f="r"]', cont).forEach(x => { const v = x.value; x.innerHTML = opcRec(); x.value = v; });
    $('#re-nuevo').placeholder = dos ? 'Ej.: pepita, clavo, naranja agria…' : 'Ej.: clavo, naranja agria…';
  };
  const tarjeta = x => `<div class="re-ing" data-id="${x.id}"><div class="re-ing-cab"><input class="re-nom" data-f="n" maxlength="40" aria-label="Ingrediente"><small class="ma-autor" data-por></small><button type="button" class="re-x" data-borrar aria-label="Quitar ingrediente" title="Quitar">✕</button></div>
      <label class="re-cual" hidden><small>¿De qué recado es?</small><select data-f="r">${opcRec()}</select></label>
      <div class="re-sel"><label><small>¿De dónde es originario?</small><select data-f="o">${opts(ORIGENES, '', '— Elige —')}</select></label><label><small>¿Cómo llegó a Campeche?</small><select data-f="l">${opts(LLEGADAS, '', '— Elige —')}</select></label></div>
      <label class="re-ruta"><small>Su ruta: de dónde salió, por dónde pasó y quién lo trajo</small><textarea data-f="ruta" rows="2"></textarea><small class="es-cuenta" data-cr></small></label></div>`;
  let enviando = false, claves = { c1: false, c2: false }, abiertaC = { c1: false, c2: false };
  const pintarIngs = S => {
    const caja = $('#re-ings'), L = ingsDe(S), act = document.activeElement;
    $$('.re-ing', caja).forEach(el => { if (!L.some(x => x.id === el.dataset.id)) el.remove(); });
    L.forEach((x, i) => {
      let el = $(`.re-ing[data-id="${x.id}"]`, caja);
      if (!el) { caja.insertAdjacentHTML('beforeend', tarjeta(x)); el = $(`.re-ing[data-id="${x.id}"]`, caja); conectar(el, x.id); }
      if (caja.children[i] !== el) caja.insertBefore(el, caja.children[i] || null);
      ['n', 'r', 'o', 'l', 'ruta'].forEach(f => { const c = $(`[data-f="${f}"]`, el); if (c !== act && c.value !== (x[f] || '')) c.value = x[f] || ''; });
      $('.re-cual', el).hidden = recadosDe(REC).length < 2;
      el.style.setProperty('--c', colOrigen(x.o));
      $('[data-por]', el).textContent = eq && x.por ? `✍️ ${x.por}` : '';
      const n = palabras(x.ruta), cr = $('[data-cr]', el); cr.textContent = `${n} palabra${n === 1 ? '' : 's'}${n >= 10 ? ' ✓' : ' · mínimo 10'}`; cr.className = 'es-cuenta ' + (n >= 10 ? 'ok' : '');
    });
    if (!L.length) { if (!$('.re-vacio', caja)) caja.innerHTML = '<p class="re-vacio">Todavía no agregan ingredientes. Empiecen con los que ya conozcan.</p>'; }
    else { const v = $('.re-vacio', caja); if (v) v.remove(); }
  };
  const pintar = S => {
    const act = document.activeElement, c = S.campos || {}, por = S.por || {};
    if (S.recado && S.recado !== REC) { REC = S.recado; subPintado = ''; }
    pintarSub();
    pintarIngs(S);
    R.campos.forEach(([k, , , min]) => {
      const ta = $(`[data-k="${k}"]`, cont); if (ta !== act && ta.value !== (c[k] || '')) ta.value = c[k] || '';
      const n = palabras(c[k]), el = $(`[data-cuenta="${k}"]`, cont);
      el.textContent = k === 'fuentes' ? ((c[k] || '').trim() ? '✓ con fuentes' : 'faltan las fuentes') : `${n} palabra${n === 1 ? '' : 's'}${n >= min ? ' ✓' : ` · mínimo ${min}`}`;
      el.className = 'es-cuenta ' + ((k === 'fuentes' ? (c[k] || '').trim() : n >= min) ? 'ok' : '');
      $(`[data-autor="${k}"]`, cont).textContent = eq && por[k] ? `✍️ ${por[k]}` : '';
    });
    $('#re-sug').textContent = `Avance: ${sugerirRecado(S).detalle}.`;
    pintarClaves(); repEntrega();
  };
  let repEntrega = () => {};
  let llego = false;
  const V = docVivo(ref, eq, (S, st) => {
    // El recado se guarda la primera vez (si el trabajo ya tenía uno, se respeta): así ya no cambia aunque se rehagan los equipos.
    if (!llego && st !== 'guardando') { llego = true; if (st === 'ok' && !S.recado) setTimeout(() => V.poner(['recado'], rk, `les tocó el ${infoRecado(rk)[1].toLowerCase()}`, true), 0); }
    pintar(S); estado(st === 'ok' ? (eq ? 'Sincronizado con tu equipo ✓' : 'Guardado en tu cuenta ✓') : st === 'error' ? 'No se pudo guardar. Reintentando…' : 'Guardando…', st === 'ok' ? 'ok' : st === 'error' ? 'mal' : ''); });
  pintarSub();
  function conectar(el, id) {
    $$('[data-f]', el).forEach(c => c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', () => {
      if (!puede()) { pintar(V.S); return; }
      const f = c.dataset.f, nom = ((V.S.ings || {})[id] || {}).n || 'un ingrediente';
      V.poner(['ings', id, f], c.value, f === 'n' ? 'renombra un ingrediente' : f === 'ruta' ? `escribe la ruta de ${nom}` : f === 'r' ? `marca de qué recado es ${nom}` : `marca de dónde viene ${nom}`);
      V.poner(['ings', id, 'por'], sesion.nombre);
      if (f !== 'ruta' && f !== 'n') pintar(V.S);
    }));
    $('[data-borrar]', el).addEventListener('click', async () => {
      if (!puede()) return; const nom = ((V.S.ings || {})[id] || {}).n || 'este ingrediente';
      if (!confirm(`¿Quitar «${nom}» de su recado?`)) return;
      await V.flush(); V.poner(['ings', id], null, `quita ${nom}`, true); await V.flush();
    });
  }
  $('#re-agregar').addEventListener('submit', async e => {
    e.preventDefault(); if (!puede() || enviando) return;
    const inp = $('#re-nuevo'), n = inp.value.trim(); if (!n) return;
    if (ingsDe(V.S).some(x => x.n.trim().toLowerCase() === n.toLowerCase())) { inp.value = ''; return; }
    enviando = true; const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    V.poner(['ings', id], { n, o: '', l: '', ruta: '', orden: Date.now(), por: sesion.nombre }, `agrega ${n}`, true);
    inp.value = ''; inp.focus();
    try { await V.flush(); } finally { enviando = false; }
  });
  $$('[data-k]', cont).forEach(ta => ta.addEventListener('input', () => {
    if (!puede()) return; const k = ta.dataset.k, t = R.campos.find(x => x[0] === k)[1].replace(/^\S+\s/, '').toLowerCase();
    V.poner(['campos', k], ta.value, `escribe ${t}`); V.poner(['por', k], sesion.nombre);
  }));
  // ---- las dos claves que libera el docente (grupos/{g}.claves.recado1 y recado2)
  function pintarClaves() {
    const caja = $('#re-claves'); if (!caja) return;
    caja.hidden = !claves.c1 && !claves.c2;
    if (caja.hidden) { caja.innerHTML = ''; return; }
    const L = ingsDe(V.S), suyos = new Set(L.map(x => reconocer(x.n)).filter(Boolean));
    const b = (c, t) => `<button type="button" class="btn-at re-ver" data-c="${c}" aria-pressed="${abiertaC[c]}">${abiertaC[c] ? 'Ocultar' : t}</button>`;
    let h = '';
    if (claves.c1) {
      const LR = recadosDe(REC), todos = new Set(LR.flatMap(k => CLAVE_RECADO[k].ings));
      const extra = L.filter(x => { const k = reconocer(x.n); return !k || !todos.has(k); });
      h += `<div class="re-clave"><div class="re-clave-cab"><b>🔑 Clave 1 · Ingredientes y guisos del ${esc(nombreRecados(REC).toLowerCase())}</b>${b('c1', 'Comparar con la clave')}</div>${abiertaC.c1 ? `
        <p class="re-ayuda">✅ = ya lo tienen · ➕ = les faltó: agréguenlo e investiguen su ruta.</p>
        ${LR.map(k => { const CL = CLAVE_RECADO[k]; return `${LR.length > 1 ? `<p class="re-sub-clave"><b>🫙 ${esc(infoRecado(k)[1])}</b></p>` : ''}<div class="re-chips">${CL.ings.map(i => `<span class="re-chip ${suyos.has(i) ? 'ok' : 'falta'}">${suyos.has(i) ? '✅' : '➕'} ${INGS[i].e} ${esc(INGS[i].n)}</span>`).join('')}</div>
        <p><b>Guisos:</b> ${esc(CL.guisos.join(' · '))}</p><p class="re-nota">💡 ${esc(CL.nota)}</p>`; }).join('')}
        ${extra.length ? `<p class="re-ayuda">Ustedes además pusieron: <b>${esc(extra.map(x => x.n).join(', '))}</b>. Puede ser la receta de su familia: ¡está bien! Investiguen también su ruta.</p>` : ''}` : ''}</div>`;
    }
    if (claves.c2) {
      const ks = [...new Set([...recadosDe(REC).flatMap(k => CLAVE_RECADO[k].ings), ...suyos])];
      h += `<div class="re-clave"><div class="re-clave-cab"><b>🔑 Clave 2 · De dónde viene cada ingrediente y cómo llegó a Campeche</b>${b('c2', 'Ver las rutas')}</div>${abiertaC.c2 ? `<div class="re-rutas">${ks.map(k => {
        const I = INGS[k], H = HISTORIA[k], x = L.find(y => reconocer(y.n) === k);
        const okO = x && x.o ? x.o === I.o : null, okL = x && x.l ? I.l.includes(x.l) : null;
        const marca = v => v === null ? '' : v ? ' ✓' : ' ✗';
        return `<div class="re-rt" style="--c:${colOrigen(I.o)}"><b>${I.e} ${esc(I.n)}</b> <small class="re-tag">${esc(nomOrigen(I.o))} · ${esc(I.l.map(nomLlegada).join(' o '))}</small>
          ${x ? `<p class="re-suyo">Ustedes pusieron: ${x.o ? esc(nomOrigen(x.o)) + marca(okO) : '<i>sin origen</i>'} · ${x.l ? esc(nomLlegada(x.l)) + marca(okL) : '<i>sin llegada</i>'}</p>` : '<p class="re-suyo"><i>No lo tienen en su lista.</i></p>'}
          <p>${esc(I.ruta)}</p>${H ? `<ol class="re-viaje">${H.pasos.map(([f, t]) => `<li><b>${esc(f)}</b> ${esc(t)}</li>`).join('')}<li class="re-fin"><b>Hoy en Campeche</b> ${esc(H.cultura)}</li></ol>` : ''}${I.trampa ? `<p class="re-trampa">⚠️ ${esc(I.trampa)}</p>` : ''}</div>`;
      }).join('')}</div>
        <details class="re-linea"><summary>🕰️ La línea del tiempo: cómo viajaron los ingredientes hasta Campeche</summary><ol>${LINEA_TIEMPO.map(([f, t]) => `<li><b>${esc(f)}</b> ${esc(t)}</li>`).join('')}</ol></details>` : ''}</div>`;
    }
    caja.innerHTML = h;
    $$('.re-ver', caja).forEach(x => x.addEventListener('click', () => { abiertaC[x.dataset.c] = !abiertaC[x.dataset.c]; pintarClaves(); }));
  }
  const verClaves = d => { const c = d.claves || {}; claves = { c1: !!c.recado1, c2: !!c.recado2 }; pintarClaves(); };
  const onEstado = e => verClaves(e.detail || {});
  window.addEventListener('estado-tareas', onEstado);
  getDoc(doc(db, 'grupos', sesion.grupoId)).then(s => verClaves(s.exists() ? s.data() : {})).catch(() => {});
  const F = fotosUI($('#re-fotos'), { eq, idEq: R.id, idInd: 'tarea-recado', puede });
  repEntrega = barraEntrega(cont, a, { entregado: () => V.S.entregado, alEntregar: async () => { if (!ingsDe(V.S).length) throw new Error('Primero agreguen los ingredientes de su recado.'); await V.entregar(); } });
  $('#re-word').addEventListener('click', async () => {
    await V.flush();
    const { blob, archivo } = await wordTarea(a, V.S, { eq, nombre: sesion.nombre, alumnoId: sesion.alumnoId, fotos: F.fotos() });
    const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    const l = document.createElement('a'); l.href = url; l.download = archivo; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  const salir = () => V.flush();
  window.addEventListener('beforeunload', salir);
  detener = () => { V.cerrar(); F.cerrar(); window.removeEventListener('estado-tareas', repEntrega); window.removeEventListener('estado-tareas', onEstado); window.removeEventListener('beforeunload', salir); };
}

// ---- Juegos de «¿de dónde es?» con opciones de color (bloques de Europa, continentes del Tema 3)
function juegoOpciones(cont, { clave, intro, niveles, items, opciones, que, estudiarBoton, estudiarIntro }) {
  const nom = k => (opciones.find(x => x[0] === k) || [])[1];
  juegoPreguntas(cont, {
    clave, seg: 12, intro, niveles, items,
    preparar: x => ({ carta: `<span class="ap-emo">${x.e}</span><b class="jp-q">${esc(x.q)}</b>`, opciones: opciones.map(([k, n, col]) => ({ v: k, t: esc(n), style: `--c:${col}` })), correctas: [x.c], clase: 'jp-infl' }),
    mal: x => `No: la respuesta es ${nom(x.c)}.`,
    explicar: x => `<p class="ap-dato">${esc(x.x)}</p>`,
    repaso: x => `${x.e} <b>${esc(x.q)}</b> → ${esc(nom(x.c))}. <span class="ap-dato">${esc(x.x)}</span>`,
    estudiar: { boton: estudiarBoton, intro: estudiarIntro, filtros: [['todos', 'Todos', () => true], ...opciones.map(([k, n]) => [k, n, x => x.c === k])], uno: 'ejemplo', varios: 'ejemplos', texto: x => x.q + ' ' + nom(x.c) + ' ' + x.x,
      fila: x => { const S = opciones.find(y => y[0] === x.c); return `<div class="ap-fila" style="border-left-color:${S[2]}"><span class="ap-fe">${x.e}</span><div><b>${esc(x.q)}</b> <small class="ap-tag">${esc(S[1])}</small><p class="ap-dato">${esc(x.x)}</p></div></div>`; } },
  });
}
function actQueEuropa(cont) {
  juegoOpciones(cont, {
    clave: 'queeuropa', items: QUE_EUROPA, opciones: BLOQUES_EU, que: '',
    intro: 'La cocina europea se estudia en <b>cuatro bloques</b> (Mediterráneo, Centroeuropa y Este, Nórdico e Islas Británicas) y <b>Francia</b>, «el caso aparte». Aparece un platillo, ingrediente o dato: <b>¿de qué bloque es?</b> Cuidado con las trampas: muchos ingredientes «europeos» llegaron de América. Es el calentamiento para tu Mi atlas: Europa.',
    niveles: [{ id: 'basico', n: 'Básico', ico: '🌱', preg: 12, desc: 'Los platillos y rasgos más conocidos de cada bloque.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 20, desc: 'Todo, con las trampas de los ingredientes americanos.', filtro: () => true }],
    estudiarBoton: 'Estudiar los bloques de Europa', estudiarIntro: 'Cada bloque de Europa con sus platillos, ingredientes y datos del juego.',
  });
}
function actVueltaMundo(cont) {
  juegoOpciones(cont, {
    clave: 'vueltamundo', items: VUELTA_MUNDO, opciones: CONTINENTES_T3, que: '',
    intro: 'El <b>gran repaso del Tema 3</b>: las cinco regiones del mundo en un solo juego. Aparece un platillo, una técnica o un dato: <b>¿de qué continente es?</b> Ojo con las trampas que conectan continentes: los hornos de tierra, el camote en la Polinesia, el curry en Fiyi.',
    niveles: [{ id: 'ronda', n: 'Ronda de 15', ico: '🌍', preg: 15, desc: '15 preguntas al azar de los cinco continentes.', filtro: x => x.niv === 1 }, { id: 'experto', n: 'Experto', ico: '🏆', preg: 25, desc: 'Con trampas: lo que parece de un continente y es de otro.', filtro: () => true }, { id: 'todas', n: 'Todas', ico: '📚', preg: 999, desc: `Las ${VUELTA_MUNDO.length} preguntas, para dominar el Tema 3 antes del examen.`, filtro: () => true }],
    estudiarBoton: 'Estudiar el Tema 3 completo', estudiarIntro: 'Todo lo del juego, por continente: un repaso del Tema 3 para el examen.',
  });
}
