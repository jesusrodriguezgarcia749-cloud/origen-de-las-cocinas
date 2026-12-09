// mi-progreso.js — vista de calificación del alumno para Origen de las Cocinas.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore, doc, getDoc, getDocs, collection, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";
import { JUEGOS_FINAL, calcularParcial, calcularCuatrimestreRedondeado, NOMBRES_PARCIAL, NOMBRES_ENTREGA_PROYECTO, parcialAsistencia } from "./calculo.js";

const app = initializeApp(firebaseConfig);
const auth_db = getFirestore(app);
const db = auth_db;

const SESSION_KEY = 'oc_sesion_alumno';
let sesion = null;
let datosCache = null;

function slugNombre(n) {
  return n.trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
}
function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }

async function cargarGrupos() {
  const select = document.getElementById('pg-grupo');
  const snap = await getDocs(query(collection(db, 'grupos'), orderBy('nombre')));
  select.innerHTML = '<option value="">— Elige tu grupo —</option>';
  snap.forEach(d => {
    const o = document.createElement('option');
    o.value = d.id; o.textContent = d.data().nombre;
    select.appendChild(o);
  });
}

document.getElementById('form-login-prog').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = document.getElementById('pg-error');
  err.hidden = true;
  const grupoId = document.getElementById('pg-grupo').value;
  const nombre = document.getElementById('pg-nombre').value.trim();
  const pin = document.getElementById('pg-pin').value.trim();
  if (!grupoId || !nombre || !pin) return;

  try {
    const alumnoId = slugNombre(nombre);
    const snap = await getDoc(doc(db, 'grupos', grupoId, 'alumnos', alumnoId));
    if (!snap.exists() || String(snap.data().pin) !== pin) {
      err.textContent = 'No encontramos ese nombre y PIN. Verifica con tu docente.';
      err.hidden = false;
      return;
    }
    sesion = { grupoId, alumnoId, nombre: snap.data().nombre };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
    await entrar();
  } catch (e2) {
    err.textContent = 'No se pudo entrar: ' + (e2.message || e2);
    err.hidden = false;
  }
});

document.getElementById('pg-salir').addEventListener('click', () => {
  sessionStorage.removeItem(SESSION_KEY);
  location.reload();
});

async function entrar() {
  document.getElementById('prog-login').hidden = true;
  document.getElementById('prog-app').hidden = false;
  document.getElementById('pg-whoami').textContent = `Hola, ${sesion.nombre}`;
  await cargarAvisos();
  await cargarDatos();
  renderParciales();
  renderResumen();
}

async function cargarAvisos() {
  const cont = document.getElementById('prog-avisos');
  try {
    const snap = await getDocs(query(collection(db, 'grupos', sesion.grupoId, 'avisos'), orderBy('creado', 'desc')));
    if (snap.empty) { cont.innerHTML = ''; return; }
    cont.innerHTML = snap.docs.slice(0, 3).map(d => {
      const a = d.data();
      return `<div class="aviso-card"><div class="aviso-card-top"><span class="aviso-card-titulo">${esc(a.titulo || '')}</span></div><div class="aviso-card-texto">${esc(a.texto || '')}</div></div>`;
    }).join('');
  } catch { cont.innerHTML = ''; }
}

async function cargarDatos() {
  const base = ['grupos', sesion.grupoId, 'alumnos', sesion.alumnoId];
  const juegosP = Promise.all(JUEGOS_FINAL.map(id => getDoc(doc(db, ...base, 'atlas', 'tarea-juego-' + id)).catch(() => null)));
  const [alumnoSnap, catalogoSnap, tareasSnap, partSnap, asisSnap, unifP1, unifP2, exaP1, exaP2, exaFinal, practicoP2, proyE1, proyE2, proyEF, actSnap, archSnap] = await Promise.all([
    // Documento del alumno: ahí están las decisiones de redondeo del docente.
    getDoc(doc(db, ...base)).catch(() => null),
    // Catálogo de tareas del grupo: define cuántas tareas existen en cada
    // parcial. Es el denominador del promedio, para que una tarea no
    // entregada cuente como cero y no se infle la calificación.
    getDocs(collection(db, 'grupos', sesion.grupoId, 'tareas_catalogo')).catch(() => null),
    getDocs(collection(db, ...base, 'tareas')).catch(() => null),
    getDocs(collection(db, ...base, 'participaciones')).catch(() => null),
    getDocs(collection(db, ...base, 'asistencias')).catch(() => null),
    getDoc(doc(db, ...base, 'uniformes', 'p1')).catch(() => null),
    getDoc(doc(db, ...base, 'uniformes', 'p2')).catch(() => null),
    getDoc(doc(db, ...base, 'examenes', 'p1')).catch(() => null),
    getDoc(doc(db, ...base, 'examenes', 'p2')).catch(() => null),
    getDoc(doc(db, ...base, 'examenes', 'final')).catch(() => null),
    getDoc(doc(db, ...base, 'practico', 'p2')).catch(() => null),
    getDoc(doc(db, ...base, 'proyecto', 'entrega1')).catch(() => null),
    getDoc(doc(db, ...base, 'proyecto', 'entrega2')).catch(() => null),
    getDoc(doc(db, ...base, 'proyecto', 'entregaFinal')).catch(() => null),
    getDocs(collection(db, ...base, 'actividades')).catch(() => null),
    getDocs(collection(db, ...base, 'archivos')).catch(() => null),
  ]);

  const juegos = (await juegosP).filter(x => x && x.exists()).map(x => x.data());
  datosCache = {
    juegos,
    archivos: archSnap ? archSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ((b.t && b.t.seconds) || 0) - ((a.t && a.t.seconds) || 0)) : [],
    actividades: actSnap ? actSnap.docs.map(d => d.data()) : [],
    redondeos: alumnoSnap && alumnoSnap.exists() ? (alumnoSnap.data().redondeos || {}) : {},
    catalogoTareas: catalogoSnap ? catalogoSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    // Se conserva el id del documento: es el mismo id que la tarea tiene en
    // el catálogo, y es con lo que se emparejan entregadas contra esperadas.
    tareas: tareasSnap ? tareasSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    participaciones: partSnap ? partSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    asistencias: asisSnap ? asisSnap.docs.map(d => d.data()) : [],
    uniformes: {
      p1: unifP1 && unifP1.exists() ? unifP1.data() : null,
      p2: unifP2 && unifP2.exists() ? unifP2.data() : null,
    },
    examenes: {
      p1: exaP1 && exaP1.exists() ? exaP1.data() : null,
      p2: exaP2 && exaP2.exists() ? exaP2.data() : null,
      final: exaFinal && exaFinal.exists() ? exaFinal.data() : null,
    },
    practico: {
      p2: practicoP2 && practicoP2.exists() ? practicoP2.data() : null,
    },
    proyecto: {
      entrega1: proyE1 && proyE1.exists() ? proyE1.data() : null,
      entrega2: proyE2 && proyE2.exists() ? proyE2.data() : null,
      entregaFinal: proyEF && proyEF.exists() ? proyEF.data() : null,
    },
  };
}

function filaRubro(nombre, pts, tope, extra) {
  return `<div class="res-row"><span>${nombre}${extra ? ` <small class="res-extra">${extra}</small>` : ''}</span><strong>${pts.toFixed(1)} / ${tope}</strong></div>`;
}

// Texto de apoyo del rubro Tareas: cuántas entregó de cuántas hay en el
// parcial, y el promedio ya calculado sobre ese total.
function textoTareas(r) {
  if (!r.esperadas) return 'sin tareas registradas';
  const prom = r.promedio === null ? 0 : r.promedio;
  return `${r.entregadas} de ${r.esperadas} entregadas · prom. ${prom.toFixed(1)}/10`;
}

// Lista de tareas que marca explícitamente las no entregadas, para que el
// alumno vea cuál le falta y no solo el número final.
function renderListaTareas(entregadas, faltantes) {
  const items = [
    ...(entregadas || []).map(x => ({ ...x, entregada: true })),
    ...(faltantes || []).map(x => ({ ...x, entregada: false })),
  ];
  if (items.length === 0) return `<p class="empty-inline">Sin tareas registradas.</p>`;
  const filas = items.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
    .map(x => x.entregada
      ? `<li>${esc(x.fecha || 'sin fecha')} — ${esc(x.nombre || '')}: <strong>${Number(x.calificacion).toFixed(1)}/10</strong></li>`
      : `<li>${esc(x.fecha || 'sin fecha')} — ${esc(x.nombre || '')}: <strong>no entregada (0/10)</strong></li>`)
    .join('');
  return `<ul style="margin:6px 0 0; padding-left:18px; font-size:.9em;">${filas}</ul>`;
}

// conCalificacion = false para participación: ahí solo importa que participó,
// no con qué número, porque se registra con palomita.
function renderListaActividades(lista, vacio, conCalificacion = true) {
  if (!lista || lista.length === 0) return `<p class="empty-inline">${vacio}</p>`;
  const filas = lista.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
    .map(x => `<li>${esc(x.fecha || 'sin fecha')} — ${esc(x.nombre || '')}${conCalificacion && x.calificacion !== undefined && x.calificacion !== null ? `: <strong>${Number(x.calificacion).toFixed(1)}/10</strong>` : ''}</li>`).join('');
  return `<ul style="margin:6px 0 0; padding-left:18px; font-size:.9em;">${filas}</ul>`;
}

// Asistencias del parcial, clase por clase, con su estado (presente, retardo, justificado o falta).
const ESTADO_ASIS = { presente: ['✅', 'Presente'], retardo: ['🕒', 'Retardo'], justificado: ['📝', 'Falta justificada'], falta: ['❌', 'Falta'] };
function renderListaAsistencia(parcial) {
  const L = (datosCache.asistencias || []).filter(a => parcialAsistencia(a) === parcial && a.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!L.length) return '<p class="empty-inline">Sin asistencias capturadas.</p>';
  const cuenta = {}; L.forEach(a => { const e = ESTADO_ASIS[a.estado] ? a.estado : 'presente'; cuenta[e] = (cuenta[e] || 0) + 1; });
  const PL = { presente: ['presente', 'presentes'], retardo: ['retardo', 'retardos'], justificado: ['falta justificada', 'faltas justificadas'], falta: ['falta', 'faltas'] };
  const resumen = Object.keys(ESTADO_ASIS).filter(e => cuenta[e]).map(e => `${ESTADO_ASIS[e][0]} ${cuenta[e]} ${PL[e][cuenta[e] > 1 ? 1 : 0]}`).join(' · ');
  const dia = f => { const d = new Date(f + 'T12:00:00'); return isNaN(d) ? f : d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const filas = L.map(a => { const e = ESTADO_ASIS[a.estado] || ESTADO_ASIS.presente; return `<li>${esc(dia(a.fecha))} — ${e[0]} <strong>${e[1]}</strong></li>`; }).join('');
  return `<p style="margin:4px 0 0; font-size:.9em;">${resumen}</p><ul style="margin:6px 0 0; padding-left:18px; font-size:.9em;">${filas}</ul>`;
}

function renderParciales() {
  const cont = document.getElementById('prog-parciales');
  const PARCIALES = ['p1', 'p2', 'final'];
  let html = '';

  PARCIALES.forEach(p => {
    const r = calcularParcial(p, datosCache);
    const esFinal = p === 'final';
    const esP2 = p === 'p2';

    let filasDetalle;
    if (esFinal) {
      filasDetalle =
        filaRubro('Examen', r.examen.pts, r.examen.tope, r.examen.calificacion !== null ? `${r.examen.calificacion}/10` : 'sin capturar') +
        filaRubro(NOMBRES_ENTREGA_PROYECTO.entrega1, r.proyecto.detalle.entrega1.pts, r.proyecto.detalle.entrega1.tope, r.proyecto.detalle.entrega1.calificacion !== null ? `${r.proyecto.detalle.entrega1.calificacion}/10` : 'sin capturar') +
        filaRubro(NOMBRES_ENTREGA_PROYECTO.entrega2, r.proyecto.detalle.entrega2.pts, r.proyecto.detalle.entrega2.tope, r.proyecto.detalle.entrega2.calificacion !== null ? `${r.proyecto.detalle.entrega2.calificacion}/10` : 'sin capturar') +
        filaRubro(NOMBRES_ENTREGA_PROYECTO.entregaFinal, r.proyecto.detalle.entregaFinal.pts, r.proyecto.detalle.entregaFinal.tope, r.proyecto.detalle.entregaFinal.calificacion !== null ? `${r.proyecto.detalle.entregaFinal.calificacion}/10` : 'sin capturar') +
        (r.tareasParticipacion.desglose ? filaRubro('Tareas (bloque final)', r.tareasParticipacion.desglose.tareas.pts, 10) + filaRubro(`Participación (juegos ${r.tareasParticipacion.juegos.hechos} de ${r.tareasParticipacion.juegos.total} · repaso ${r.tareasParticipacion.repaso.completados.length} de ${r.tareasParticipacion.repaso.temas.length} temas)`, r.tareasParticipacion.desglose.participacion.pts, 5) : filaRubro('Tareas y Participación', r.tareasParticipacion.pts, r.tareasParticipacion.tope)) +
        filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope, `${r.asistencia.presentes}/${r.asistencia.total} clases`);
    } else if (esP2) {
      filasDetalle =
        filaRubro('Examen escrito', r.examenEscrito.pts, r.examenEscrito.tope, r.examenEscrito.calificacion !== null ? `${r.examenEscrito.calificacion}/10` : 'sin capturar') +
        filaRubro('Examen práctico', r.practico.pts, r.practico.tope, r.practico.calificacion !== null ? `${r.practico.calificacion}/10` : 'sin capturar') +
        filaRubro('Tareas', r.tareas.pts, r.tareas.tope, textoTareas(r.tareas)) +
        filaRubro('Participación', r.participacion.pts, r.participacion.tope, r.participacion.texto) +
        filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope, `${r.asistencia.presentes}/${r.asistencia.total} clases`) +
        filaRubro('Uniformes', r.uniformes.pts, r.uniformes.tope, `${r.uniformes.faltas} falta(s)`);
    } else {
      filasDetalle =
        filaRubro('Examen', r.examen.pts, r.examen.tope, r.examen.calificacion !== null ? `${r.examen.calificacion}/10` : 'sin capturar') +
        filaRubro('Tareas', r.tareas.pts, r.tareas.tope, textoTareas(r.tareas)) +
        filaRubro('Participación', r.participacion.pts, r.participacion.tope, r.participacion.texto) +
        filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope, `${r.asistencia.presentes}/${r.asistencia.total} clases`) +
        filaRubro('Uniformes', r.uniformes.pts, r.uniformes.tope, `${r.uniformes.faltas} falta(s)`);
    }

    const listaTareas = esFinal ? [...r.tareasParticipacion.lista] : r.tareas.lista;
    const faltantesTareas = esFinal ? [] : (r.tareas.faltantes || []);
    const listaPart = esFinal ? null : r.participacion.lista;

    html += `
      <div class="res-card">
        <h4>${NOMBRES_PARCIAL[p]}</h4>
        ${filasDetalle}
        <details class="prog-detalle-bloque" style="margin-top:8px;">
          <summary>Ver fechas — Tareas${listaPart ? ', Participación' : ''} y Asistencias</summary>
          <p class="field-hint" style="margin:8px 0 2px;">Tareas:</p>
          ${esFinal ? renderListaActividades(listaTareas, 'Sin tareas capturadas.') : renderListaTareas(listaTareas, faltantesTareas)}
          ${listaPart ? `<p class="field-hint" style="margin:10px 0 2px;">Participación:</p>${renderListaActividades(listaPart, 'Sin participación capturada.', false)}` : ''}
          <p class="field-hint" style="margin:10px 0 2px;">Asistencias:</p>${renderListaAsistencia(p)}
        </details>
        <div class="res-row res-total"><span>Total</span><strong>${r.total.toFixed(1)} / 100 pts</strong></div>
        ${r.total > 0 ? `<div class="res-row res-total"><span>Calificación del bloque</span><strong>${r.calif.pendiente ? `${r.calif.cruda.toFixed(2)} <small class="res-extra">— tu docente está revisando el redondeo</small>` : `${r.calif.oficial} / 10`}</strong></div>` : ''}
      </div>`;
  });

  cont.innerHTML = renderArchivos() + renderRetroalimentacion() + renderPractico() + html;
  cont.querySelectorAll('[data-arch]').forEach(b => b.addEventListener('click', () => bajarArchivoDocente(b)));
}

// Archivos que el docente le comparte al alumno (p. ej., su trabajo corregido en Word).
// La lista solo trae nombre y fecha; el contenido se descarga al tocar el botón.
function renderArchivos() {
  const L = datosCache.archivos || [];
  if (!L.length) return '';
  const f = t => t && t.seconds ? new Date(t.seconds * 1000).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }) : '';
  return `<div class="res-card retro-card" id="archivos-docente"><h4>📎 Archivos de tu maestro</h4>${L.map(a => `<div class="retro-item"><p class="retro-titulo">${esc(a.trabajo || 'Archivo')}${a.t ? ` · ${f(a.t)}` : ''}</p><p class="retro-texto">${esc(a.nota || 'Tu maestro te compartió este archivo.')}</p><button type="button" class="btn btn-small" data-arch="${esc(a.id)}">⬇ Descargar ${esc(a.nombre || 'archivo')}</button></div>`).join('')}</div>`;
}
async function bajarArchivoDocente(b) {
  const a = (datosCache.archivos || []).find(x => x.id === b.dataset.arch); if (!a) return;
  b.disabled = true; const txt = b.textContent; b.textContent = 'Descargando…';
  try {
    const s = await getDoc(doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'archivosContenido', a.id));
    if (!s.exists()) throw new Error('El archivo ya no está disponible.');
    const bin = atob(s.data().b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u], { type: a.tipo || 'application/octet-stream' })), el = document.createElement('a');
    el.href = url; el.download = a.nombre || 'archivo'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { alert('No se pudo descargar: ' + (e.message || e)); } finally { b.disabled = false; b.textContent = txt; }
}

// Examen práctico del Parcial 2 calificado con la rúbrica: nivel de cada criterio y comentario.
function renderPractico() {
  const d = (datosCache.practico || {}).p2;
  if (!d || (d.calificacion ?? null) === null || (!d.rubrica && !d.noPresento && !d.comentario)) return '';
  const NOM = { logrado: '✅ Logrado', proceso: '🟡 En proceso', insuficiente: '🔴 Insuficiente' };
  const filas = Object.entries(d.rubrica || {}).map(([c, n]) => `<li><b>${esc(c)}:</b> ${NOM[n] || esc(n)}</li>`).join('');
  return `<div class="res-card retro-card"><h4>Tu examen práctico · Práctica de cocina 3</h4>
    <p class="retro-titulo">${d.platillo ? esc(d.platillo) + ' · ' : ''}<strong>${d.calificacion}/10</strong>${d.noPresento ? ' (no te presentaste)' : ''}</p>
    ${filas ? `<ul class="retro-texto" style="margin:.3rem 0 .3rem 1.1rem">${filas}</ul>` : ''}
    ${d.comentario ? `<p class="retro-texto">${esc(d.comentario).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
}

// Comentarios del docente en cada entrega del proyecto (solo los ve el alumno
// con su nombre y PIN).
function renderRetroalimentacion() {
  const nombres = { entrega1: 'Entrega 1', entrega2: 'Entrega 2', entregaFinal: 'Entrega final' };
  const items = Object.keys(nombres).map(k => {
    const d = (datosCache.proyecto || {})[k];
    if (!d || !d.comentario) return '';
    const calif = d.calificacion !== undefined && d.calificacion !== null ? ` · <strong>${d.calificacion}/10</strong>` : '';
    return `<div class="retro-item"><p class="retro-titulo">${nombres[k]}${calif}</p><p class="retro-texto">${esc(d.comentario).replace(/\n/g, '<br>')}</p></div>`;
  }).join('');
  if (!items) return '';
  return `<div class="res-card retro-card" id="retroalimentacion"><h4>Retroalimentación de tu proyecto</h4>${items}</div>`;
}

function renderResumen() {
  const resultados = {};
  ['p1', 'p2', 'final'].forEach(p => { resultados[p] = calcularParcial(p, datosCache); });
  const cuatri = calcularCuatrimestreRedondeado(resultados, datosCache.redondeos);
  const texto = cuatri.calif.pendiente ? `${cuatri.calif.cruda.toFixed(2)} (en revisión)` : `${cuatri.calif.oficial} / 10`;
  document.getElementById('prog-resumen').innerHTML = `
    <div class="score-display">Calificación del cuatrimestre: ${texto}</div>
    <p class="field-hint">Se promedian Parcial 1 y Parcial 2 (ya redondeados) y ese resultado se promedia con el Examen Final. Redondeo: reprobatoria baja; .50 o menos baja; .60 o más sube.</p>
  `;
}

document.addEventListener('DOMContentLoaded', async () => {
  await cargarGrupos();
  const g = sessionStorage.getItem(SESSION_KEY);
  if (g) {
    try {
      sesion = JSON.parse(g);
      const snap = await getDoc(doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId));
      if (snap.exists()) { await entrar(); return; }
    } catch { /* sesión inválida */ }
    sessionStorage.removeItem(SESSION_KEY);
  }
});
