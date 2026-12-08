// admin.js — Panel docente de Origen de las Cocinas.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut,
  EmailAuthProvider, reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore, collection, doc, setDoc, deleteDoc, addDoc, getDoc, getDocs,
  query, orderBy, serverTimestamp, onSnapshot, updateDoc, deleteField
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";
import { JUEGOS_FINAL, ACTIVIDADES_PARCIAL, calcularParcial, calcularCuatrimestre, calcularCuatrimestreRedondeado, zonaDeDecision, textoCalificacion, NOMBRES_PARCIAL, NOMBRES_REDONDEO, TOPES } from "./calculo.js";
import { reporteGrupo, reporteAlumno, reporteExamenAlumno, reporteExamenGrupo } from "./reporte.js";
import { resumenGeneral } from "./resumen-tareas.js?v=2026111801";
import { resumenSemana } from "./resumen-semana.js?v=2026112001";
import { vistaRapida } from "./matriz.js?v=2026120801";
import { BASE, enEquipo, formacionDe, formaciones, ordenFormaciones, formacionDeTarea, equiposDe, tareasDeFormacion, urlUnir, qrSvg } from "./equipos.js";
import { wordMiPlato, numsDe as numsMiPlato, estadoEntrega as estadoMiPlato, slugArchivo, ORDEN as ORDEN_MP } from "./mi-plato-word.js?v=2026120302";
import { zipDocx, DocITES } from "./docx-ites.js?v=2026111202";
import { wordTarea } from "./tarea-word.js?v=2026120301";
import { FICHAS, sugerirFicha } from "./fichas-datos.js?v=2026111901";
import { TEMAS_TAREAS, TAREAS_DIG, califica, catalogoId, nombreCatalogo, sugerirAtlas, sugerirCuadro, MIN_PALABRAS_CELDA, sugerirDesarma, CUADRO_MM, CUADROS, INFLUENCIAS, sugerirInfluencias, ESPECIAS, FUSION, sugerirFusion, subregionDe, sugerirEspecias } from "./clase-datos.js?v=2026120401";
import { cierreDe, parcialDe, esAuto } from "./cierre-tareas.js?v=2026112702";
import { RECADOS, ORIGENES, LLEGADAS, INGS, CLAVE_RECADO, recadoDe, ingsDe, sugerirRecado, infoRecado, recadosDe } from "./recado-datos.js";
import { idFoto } from "./fotos.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Al abrir el panel, todas las listas de «Parcial» empiezan en el parcial en curso según la fecha
// (calendario del curso: examen del Parcial 1 el 15 de octubre y del Parcial 2 el 27 de noviembre).
// Bloque al que cuenta cada clase según su fecha, con su color: Parcial 1 (verde), Parcial 2 (azul) y Examen Final (dorado).
const bloqueDe = f => !f ? 'p2' : f <= '2026-10-15' ? 'p1' : f <= '2026-11-27' ? 'p2' : 'final';
const NOM_BLOQUE = { p1: ['P1', 'Cuenta para el Parcial 1'], p2: ['P2', 'Cuenta para el Parcial 2'], final: ['Final', 'Cuenta para el Examen Final'] };
const marcaParcial = (fecha, corta) => { const b = bloqueDe(fecha); return `<span class="td-parcial ${b}" title="${NOM_BLOQUE[b][1]}">${NOM_BLOQUE[b][corta ? 0 : 1]}</span>`; };
const BLOQUES_TD = [['final', 'Examen Final', 'Clases del 3 de diciembre en adelante. Sus tareas cuentan para la calificación final.'], ['p2', 'Parcial 2', 'Clases del 16 de octubre al 27 de noviembre. Ya cuentan para el Parcial 2.'], ['p1', 'Parcial 1', 'Clases hasta el 15 de octubre. Ya cuentan para el Parcial 1.']];
const parcialDeHoy = (hoy = new Date()) => { const d = hoy.toISOString().slice(0, 10); return d <= '2026-10-15' ? 'p1' : d <= '2026-11-27' ? 'p2' : 'final'; };
document.querySelectorAll('select').forEach(sel => { if ([...sel.options].some(o => o.value === 'p1')) { const p = parcialDeHoy(); if ([...sel.options].some(o => o.value === p)) sel.value = p; } });

// PARCIALES: usado únicamente para todo lo que depende de calculo.js
// (Historial, exportar CSV, resumen del alumno) — el Diagnóstico NO
// participa en ningún cálculo de calificación, así que NO va aquí.
const PARCIALES = ['p1', 'p2', 'final'];

// PARCIALES_EXAMEN: usado solo en la sección "Examen en línea" del panel,
// donde SÍ debe aparecer el Diagnóstico como una opción más para
// abrir/cerrar y revisar intentos — pero sin calificación oficial.
const PARCIALES_EXAMEN = ['diag', 'p1', 'p2', 'final'];
const ETIQUETAS_EXAMEN = { diag: 'Examen Diagnóstico', ...NOMBRES_PARCIAL };

const ETIQUETA_ESTADO = { presente: 'Presente', retardo: 'Retardo', justificado: 'Justificado', falta: 'Falta' };
const CICLO_ESTADO = { presente: 'retardo', retardo: 'justificado', justificado: 'falta', falta: 'presente' };

let grupoActivo = null;
let alumnosCache = [];

function on(id, evento, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(evento, fn);
  else console.warn(`[admin] No existe #${id} en este HTML.`);
  return el;
}
function escaparHTML(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }

function marcarResultado(botonId, msgId, exito, textoExito, textoError) {
  const boton = document.getElementById(botonId);
  if (boton) {
    boton.style.transition = 'background-color .15s ease, color .15s ease';
    boton.style.backgroundColor = exito ? '#4A5D3C' : '#A63D2F';
    boton.style.color = '#fff';
    setTimeout(() => { boton.style.backgroundColor = ''; boton.style.color = ''; }, 1100);
  }
  const msg = document.getElementById(msgId);
  if (msg) { msg.textContent = exito ? textoExito : textoError; msg.hidden = false; setTimeout(() => { msg.hidden = true; }, exito ? 3000 : 6000); }
}

// ---------- LOGIN ----------
onAuthStateChanged(auth, async user => {
  if (user) {
    document.getElementById('login-screen').hidden = true;
    document.getElementById('app-screen').hidden = false;
    await cargarGrupos();
    const select = document.getElementById('grupo-select');
    const guardado = localStorage.getItem('oc_grupo_activo');
    if (guardado && [...select.options].some(o => o.value === guardado)) select.value = guardado;
    if (select.value) {
      grupoActivo = select.value;
      localStorage.setItem('oc_grupo_activo', grupoActivo);
      await cargarAlumnos();
      cargarTabActiva();
    }
  } else {
    document.getElementById('login-screen').hidden = false;
    document.getElementById('app-screen').hidden = true;
  }
});

on('login-form', 'submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value;
  const errorEl = document.getElementById('login-error');
  errorEl.hidden = true;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    const MENSAJES = {
      'auth/user-not-found': 'Ese correo no está dado de alta en Firebase Authentication.',
      'auth/wrong-password': 'La contraseña no coincide con la de ese usuario.',
      'auth/invalid-credential': 'Correo o contraseña incorrectos, o el usuario no existe.',
      'auth/invalid-email': 'Ese correo no tiene un formato válido.',
      'auth/too-many-requests': 'Demasiados intentos fallidos — espera unos minutos.',
      'auth/network-request-failed': 'Falla de conexión a internet.',
    };
    errorEl.textContent = MENSAJES[err.code] || `No se pudo entrar (${err.code || err.message}).`;
    errorEl.hidden = false;
  }
});

on('btn-logout', 'click', () => signOut(auth));

document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
  cargarTabActiva();
}

function cargarTabActiva() {
  const btnActivo = document.querySelector('.tab-btn.active');
  if (!btnActivo) return;
  const tab = btnActivo.dataset.tab;
  // La tabla en vivo del examen solo escucha mientras esa pestaña está abierta.
  if (tab !== 'enlinea') detenerIntentosEnVivo();
  // Tabla de alumnos contra actividades, arriba de la captura de siempre.
  vistaRapida(tab, { db, grupoActivo, alumnos: alumnosCache, datosDeAlumno });
  if (tab === 'tareas') { cargarCatalogo('tareas'); cargarTareasDig(); }
  if (tab === 'concentrado') cargarConcentrado();
  if (tab === 'participacion') cargarCatalogo('participaciones');
  if (tab === 'proyecto') cargarProyecto();
  if (tab === 'equipos') cargarEquiposTab();
  if (tab === 'monitor') iniciarMonitor(); else detenerMonitor();
  if (tab === 'asistencia') cargarAsistencia();
  if (tab === 'uniformes') cargarUniformes();
  if (tab === 'enlinea') { cargarExamenesAbiertos(); cargarIntentos(); }
  if (tab === 'historial') cargarHistorial();
  if (tab === 'avisos') cargarAvisos();
}

// ---------- GRUPOS ----------
async function cargarGrupos() {
  const select = document.getElementById('grupo-select');
  const snap = await getDocs(query(collection(db, 'grupos'), orderBy('nombre')));
  select.innerHTML = '<option value="">— Elige un grupo —</option>';
  snap.forEach(d => { const opt = document.createElement('option'); opt.value = d.id; opt.textContent = d.data().nombre; select.appendChild(opt); });
}

on('btn-nuevo-grupo', 'click', crearGrupo);
on('grupo-select', 'change', async (e) => {
  grupoActivo = e.target.value || null;
  detenerIntentosEnVivo();
  if (grupoActivo) {
    localStorage.setItem('oc_grupo_activo', grupoActivo);
    await cargarAlumnos();
    cargarTabActiva();
  } else {
    localStorage.removeItem('oc_grupo_activo');
    renderAlumnos([]);
  }
});

async function crearGrupo() {
  const nombre = prompt('Nombre del nuevo grupo (ej. "Origen de las Cocinas — Vespertino A"):');
  if (!nombre || !nombre.trim()) return;
  const ref = await addDoc(collection(db, 'grupos'), { nombre: nombre.trim(), creado: serverTimestamp() });
  await cargarGrupos();
  document.getElementById('grupo-select').value = ref.id;
  grupoActivo = ref.id;
  localStorage.setItem('oc_grupo_activo', grupoActivo);
  cargarAlumnos();
}

on('btn-eliminar-grupo', 'click', eliminarGrupo);

async function eliminarGrupo() {
  if (!grupoActivo) { alert('Elige el grupo que quieres eliminar.'); return; }
  const select = document.getElementById('grupo-select');
  const nombreGrupo = select.options[select.selectedIndex].textContent;
  const ok = confirm(`¿ELIMINAR el grupo "${nombreGrupo}"?\n\nSe borrarán TODOS sus alumnos y calificaciones. Esto NO se puede deshacer.`);
  if (!ok) return;
  const pass = prompt('Para confirmar, escribe tu contraseña del panel docente:');
  if (!pass) return;
  try {
    const cred = EmailAuthProvider.credential(auth.currentUser.email, pass);
    await reauthenticateWithCredential(auth.currentUser, cred);
  } catch { alert('Contraseña incorrecta. No se eliminó nada.'); return; }

  const alumnosSnap = await getDocs(collection(db, 'grupos', grupoActivo, 'alumnos'));
  for (const alumnoDoc of alumnosSnap.docs) {
    const base = ['grupos', grupoActivo, 'alumnos', alumnoDoc.id];
    for (const sub of ['tareas', 'participaciones', 'asistencias', 'uniformes', 'examenes', 'practico', 'proyecto', 'intentos', 'actividades']) {
      const subSnap = await getDocs(collection(db, ...base, sub)).catch(() => null);
      if (subSnap) await Promise.all(subSnap.docs.map(d => deleteDoc(doc(db, ...base, sub, d.id))));
    }
    await deleteDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoDoc.id));
  }
  for (const sub of ['avisos', 'config', 'tareas_catalogo', 'participaciones_catalogo']) {
    const subSnap = await getDocs(collection(db, 'grupos', grupoActivo, sub)).catch(() => null);
    if (subSnap) await Promise.all(subSnap.docs.map(d => deleteDoc(doc(db, 'grupos', grupoActivo, sub, d.id))));
  }
  await deleteDoc(doc(db, 'grupos', grupoActivo));
  alert(`Grupo "${nombreGrupo}" eliminado.`);
  grupoActivo = null; alumnosCache = [];
  localStorage.removeItem('oc_grupo_activo');
  await cargarGrupos();
  renderAlumnos([]);
}

function nombreDelGrupo() {
  const select = document.getElementById('grupo-select');
  return select.options[select.selectedIndex]?.textContent || 'Sin grupo';
}

// ---------- ALUMNOS ----------
function slugNombre(nombre) {
  return nombre.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-');
}
function generarPIN() { return String(Math.floor(1000 + Math.random() * 9000)); }

on('form-alumno', 'submit', agregarAlumno);

async function cargarAlumnos() {
  if (!grupoActivo) return;
  const snap = await getDocs(query(collection(db, 'grupos', grupoActivo, 'alumnos'), orderBy('nombre')));
  // OJO: el id del documento va AL FINAL para que siempre gane. Antes iba
  // primero y, si el documento traía guardado un campo "id" (lo dejaba la
  // corrección de nombre), ese id VIEJO lo pisaba: el panel leía el
  // expediente del nombre anterior, ya vacío, y el alumno salía en ceros.
  alumnosCache = snap.docs.map(d => ({ ...d.data(), id: d.id }));
  autoCatalogo();
  renderAlumnos(alumnosCache);
  // Limpieza: se borra ese campo "id" sobrante de los alumnos que lo traigan.
  snap.docs.filter(d => 'id' in d.data()).forEach(d => {
    updateDoc(d.ref, { id: deleteField() }).catch(err => console.warn('No se pudo limpiar el campo id de', d.id, err));
  });
}

function renderAlumnos(lista) {
  const ul = document.getElementById('lista-alumnos');
  const empty = document.getElementById('alumnos-empty');
  ul.innerHTML = '';
  empty.hidden = lista.length > 0;
  lista.forEach(a => {
    const li = document.createElement('li');
    li.className = 'student-row';
    li.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}</span><span class="student-pin" title="PIN de acceso del alumno">PIN: ${escaparHTML(a.pin || '—')}</span><button type="button" class="btn-editar-student" data-id="${a.id}" title="Corregir el nombre">Editar</button><button type="button" class="btn-delete-student" data-id="${a.id}" title="Eliminar alumno">Eliminar</button>`;
    ul.appendChild(li);
  });
  ul.querySelectorAll('.btn-editar-student').forEach(btn => btn.addEventListener('click', () => editarNombreAlumno(btn.dataset.id)));
  ul.querySelectorAll('.btn-delete-student').forEach(btn => btn.addEventListener('click', () => eliminarAlumno(btn.dataset.id)));
}

async function agregarAlumno(e) {
  e.preventDefault();
  if (!grupoActivo) { alert('Primero elige o crea un grupo.'); return; }
  const input = document.getElementById('input-alumno-nombre');
  const nombre = input.value.trim();
  if (!nombre) return;
  let id = slugNombre(nombre);
  if (!id) { alert('Ese nombre no es válido.'); return; }
  let idFinal = id, sufijo = 2;
  while ((await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', idFinal))).exists()) { idFinal = `${id}-${sufijo}`; sufijo++; }
  const pin = generarPIN();
  await setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', idFinal), { nombre, pin, creado: serverTimestamp() });
  input.value = '';
  await cargarAlumnos();
  alert(`Alumno agregado.\n\nDale este PIN de acceso:\n\n${nombre} → PIN ${pin}`);
}

// Subcolecciones y documentos que forman el expediente de un alumno. Si al
// corregir el nombre cambia su identificador, todo esto se muda al nuevo.
const SUBCOLECCIONES_ALUMNO = ['tareas', 'participaciones', 'asistencias', 'uniformes', 'examenes', 'practico', 'proyecto', 'intentos', 'actividades'];

// Datos del alumno para guardar, sin el campo "id" (ese es el nombre del
// documento, no un dato; si se guarda, se queda con el valor viejo).
function sinId(alumno) { const { id, ...resto } = alumno; return resto; }

async function editarNombreAlumno(alumnoId) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  if (!alumno) return;
  const nuevo = prompt('Corrige el nombre completo del alumno:', alumno.nombre);
  if (nuevo === null) return;
  const nombre = nuevo.trim();
  if (!nombre) { alert('El nombre no puede quedar vacío.'); return; }
  if (nombre === alumno.nombre) return;

  const idNuevo = slugNombre(nombre);
  if (!idNuevo) { alert('Ese nombre no es válido.'); return; }

  // Caso sencillo: cambian acentos o mayúsculas, pero el identificador es el
  // mismo. Se corrige el texto y ya; no hay nada que mudar.
  if (idNuevo === alumnoId) {
    try { await setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId), { ...sinId(alumno), nombre, actualizado: serverTimestamp() }); }
    catch (err) { alert('No se pudo guardar: ' + (err.message || err)); return; }
    await cargarAlumnos();
    alert(`Nombre corregido a "${nombre}".`);
    return;
  }

  if ((await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', idNuevo))).exists()) {
    alert('Ya hay otro alumno con ese nombre en este grupo. Usa un nombre distinto.');
    return;
  }

  // Si el alumno está contestando un examen en este momento, su celular
  // seguiría guardando en el registro viejo y esas respuestas se perderían.
  // Se pide esperar a que entregue.
  try {
    const intentosSnap = await getDocs(collection(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'intentos'));
    const enCurso = intentosSnap.docs.filter(d => d.data().estado === 'en_curso');
    if (enCurso.length > 0) {
      alert(`${alumno.nombre} tiene un examen EN CURSO (${enCurso.map(d => ETIQUETAS_EXAMEN[d.id] || d.id).join(', ')}).\n\nEspera a que lo entregue y luego corrige el nombre. Si lo cambias ahora, sus respuestas se guardarían en el registro viejo.`);
      return;
    }
  } catch { /* si no se pudo revisar, se sigue con el aviso normal */ }

  const ok = confirm(`¿Cambiar "${alumno.nombre}" por "${nombre}"?\n\nSe moverá todo su expediente: tareas, participaciones, asistencias, exámenes, proyecto e intentos. No se pierde nada.\n\nIMPORTANTE: a partir de ahora el alumno entrará con su nombre corregido. Su PIN sigue siendo el mismo (${alumno.pin || '—'}). Avísale.`);
  if (!ok) return;

  const li = document.querySelector(`.btn-editar-student[data-id="${CSS.escape(alumnoId)}"]`)?.closest('li');
  let barra = null;
  if (li) {
    barra = document.createElement('div');
    barra.className = 'mudanza-barra';
    barra.innerHTML = '<div class="mudanza-track"><div class="mudanza-fill" style="width:0%"></div></div><span class="mudanza-texto">Preparando…</span>';
    li.appendChild(barra);
  }
  const avanzar = (pct, texto) => {
    if (!barra) return;
    barra.querySelector('.mudanza-fill').style.width = `${pct}%`;
    barra.querySelector('.mudanza-texto').textContent = texto;
  };

  const viejo = ['grupos', grupoActivo, 'alumnos', alumnoId];
  const nuevoBase = ['grupos', grupoActivo, 'alumnos', idNuevo];

  try {
    // 1) Se crea primero el alumno nuevo, conservando su PIN.
    avanzar(5, 'Creando el registro nuevo…');
    await setDoc(doc(db, ...nuevoBase), { ...sinId(alumno), nombre, creado: alumno.creado || serverTimestamp(), actualizado: serverTimestamp() });

    // 2) Se copia el expediente completo.
    const copiados = [];
    for (let i = 0; i < SUBCOLECCIONES_ALUMNO.length; i++) {
      const sub = SUBCOLECCIONES_ALUMNO[i];
      avanzar(10 + Math.round(i / SUBCOLECCIONES_ALUMNO.length * 70), `Copiando ${sub}…`);
      const snap = await getDocs(collection(db, ...viejo, sub)).catch(() => null);
      if (!snap) continue;
      for (const d of snap.docs) {
        await setDoc(doc(db, ...nuevoBase, sub, d.id), d.data());
        copiados.push([sub, d.id]);
      }
    }

    // 3) Se verifica que todo haya llegado ANTES de borrar nada.
    avanzar(85, 'Verificando…');
    for (const [sub, id] of copiados) {
      const chk = await getDoc(doc(db, ...nuevoBase, sub, id));
      if (!chk.exists()) throw new Error(`No se copió ${sub}/${id}. No se borró nada: el alumno original sigue completo.`);
    }

    // 4) Hasta aquí, el registro viejo se borra.
    avanzar(92, 'Quitando el registro anterior…');
    for (const sub of SUBCOLECCIONES_ALUMNO) {
      const snap = await getDocs(collection(db, ...viejo, sub)).catch(() => null);
      if (snap) await Promise.all(snap.docs.map(d => deleteDoc(doc(db, ...viejo, sub, d.id))));
    }
    await deleteDoc(doc(db, ...viejo));

    avanzar(100, 'Listo');
    await cargarAlumnos();
    alert(`Nombre corregido a "${nombre}".\n\nSe movieron ${copiados.length} registro(s) de su expediente. Recuérdale que ahora entra con su nombre corregido y el mismo PIN.`);
  } catch (err) {
    if (barra) barra.querySelector('.mudanza-texto').textContent = 'Error';
    alert('No se completó el cambio de nombre: ' + (err.message || err) + '\n\nEl alumno original NO se borró. Vuelve a intentarlo.');
    await cargarAlumnos();
  }
}

async function eliminarAlumno(alumnoId) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  if (!alumno) return;
  if (!confirm(`¿Eliminar a "${alumno.nombre}"? No se puede deshacer.`)) return;
  await deleteDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId));
  await cargarAlumnos();
}

// ---------- TAREAS Y PARTICIPACIÓN ----------
const CONFIG_TIPO = {
  tareas: { catalogo: 'tareas_catalogo', sub: 'tareas', parcialSelect: 'tareas-parcial', nombreInput: 'tarea-nombre', fechaInput: 'tarea-fecha', btnAgregar: 'btn-agregar-tarea', msgNueva: 'tarea-nueva-msg', listaCatalogo: 'tareas-catalogo-lista', emptyCatalogo: 'tareas-catalogo-empty', calificarWrap: 'tarea-calificar', calificarTitulo: 'tarea-calificar-titulo', calificarLista: 'tarea-calificar-lista', btnGuardarCalif: 'btn-guardar-tarea-calif', msgCalif: 'tarea-calif-msg' },
  participaciones: { catalogo: 'participaciones_catalogo', sub: 'participaciones', parcialSelect: 'part-parcial', nombreInput: 'part-nombre', fechaInput: 'part-fecha', btnAgregar: 'btn-agregar-part', msgNueva: 'part-nueva-msg', listaCatalogo: 'part-catalogo-lista', emptyCatalogo: 'part-catalogo-empty', calificarWrap: 'part-calificar', calificarTitulo: 'part-calificar-titulo', calificarLista: 'part-calificar-lista', btnGuardarCalif: 'btn-guardar-part-calif', msgCalif: 'part-calif-msg' },
};
let itemCalificandoId = { tareas: null, participaciones: null };

on('tareas-parcial', 'change', () => { cargarCatalogo('tareas'); vistaRapida('tareas', { db, grupoActivo, alumnos: alumnosCache, datosDeAlumno }); });
on('part-parcial', 'change', () => { cargarCatalogo('participaciones'); vistaRapida('participacion', { db, grupoActivo, alumnos: alumnosCache, datosDeAlumno }); });
on('btn-agregar-tarea', 'click', () => agregarItemCatalogo('tareas'));
on('btn-agregar-part', 'click', () => agregarItemCatalogo('participaciones'));
on('btn-guardar-tarea-calif', 'click', () => guardarCalificaciones('tareas'));
on('btn-guardar-part-calif', 'click', () => guardarCalificaciones('participaciones'));

async function agregarItemCatalogo(tipo) {
  const cfg = CONFIG_TIPO[tipo];
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const nombre = document.getElementById(cfg.nombreInput).value.trim();
  const fecha = document.getElementById(cfg.fechaInput).value;
  const parcial = document.getElementById(cfg.parcialSelect).value;
  if (!nombre) { alert('Escribe un nombre.'); return; }
  // Aviso importante: en cuanto una tarea entra al catálogo, empieza a contar
  // para la calificación. Quien no la entregue tendrá cero en ella.
  if (tipo === 'tareas') {
    const ok = confirm(`¿Agregar la tarea "${nombre}" al ${parcial === 'p1' ? 'Parcial 1' : parcial === 'p2' ? 'Parcial 2' : 'Examen Final'}?\n\nDesde este momento cuenta para la calificación: a quien no la entregue le contará como cero en el promedio de tareas.`);
    if (!ok) return;
  }
  try {
    await addDoc(collection(db, 'grupos', grupoActivo, cfg.catalogo), { nombre, fecha, parcial, creado: serverTimestamp() });
  } catch (err) { marcarResultado(cfg.btnAgregar, cfg.msgNueva, false, '', 'No se pudo agregar: ' + (err.message || err)); return; }
  document.getElementById(cfg.nombreInput).value = '';
  marcarResultado(cfg.btnAgregar, cfg.msgNueva, true, '✓ Agregada.', '');
  cargarCatalogo(tipo);
}

// ¿Cuántos alumnos ya tienen calificación (o están exentos) en cada tarea del catálogo? Para marcar en la lista
// cuáles ya se calificaron y cuáles faltan. Se lee una vez por alumno.
async function conteoCalificadas() {
  const cuenta = {};
  await Promise.all(alumnosCache.map(async a => {
    try { (await getDocs(collection(db, 'grupos', grupoActivo, 'alumnos', a.id, 'tareas'))).forEach(d => { const x = d.data(); if (x.exento || (x.calificacion !== undefined && x.calificacion !== null && x.calificacion !== '')) cuenta[d.id] = (cuenta[d.id] || 0) + 1; }); } catch { /* */ }
  }));
  return cuenta;
}
// Después de guardar calificaciones, se actualizan las marcas de las dos listas sin cerrar lo que está abierto.
async function refrescarMarcas() {
  const cuenta = await conteoCalificadas(), tot = alumnosCache.length;
  document.querySelectorAll('[data-marca]').forEach(el => { el.innerHTML = marcaCalificada(cuenta[el.dataset.marca] || 0, tot); });
  document.querySelectorAll('[data-btncal]').forEach(el => { const n = cuenta[el.dataset.btncal] || 0; el.textContent = textoBotonCal(n, tot, el.dataset.flecha || ''); el.classList.remove('cal-hecha', 'cal-medio'); const c = claseBotonCal(n, tot); if (c) el.classList.add(c); });
}
// El botón de calificar dice en qué va: «✅ Calificada», «Calificar · 12 de 21» o «Calificar».
const textoBotonCal = (n, total, flecha = '') => !total || !n ? 'Calificar' + flecha : n >= total ? '✅ Calificada' + flecha : `Calificar · ${n} de ${total}` + flecha;
const claseBotonCal = (n, total) => !total || !n ? '' : n >= total ? 'cal-hecha' : 'cal-medio';
const marcaCalificada = (n, total) => !total ? '' : n >= total ? '<span class="cal-marca si">✅ Calificada</span>' : n > 0 ? `<span class="cal-marca medio">🟡 ${n} de ${total} calificados</span>` : '<span class="cal-marca no">⏳ Sin calificar</span>';
async function cargarCatalogo(tipo) {
  const cfg = CONFIG_TIPO[tipo];
  const cont = document.getElementById(cfg.listaCatalogo);
  const empty = document.getElementById(cfg.emptyCatalogo);
  const calificarWrap = document.getElementById(cfg.calificarWrap);
  if (!cont) return;
  cont.innerHTML = '';
  calificarWrap.hidden = true;
  itemCalificandoId[tipo] = null;
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  const parcial = document.getElementById(cfg.parcialSelect).value;
  let items = [];
  try {
    const snap = await getDocs(collection(db, 'grupos', grupoActivo, cfg.catalogo));
    items = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => x.parcial === parcial).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  } catch { items = []; }
  empty.hidden = items.length > 0;
  if (items.length === 0) { empty.textContent = 'Sin registros en este parcial todavía.'; return; }
  // Nota de ayuda arriba de la lista, distinta para cada tipo.
  if (tipo === 'participaciones') {
    const nota = document.createElement('p');
    nota.className = 'field-hint';
    nota.style.margin = '0 0 10px';
    nota.textContent = 'La participación se marca con palomita: cuenta cuántas veces participó cada alumno, no con qué calificación. Desde el Parcial 2, 4 participaciones en clase dan 10 puntos; los otros 15 los dan las actividades de repaso que el alumno termina sin errores en el Aula Virtual.';
    cont.appendChild(nota);
  }
  // Para tareas, se recuerda cuántas hay: es el denominador del promedio.
  if (tipo === 'tareas') {
    const nota = document.createElement('p');
    nota.className = 'field-hint';
    nota.style.margin = '0 0 10px';
    nota.textContent = `Hay ${items.length} tarea(s) en este parcial. El promedio se saca sobre ese total: lo no entregado cuenta como cero.`;
    cont.appendChild(nota);
  }
  const cuenta = tipo === 'tareas' ? await conteoCalificadas() : null;
  items.forEach(item => {
    const row = document.createElement('button');
    row.type = 'button'; row.className = 'asis-row';
    row.innerHTML = `<span class="student-name">${escaparHTML(item.nombre)}${item.fecha ? ` <small class="res-extra">(${escaparHTML(item.fecha)})</small>` : ''}</span>${cuenta ? `<span data-marca="${escaparHTML(item.id)}">${marcaCalificada(cuenta[item.id] || 0, alumnosCache.length)}</span>` : ''}<span class="asis-estado-label ${cuenta ? claseBotonCal(cuenta[item.id] || 0, alumnosCache.length) : ''}" ${cuenta ? `data-btncal="${escaparHTML(item.id)}" data-flecha=" →"` : ''}>${cuenta ? textoBotonCal(cuenta[item.id] || 0, alumnosCache.length, ' →') : 'Calificar →'}</span>`;
    row.addEventListener('click', () => calificarItem(tipo, item));
    cont.appendChild(row);
  });
}

// Quita una tarea o participación del catálogo: deja de contar en el promedio. Las calificaciones ya
// capturadas no se borran (si se vuelve a agregar con el mismo nombre, regresan). Si es una tarea digital,
// queda marcada con noCat para que el panel no la vuelva a agregar solo.
async function quitarDelCatalogo(tipo, item) {
  const cfg = CONFIG_TIPO[tipo];
  if (!confirm(`¿Quitar «${item.nombre}» del catálogo?\n\nYa no contará para la calificación de nadie. Lo que ya calificaste no se borra.`)) return false;
  try {
    await deleteDoc(doc(db, 'grupos', grupoActivo, cfg.catalogo, item.id));
    const dig = String(item.id).startsWith('dig-') ? String(item.id).slice(4) : '';
    if (dig) await setDoc(doc(db, 'grupos', grupoActivo), { tareasDig: { [dig]: { noCat: true } } }, { merge: true });
    const v = await getDoc(doc(db, 'grupos', grupoActivo, cfg.catalogo, item.id));
    if (v.exists()) throw new Error('sigue en el catálogo');
  } catch (e) { console.error(e); alert('No se pudo quitar. Revisa tu conexión e inténtalo otra vez.'); return false; }
  alert(`✓ «${item.nombre}» ya no está en el catálogo.`);
  cargarCatalogo(tipo);
  return true;
}

async function calificarItem(tipo, item) {
  const cfg = CONFIG_TIPO[tipo];
  itemCalificandoId[tipo] = item.id;
  document.getElementById(cfg.calificarWrap).hidden = false;
  document.getElementById(cfg.calificarTitulo).textContent = `Calificar: ${item.nombre}`;
  const cont = document.getElementById(cfg.calificarLista);
  cont.innerHTML = '<p class="empty-inline">Cargando…</p>';
  const valores = {}, exentos = {}, comentarios = {};
  await Promise.all(alumnosCache.map(async (a) => {
    try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, cfg.sub, item.id)); valores[a.id] = snap.exists() ? snap.data().calificacion ?? '' : ''; exentos[a.id] = snap.exists() && !!snap.data().exento; comentarios[a.id] = snap.exists() ? (snap.data().comentario || '') : ''; }
    catch { valores[a.id] = ''; comentarios[a.id] = ''; }
  }));

  // La PARTICIPACIÓN se registra con palomita, no con número: lo que cuenta
  // es cuántas veces participó cada quien contra la meta del parcial, no qué
  // tan bien lo hizo. Las TAREAS sí se califican de 0 a 10.
  const esParticipacion = tipo === 'participaciones';
  // Si la tarea del catálogo es una tarea digital (dig-…), se calcula la calificación sugerida de cada alumno
  // con el mismo criterio de «Tareas digitales»: el docente la revisa y decide.
  const dig = tipo !== 'tareas' ? null : (String(item.id).startsWith('dig-') && TAREAS_DIG[String(item.id).slice(4)]) || Object.values(TAREAS_DIG).find(t => nombreCatalogo(t) === item.nombre) || null;
  let sugs = null;
  if (dig && califica(dig)) {
    cont.innerHTML = '<p class="empty-inline">Calculando la calificación sugerida de cada alumno…</p>';
    try { const { filas } = await reunirTareaDig(dig); sugs = Object.fromEntries(filas.map(x => [x.al.id, x])); } catch (e) { console.error(e); }
    if (itemCalificandoId[tipo] !== item.id) return;
  }

  cont.innerHTML = `<div class="quiz-actions" style="margin-bottom:12px; display:flex; gap:8px;"><button type="button" class="btn btn-ghost-dark btn-small" data-accion="marcar-diez">${esParticipacion ? 'Marcar a todos' : 'Marcar todos con 10'}</button><button type="button" class="btn btn-ghost-dark btn-small" data-accion="quitar-cat" style="margin-left:auto">🗑 Quitar del catálogo</button>${sugs ? '<button type="button" class="btn btn-ghost-dark btn-small" data-accion="usar-sug">Usar sugeridas en las vacías</button>' : ''}<button type="button" class="btn btn-ghost-dark btn-small" data-accion="limpiar-todos">${esParticipacion ? 'Quitar a todos (nadie participó)' : 'Limpiar todos'}</button></div>`;
  const filasCont = document.createElement('div');
  filasCont.id = `${cfg.calificarLista}-filas`;
  cont.appendChild(filasCont);
  alumnosCache.forEach(a => {
    const row = document.createElement('div');
    row.className = 'ens-row'; row.dataset.alumnoId = a.id;
    if (esParticipacion) {
      const marcado = valores[a.id] !== '' && valores[a.id] !== undefined && valores[a.id] !== null;
      row.innerHTML = `<label class="part-check" style="display:flex; align-items:center; gap:10px; width:100%; cursor:pointer;"><input type="checkbox" class="part-input" ${marcado ? 'checked' : ''} style="width:22px; height:22px; flex:none;"><span class="student-name">${escaparHTML(a.nombre)}</span></label>`;
    } else {
      const sg = sugs && sugs[a.id];
      row.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}${sg ? `<small class="sug-det">${escaparHTML(sg.sug.detalle)}${sg.entregado ? ' · ✓ entregada' : ' · no entregada'}</small>` : ''}</span>${sg ? `<button type="button" class="sug-chip" data-sug="${sg.sug.nota}" title="Toca para usarla">Sugerida <b>${sg.sug.nota}</b></button>` : ''}<input type="number" min="0" max="10" step="0.1" class="calif-input" value="${valores[a.id] ?? ''}" placeholder="0-10" ${exentos[a.id] ? 'disabled' : ''}><label class="ex-check" title="Falta justificada: esta tarea no le cuenta en el promedio"><input type="checkbox" class="ex-input" ${exentos[a.id] ? 'checked' : ''}> Exento</label><textarea class="proy-comentario" rows="2" placeholder="Comentarios para el alumno: qué salió bien y qué debe corregir (lo verá en Mi progreso)">${escaparHTML(comentarios[a.id] || '')}</textarea>`;
    }
    filasCont.appendChild(row);
    const chip = row.querySelector('.sug-chip'); if (chip) chip.addEventListener('click', () => { const i = row.querySelector('.calif-input'); if (!i.disabled) i.value = chip.dataset.sug; });
    const ex = row.querySelector('.ex-input'); if (ex) ex.addEventListener('change', () => { const i = row.querySelector('.calif-input'); i.disabled = ex.checked; if (ex.checked) i.value = ''; });
  });
  cont.querySelector('[data-accion="marcar-diez"]').addEventListener('click', () => {
    if (esParticipacion) filasCont.querySelectorAll('.part-input').forEach(inp => { inp.checked = true; });
    else filasCont.querySelectorAll('.calif-input:not(:disabled)').forEach(inp => { inp.value = '10'; });
  });
  cont.querySelector('[data-accion="quitar-cat"]').addEventListener('click', async () => {
    if (await quitarDelCatalogo(tipo, item)) { document.getElementById(cfg.calificarWrap).hidden = true; if (tipo === 'tareas') { try { cargarTareasDig(); } catch { /* */ } } }
  });
  const usar = cont.querySelector('[data-accion="usar-sug"]');
  if (usar) usar.addEventListener('click', () => filasCont.querySelectorAll('.ens-row').forEach(row => { const i = row.querySelector('.calif-input'), c = row.querySelector('.sug-chip'); if (c && i && !i.disabled && i.value === '') i.value = c.dataset.sug; }));
  cont.querySelector('[data-accion="limpiar-todos"]').addEventListener('click', () => {
    if (!confirm('¿Vaciar la captura de todos los alumnos para esta actividad?')) return;
    if (esParticipacion) filasCont.querySelectorAll('.part-input').forEach(inp => { inp.checked = false; });
    else filasCont.querySelectorAll('.calif-input').forEach(inp => { inp.value = ''; });
  });
  document.getElementById(cfg.calificarWrap).scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function guardarCalificaciones(tipo) {
  const cfg = CONFIG_TIPO[tipo];
  const itemId = itemCalificandoId[tipo];
  if (!grupoActivo || !itemId) { alert('Elige una tarea o actividad primero.'); return; }
  let item;
  try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, cfg.catalogo, itemId)); item = snap.data(); } catch { alert('No se pudo leer la tarea.'); return; }
  const filas = document.querySelectorAll(`#${cfg.calificarLista} .ens-row`);
  const escrituras = [];
  const esParticipacion = tipo === 'participaciones';
  filas.forEach(row => {
    const alumnoId = row.dataset.alumnoId;
    const ref = doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, cfg.sub, itemId);
    if (esParticipacion) {
      // Palomita puesta = participó. Se guarda con calificación 10 para que
      // los listados y el rubro combinado del Final la cuenten completa.
      const check = row.querySelector('.part-input');
      if (check && check.checked) {
        escrituras.push(setDoc(ref, { parcial: item.parcial, nombre: item.nombre, fecha: item.fecha, calificacion: 10, actualizado: serverTimestamp() }));
      } else {
        escrituras.push(deleteDoc(ref).catch(() => {}));
      }
      return;
    }
    const input = row.querySelector('.calif-input'), ex = row.querySelector('.ex-input');
    const comentario = (row.querySelector('.proy-comentario')?.value || '').trim();
    if (ex && ex.checked) { escrituras.push(setDoc(ref, { parcial: item.parcial, nombre: item.nombre, fecha: item.fecha, exento: true, ...(comentario ? { comentario } : {}), actualizado: serverTimestamp() })); }
    else if (input.value === '' && !comentario) { escrituras.push(deleteDoc(ref).catch(() => {})); }
    else {
      const calificacion = input.value === '' ? null : parseFloat(input.value);
      escrituras.push(setDoc(ref, { parcial: item.parcial, nombre: item.nombre, fecha: item.fecha, calificacion, comentario, actualizado: serverTimestamp() }));
    }
  });
  try { await Promise.all(escrituras); } catch (err) { marcarResultado(cfg.btnGuardarCalif, cfg.msgCalif, false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado(cfg.btnGuardarCalif, cfg.msgCalif, true, '✓ Calificaciones guardadas.', '');
  if (tipo === 'tareas') refrescarMarcas();
}

// ---------- ASISTENCIA ----------
let asistenciaEstados = {};
on('asis-fecha', 'change', cargarAsistencia);
on('asis-parcial', 'change', () => { cargarAsistencia(); vistaRapida('asistencia', { db, grupoActivo, alumnos: alumnosCache, datosDeAlumno }); });
on('btn-guardar-asistencia', 'click', guardarAsistencia);
const _hoy = new Date();
const elFecha = document.getElementById('asis-fecha');
if (elFecha) elFecha.valueAsDate = _hoy;

async function cargarAsistencia() {
  const cont = document.getElementById('asistencia-lista');
  const empty = document.getElementById('asistencia-empty');
  cont.innerHTML = '';
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  const fecha = document.getElementById('asis-fecha').value;
  asistenciaEstados = {};
  await Promise.all(alumnosCache.map(async (a) => {
    try { const ref = doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'asistencias', fecha); const snap = await getDoc(ref); asistenciaEstados[a.id] = snap.exists() ? snap.data().estado : 'presente'; }
    catch { asistenciaEstados[a.id] = 'presente'; }
  }));
  renderAsistenciaLista();
}

function renderAsistenciaLista() {
  const cont = document.getElementById('asistencia-lista');
  cont.innerHTML = '';
  alumnosCache.forEach(a => {
    const estado = asistenciaEstados[a.id] || 'presente';
    const row = document.createElement('button');
    row.type = 'button'; row.className = `asis-row asis-${estado}`;
    row.innerHTML = `<span class="asis-dot"></span><span class="student-name">${escaparHTML(a.nombre)}</span><span class="asis-estado-label">${ETIQUETA_ESTADO[estado]}</span>`;
    row.addEventListener('click', () => { asistenciaEstados[a.id] = CICLO_ESTADO[estado]; renderAsistenciaLista(); });
    cont.appendChild(row);
  });
}

async function guardarAsistencia() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const fecha = document.getElementById('asis-fecha').value;
  const parcial = document.getElementById('asis-parcial').value;
  if (!fecha) { alert('Elige una fecha.'); return; }
  try {
    await Promise.all(alumnosCache.map(a => {
      const ref = doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'asistencias', fecha);
      return setDoc(ref, { estado: asistenciaEstados[a.id] || 'presente', fecha, parcial, actualizado: serverTimestamp() });
    }));
  } catch (err) { marcarResultado('btn-guardar-asistencia', 'asis-msg', false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado('btn-guardar-asistencia', 'asis-msg', true, '✓ Asistencia guardada.', '');
}

// ---------- UNIFORMES ----------
on('unif-parcial', 'change', cargarUniformes);
on('btn-guardar-uniformes', 'click', guardarUniformes);

async function cargarUniformes() {
  const cont = document.getElementById('uniformes-lista');
  const empty = document.getElementById('uniformes-empty');
  cont.innerHTML = '';
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  const parcial = document.getElementById('unif-parcial').value;
  const valores = {};
  await Promise.all(alumnosCache.map(async (a) => {
    try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'uniformes', parcial)); valores[a.id] = snap.exists() ? (snap.data().faltas ?? 0) : 0; }
    catch { valores[a.id] = 0; }
  }));
  alumnosCache.forEach(a => {
    const row = document.createElement('div');
    row.className = 'ens-row'; row.dataset.alumnoId = a.id;
    row.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}</span><input type="number" min="0" step="1" class="calif-input" value="${valores[a.id]}" placeholder="Faltas">`;
    cont.appendChild(row);
  });
}

async function guardarUniformes() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const parcial = document.getElementById('unif-parcial').value;
  const filas = document.querySelectorAll('#uniformes-lista .ens-row');
  const escrituras = [];
  filas.forEach(row => {
    const alumnoId = row.dataset.alumnoId;
    const input = row.querySelector('.calif-input');
    const faltas = input.value === '' ? 0 : parseInt(input.value, 10);
    escrituras.push(setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'uniformes', parcial), { faltas, actualizado: serverTimestamp() }));
  });
  try { await Promise.all(escrituras); } catch (err) { marcarResultado('btn-guardar-uniformes', 'unif-msg', false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado('btn-guardar-uniformes', 'unif-msg', true, '✓ Uniformes guardados.', '');
}

// ---------- EXAMEN PRÁCTICO (solo Parcial 2) ----------
// La pestaña del examen práctico se captura únicamente desde la vista rápida
// de arriba. El bloque de abajo (una fila por alumno) quedó duplicado, así que
// se oculta en lugar de borrarlo del HTML, para no romper nada que lo busque.
function ocultarCapturaPracticoAntigua() {
  ['practico-lista', 'practico-empty', 'btn-guardar-practico', 'practico-msg']
    .forEach(id => { const el = document.getElementById(id); if (el) el.hidden = true; });
  // El texto de ayuda de esa sección también sobra: la vista rápida trae el suyo.
  const panel = document.getElementById('tab-practico');
  const ayuda = panel && panel.querySelector(':scope > .field-hint');
  if (ayuda) ayuda.hidden = true;
}
document.addEventListener('DOMContentLoaded', ocultarCapturaPracticoAntigua);

async function cargarPractico() {
  const cont = document.getElementById('practico-lista');
  const empty = document.getElementById('practico-empty');
  cont.innerHTML = '';
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  const valores = {};
  await Promise.all(alumnosCache.map(async (a) => {
    try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'practico', 'p2')); valores[a.id] = snap.exists() ? snap.data().calificacion : ''; }
    catch { valores[a.id] = ''; }
  }));
  alumnosCache.forEach(a => {
    const row = document.createElement('div');
    row.className = 'ens-row'; row.dataset.alumnoId = a.id;
    row.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}</span><input type="number" min="0" max="10" step="0.1" class="calif-input" value="${valores[a.id] ?? ''}" placeholder="0-10"><textarea class="proy-comentario" rows="2" placeholder="Comentarios para el alumno: qué salió bien y qué debe corregir (lo verá en Mi progreso)">${escaparHTML(comentarios[a.id] || '')}</textarea>`;
    cont.appendChild(row);
  });
}

async function guardarPractico() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const filas = document.querySelectorAll('#practico-lista .ens-row');
  const escrituras = [];
  filas.forEach(row => {
    const alumnoId = row.dataset.alumnoId;
    const input = row.querySelector('.calif-input');
    const calificacion = input.value === '' ? null : parseFloat(input.value);
    escrituras.push(setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'practico', 'p2'), { calificacion, actualizado: serverTimestamp() }));
  });
  try { await Promise.all(escrituras); } catch (err) { marcarResultado('btn-guardar-practico', 'practico-msg', false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado('btn-guardar-practico', 'practico-msg', true, '✓ Examen práctico guardado.', '');
}

// ---------- PROYECTO: MI PLATO, MI HISTORIA ----------
const ENTREGAS_PROYECTO = ['entrega1', 'entrega2', 'entregaFinal'];
ENTREGAS_PROYECTO.forEach(entrega => { on(`btn-guardar-${entrega}`, 'click', () => guardarEntregaProyecto(entrega)); });

// ---- Equipos (grupos/{g}/equipos/{id}; su trabajo en .../equipos/{id}/atlas/{tarea})
// Se arman por «formaciones»: cada vez que formas equipos (con QR o a mano) queda una
// formación, y cada tarea en equipo usa una (grupos/{g}.equiposTarea[tarea] = formación).
// Así reutilizas los mismos equipos en varias tareas o formas nuevos solo para una.
const LETRAS_COD = 'ACDEFHJKMNPRTUVWXY3479';
let ATLAS_DATA = null;
let EQUIPOS = [], eqUnsub = null, gEqUnsub = null, eqGrupo = null, G_DATA = {}, FSEL = BASE, QR_FID = BASE, NUEVA_PARA = '';
const ordenEq = (a, b) => (a.numero || 999) - (b.numero || 999) || (a.nombre || '').localeCompare(b.nombre || '', 'es');
const eqDeF = fid => equiposDe(EQUIPOS, fid).sort(ordenEq);
const nombreF = fid => (formaciones(G_DATA)[fid] || {}).nombre || 'Equipos';
const tareasF = fid => tareasDeFormacion(G_DATA, fid, TAREAS_DIG);
const nombreTareaCorto = a => `${a.tema} · ${a.nombre}`;
function codigoNuevo(usados) { let c; do { c = Array.from({ length: 4 }, () => LETRAS_COD[Math.floor(Math.random() * LETRAS_COD.length)]).join(''); } while (usados.has(c)); usados.add(c); return c; }
function escucharEquiposAdmin() {
  if (!grupoActivo) return;
  if (eqGrupo === grupoActivo && eqUnsub) return;
  if (eqUnsub) eqUnsub(); if (gEqUnsub) gEqUnsub();
  eqGrupo = grupoActivo; EQUIPOS = []; G_DATA = {}; FSEL = BASE;
  gEqUnsub = onSnapshot(doc(db, 'grupos', grupoActivo), sn => { G_DATA = sn.exists() ? sn.data() : {}; if (!formaciones(G_DATA)[FSEL]) FSEL = BASE; refrescarEquiposUI(); }, () => {});
  eqUnsub = onSnapshot(collection(db, 'grupos', grupoActivo, 'equipos'), sn => { EQUIPOS = sn.docs.map(d => ({ id: d.id, ...d.data() })).sort(ordenEq); refrescarEquiposUI(); }, () => {});
}
function refrescarEquiposUI() {
  pintarEquipos();
  pintarTdEquipos();
  if (!document.getElementById('qr-proyeccion').hidden) pintarProyeccion();
}
function cargarEquiposTab() {
  const cont = document.getElementById('equipos-lista'); if (!cont) return;
  if (!grupoActivo) { cont.innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  escucharEquiposAdmin(); pintarEquipos();
}
function irAEquipos(fid, nuevaPara) {
  FSEL = fid || FSEL; NUEVA_PARA = nuevaPara || '';
  const b = document.querySelector('.tab-btn[data-tab="equipos"]'); if (b) b.click();
  pintarEquipos();
  if (nuevaPara) { const f = document.getElementById('eqn-nombre'); if (f) setTimeout(() => f.focus(), 50); }
  document.getElementById('tab-equipos').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function pintarEquipos() {
  const lista = document.getElementById('equipos-lista'); if (!lista || !grupoActivo) return;
  const F = formaciones(G_DATA), f = F[FSEL] || F[BASE];
  // formaciones
  document.getElementById('eq-formaciones').innerHTML = ordenFormaciones(G_DATA).map(([fid, x]) => `<button type="button" class="chip-mon" data-f="${fid}" aria-pressed="${fid === FSEL}">${x.abiertas ? '🔓' : '🔒'} ${escaparHTML(x.nombre)} <small>· ${eqDeF(fid).length} equipo${eqDeF(fid).length === 1 ? '' : 's'}</small></button>`).join('')
    + `<button type="button" class="chip-mon eq-nueva-btn" id="eq-nueva-abrir" aria-pressed="${!!NUEVA_PARA || document.getElementById('eq-nueva').hidden === false}">➕ Formar equipos nuevos</button>`;
  document.querySelectorAll('#eq-formaciones [data-f]').forEach(b => b.addEventListener('click', () => { FSEL = b.dataset.f; NUEVA_PARA = ''; document.getElementById('eq-nueva').hidden = true; pintarFormEquipo(null); pintarEquipos(); }));
  document.getElementById('eq-nueva-abrir').addEventListener('click', () => { const n = document.getElementById('eq-nueva'); n.hidden = !n.hidden; if (!n.hidden) pintarNueva(); pintarEquipos(); });
  if (NUEVA_PARA) { document.getElementById('eq-nueva').hidden = false; pintarNueva(); }
  // cabecera de la formación elegida
  const usan = tareasF(FSEL);
  document.getElementById('eq-f-cab').innerHTML = `<div class="eq-f-tit"><h3 class="section-title" style="margin:0">👥 ${escaparHTML(f.nombre)}</h3><button type="button" class="btn btn-small" id="eq-f-ren">✏️ Renombrar</button>${FSEL !== BASE && !usan.length ? '<button type="button" class="btn btn-small" id="eq-f-del">Eliminar</button>' : ''}</div>
    <p class="eq-f-usan"><b>La usan:</b> ${usan.length ? usan.map(a => `<span class="eq-tag">${a.icono} ${escaparHTML(nombreTareaCorto(a))}</span>`).join(' ') : '<i>ninguna tarea todavía</i> (asígnala en Tareas → Tareas digitales, botón 👥)'}</p>`;
  document.getElementById('eq-f-ren').addEventListener('click', async () => {
    const n = prompt('Nombre de esta formación de equipos:', f.nombre); if (!n || !n.trim()) return;
    await setDoc(doc(db, 'grupos', grupoActivo), { formaciones: { [FSEL]: { nombre: n.trim() } } }, { merge: true });
  });
  const bd = document.getElementById('eq-f-del');
  if (bd) bd.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar «${f.nombre}» y sus ${eqDeF(FSEL).length} equipos? Ninguna tarea la usa.`)) return;
    const fid = FSEL; FSEL = BASE;
    await Promise.all(eqDeF(fid).map(e => deleteDoc(doc(db, 'grupos', grupoActivo, 'equipos', e.id))));
    await updateDoc(doc(db, 'grupos', grupoActivo), { [`formaciones.${fid}`]: deleteField() });
  });
  const ab = document.getElementById('eq-abierto');
  ab.setAttribute('aria-pressed', String(!!f.abiertas)); ab.textContent = f.abiertas ? '🔓 Inscripciones abiertas' : '🔒 Inscripciones cerradas';
  const mios = eqDeF(FSEL);
  const nombreDe = id => (alumnosCache.find(a => a.id === id) || {}).nombre || id;
  const enEq = new Set(mios.flatMap(e => e.integrantes || []));
  const sin = alumnosCache.filter(a => !enEq.has(a.id));
  document.getElementById('eq-sin-lista').textContent = sin.length ? sin.map(a => a.nombre).join(', ') : 'nadie, ¡todos tienen equipo!';
  lista.innerHTML = mios.length ? `<div class="equipos-grid">${mios.map(eq => {
    const n = (eq.integrantes || []).length, lleno = eq.max && n >= eq.max;
    return `<div class="equipo-card"><div class="eq-card-cab"><div><b>${escaparHTML(eq.nombre)}</b>${eq.codigo ? `<span class="eq-codigo">${escaparHTML(eq.codigo)}</span>` : ''}</div>${eq.codigo ? `<button type="button" class="eq-qr-mini" data-eq-qr="${eq.id}" title="Ver el QR en grande">${qrSvg(urlUnir(eq.codigo), { titulo: eq.nombre })}</button>` : ''}</div>
      <p class="eq-cupo ${lleno ? 'lleno' : ''}">${n}${eq.max ? ` de ${eq.max}` : ''} integrante${n === 1 && !eq.max ? '' : 's'}${lleno ? ' · completo' : ''}</p>
      <p>${(eq.integrantes || []).map(i => escaparHTML(nombreDe(i))).join(', ') || '<i>sin integrantes</i>'}</p>
      <div><button type="button" class="btn btn-small" data-eq-edit="${eq.id}">Editar</button> <button type="button" class="btn btn-small" data-eq-del="${eq.id}">Eliminar</button></div></div>`;
  }).join('')}</div>` : '<p class="empty-inline">Esta formación todavía no tiene equipos: genéralos con QR o ármalos a mano.</p>';
  if (!document.getElementById('equipo-id').value) pintarFormEquipo(null);
  lista.querySelectorAll('[data-eq-qr]').forEach(b => b.addEventListener('click', () => abrirProyeccion(FSEL, false, b.dataset.eqQr)));
  lista.querySelectorAll('[data-eq-edit]').forEach(b => b.addEventListener('click', () => { pintarFormEquipo(EQUIPOS.find(x => x.id === b.dataset.eqEdit)); document.getElementById('equipo-nombre').focus(); }));
  lista.querySelectorAll('[data-eq-del]').forEach(b => b.addEventListener('click', async () => {
    const eq = EQUIPOS.find(x => x.id === b.dataset.eqDel);
    if (!confirm(`¿Eliminar el equipo «${eq.nombre}»? Sus integrantes ya no verán el trabajo del equipo (lo que escribieron no se borra).`)) return;
    await deleteDoc(doc(db, 'grupos', grupoActivo, 'equipos', eq.id));
  }));
}
// formulario «Formar equipos nuevos»: nombre, para qué tarea, cuántos y de cuántos
function pintarNueva() {
  const caja = document.getElementById('eq-nueva'); if (caja._para === NUEVA_PARA && caja.innerHTML) return; caja._para = NUEVA_PARA;
  const equipo = Object.values(TAREAS_DIG).filter(enEquipo);
  const hoy = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
  const sug = NUEVA_PARA ? `Equipos para ${TAREAS_DIG[NUEVA_PARA].nombre}` : `Equipos del ${hoy}`;
  caja.innerHTML = `<h4 class="eq-sub" style="margin-top:0">➕ Formar equipos nuevos</h4>
    <p class="field-hint">Los equipos que ya tienes no se tocan: las tareas que los usan los siguen usando. Los nuevos tendrán sus propios códigos QR.</p>
    <label class="field-label" for="eqn-nombre">Nombre de esta formación</label><input id="eqn-nombre" type="text" maxlength="60" value="${escaparHTML(sug)}">
    <label class="field-label" for="eqn-tarea">¿Para qué tarea?</label><select id="eqn-tarea"><option value="">Ninguna por ahora (la asigno después)</option>${equipo.map(a => `<option value="${a.id}" ${a.id === NUEVA_PARA ? 'selected' : ''}>${escaparHTML(nombreTareaCorto(a))} — hoy usa «${escaparHTML(nombreF(formacionDeTarea(G_DATA, a.id)))}»</option>`).join('')}</select>
    <div class="eq-generar"><span>Generar</span><input id="eqn-n" type="number" min="1" max="20" value="6" aria-label="Número de equipos"><span>equipos de máximo</span><input id="eqn-max" type="number" min="1" max="15" value="4" aria-label="Máximo de integrantes"><span>integrantes, con código QR</span></div>
    <div class="equipo-botones"><button type="button" class="btn btn-primary" id="eqn-crear">Crear y generar los QR</button><button type="button" class="btn" id="eqn-cancelar">Cancelar</button></div>`;
  document.getElementById('eqn-cancelar').addEventListener('click', () => { NUEVA_PARA = ''; caja.hidden = true; caja._para = null; pintarEquipos(); });
  document.getElementById('eqn-crear').addEventListener('click', async () => {
    const nombre = document.getElementById('eqn-nombre').value.trim() || sug, tarea = document.getElementById('eqn-tarea').value;
    const n = Math.min(20, Math.max(1, parseInt(document.getElementById('eqn-n').value, 10) || 0)), max = Math.min(15, Math.max(1, parseInt(document.getElementById('eqn-max').value, 10) || 0));
    if (tarea && !confirm(`«${TAREAS_DIG[tarea].nombre}» va a usar estos equipos nuevos. Lo que ya hayan trabajado en ella con los equipos anteriores no se borra (vuelve a aparecer si regresas a esos equipos). ¿Continuar?`)) return;
    const fid = 'f' + Date.now().toString(36);
    await setDoc(doc(db, 'grupos', grupoActivo), { formaciones: { [fid]: { nombre, creada: Date.now(), abiertas: true } }, ...(tarea ? { equiposTarea: { [tarea]: fid } } : {}) }, { merge: true });
    await generarEquipos(fid, n, max);
    FSEL = fid; NUEVA_PARA = ''; caja.hidden = true; caja._para = null; pintarEquipos();
  });
}
async function generarEquipos(fid, n, max) {
  const base = Math.max(0, ...eqDeF(fid).map(x => x.numero || 0)), usados = new Set(EQUIPOS.map(e => e.codigo));
  await Promise.all(Array.from({ length: n }, (_, i) => setDoc(doc(db, 'grupos', grupoActivo, 'equipos', 'e' + Date.now().toString(36) + i),
    { nombre: `Equipo ${base + i + 1}`, numero: base + i + 1, codigo: codigoNuevo(usados), max, formacion: fid, integrantes: [], nombres: [], actualizado: serverTimestamp() })));
}
function pintarFormEquipo(eq) {
  document.getElementById('equipo-id').value = eq ? eq.id : '';
  document.getElementById('equipo-nombre').value = eq ? eq.nombre : '';
  document.getElementById('equipo-guardar').textContent = eq ? 'Guardar cambios' : 'Crear equipo';
  document.getElementById('equipo-cancelar').hidden = !eq;
  const enOtro = {}; eqDeF(FSEL).forEach(x => { if (!eq || x.id !== eq.id) (x.integrantes || []).forEach(i => { enOtro[i] = x.nombre; }); });
  const mios = new Set(eq ? eq.integrantes || [] : []);
  document.getElementById('equipo-alumnos').innerHTML = alumnosCache.map(a => `<label class="${enOtro[a.id] ? 'en-otro' : ''}"><input type="checkbox" value="${a.id}" ${mios.has(a.id) ? 'checked' : ''}> ${escaparHTML(a.nombre)}${enOtro[a.id] ? ` <small>(en «${escaparHTML(enOtro[a.id])}»)</small>` : ''}</label>`).join('');
}
const nombresDe = ids => ids.map(i => (alumnosCache.find(a => a.id === i) || {}).nombre || i);
on('equipo-cancelar', 'click', () => pintarFormEquipo(null));
on('equipo-form', 'submit', async ev => {
  ev.preventDefault();
  const msg = document.getElementById('equipo-msg');
  const nombre = document.getElementById('equipo-nombre').value.trim();
  const ids = [...document.querySelectorAll('#equipo-alumnos input:checked')].map(i => i.value);
  if (!nombre || !ids.length) { msg.textContent = 'Escribe el nombre del equipo y elige al menos un integrante.'; msg.hidden = false; return; }
  const idEd = document.getElementById('equipo-id').value, id = idEd || ('e' + Date.now().toString(36));
  const previo = EQUIPOS.find(x => x.id === idEd) || {}, fid = idEd ? formacionDe(previo) : FSEL;
  try {
    // en una misma formación, un alumno solo puede estar en un equipo: se quita de los demás
    await Promise.all(eqDeF(fid).filter(x => x.id !== id && (x.integrantes || []).some(i => ids.includes(i))).map(x => {
      const integ = x.integrantes.filter(i => !ids.includes(i));
      return updateDoc(doc(db, 'grupos', grupoActivo, 'equipos', x.id), { integrantes: integ, nombres: nombresDe(integ) });
    }));
    await setDoc(doc(db, 'grupos', grupoActivo, 'equipos', id), {
      nombre, integrantes: ids, nombres: nombresDe(ids), codigo: previo.codigo || codigoNuevo(new Set(EQUIPOS.map(e => e.codigo))), max: Math.max(previo.max || 0, ids.length) || ids.length,
      numero: previo.numero || (Math.max(0, ...eqDeF(fid).map(x => x.numero || 0)) + 1), formacion: fid, actualizado: serverTimestamp()
    }, { merge: true });
    pintarFormEquipo(null);
    msg.textContent = 'Equipo guardado ✓'; msg.hidden = false; setTimeout(() => { msg.hidden = true; }, 2500);
  } catch (e) { msg.textContent = 'No se pudo guardar: ' + (e.message || e); msg.hidden = false; }
});
on('eq-generar', 'click', async () => {
  if (!grupoActivo) return;
  const n = Math.min(20, Math.max(1, parseInt(document.getElementById('eq-n').value, 10) || 0)), max = Math.min(15, Math.max(1, parseInt(document.getElementById('eq-max').value, 10) || 0));
  if (!confirm(`¿Agregar ${n} equipo${n === 1 ? '' : 's'} de máximo ${max} integrantes a «${nombreF(FSEL)}», cada uno con su código QR?${eqDeF(FSEL).length ? ' Los equipos que ya tiene se conservan.' : ''}`)) return;
  await generarEquipos(FSEL, n, max);
  if (!formaciones(G_DATA)[FSEL].abiertas) await alternarInscripciones(FSEL, true);
});
async function alternarInscripciones(fid, valor) {
  const v = typeof valor === 'boolean' ? valor : !formaciones(G_DATA)[fid].abiertas;
  await setDoc(doc(db, 'grupos', grupoActivo), { formaciones: { [fid]: { abiertas: v } }, ...(fid === BASE ? { equiposAbiertos: v } : {}) }, { merge: true });
}
on('eq-abierto', 'click', () => alternarInscripciones(FSEL));
function pintarProyeccion() {
  const grid = document.getElementById('qr-grid'), solo = grid.dataset.solo || '';
  const conCod = eqDeF(QR_FID).filter(e => e.codigo && (!solo || e.id === solo));
  const usan = tareasF(QR_FID);
  document.getElementById('qr-tit').textContent = `Únete a tu equipo · ${nombreF(QR_FID)}`;
  document.getElementById('qr-sub').textContent = `${usan.length ? 'Para: ' + usan.map(a => a.nombre).join(', ') + '. ' : ''}Escanea el código de tu equipo con la cámara del celular, o entra a Tareas y escribe sus 4 letras.${formaciones(G_DATA)[QR_FID].abiertas ? '' : ' (Las inscripciones están cerradas.)'}`;
  grid.classList.toggle('qr-uno', !!solo);
  grid.innerHTML = conCod.length ? conCod.map(eq => { const n = (eq.integrantes || []).length; return `<div class="qr-card"><h3>${escaparHTML(eq.nombre)}</h3>${qrSvg(urlUnir(eq.codigo), { titulo: eq.nombre })}<p class="qr-cod">${escaparHTML(eq.codigo)}</p><p class="qr-cupo">${n}${eq.max ? ` / ${eq.max}` : ''} integrantes${eq.max && n >= eq.max ? ' · completo' : ''}</p></div>`; }).join('')
    : '<p>Primero genera los equipos de esta formación.</p>';
}
function abrirProyeccion(fid, imprimir, solo) {
  escucharEquiposAdmin();
  QR_FID = fid || FSEL; document.getElementById('qr-grid').dataset.solo = solo || '';
  pintarProyeccion(); document.getElementById('qr-proyeccion').hidden = false; document.body.classList.add('con-qr');
  if (imprimir) setTimeout(() => window.print(), 400);
}
on('eq-proyectar', 'click', () => abrirProyeccion(FSEL, false));
on('eq-imprimir', 'click', () => abrirProyeccion(FSEL, true));
on('qr-cerrar', 'click', () => { document.getElementById('qr-proyeccion').hidden = true; document.body.classList.remove('con-qr'); });
// en Tareas digitales: qué equipos usa cada tarea en equipo
function pintarTdEquipos() {
  document.querySelectorAll('[data-eqt]').forEach(b => { const fid = formacionDeTarea(G_DATA, b.dataset.eqt); b.innerHTML = `👥 ${escaparHTML(nombreF(fid))} <small>(${eqDeF(fid).length})</small>`; });
  const caja = document.querySelector('.td-eqbox'); if (caja) pintarTdCaja(caja);
}
function pintarTdCaja(caja) {
  const id = caja.dataset.t, a = TAREAS_DIG[id], fid = formacionDeTarea(G_DATA, id), f = formaciones(G_DATA)[fid];
  const act = document.activeElement; if (act && caja.contains(act) && act.tagName === 'SELECT') return;
  caja.innerHTML = `<p><b>${a.icono} ${escaparHTML(a.nombre)}</b> usa los equipos de:</p>
    <select class="td-eqsel" aria-label="Formación de equipos de esta tarea">${ordenFormaciones(G_DATA).map(([k, x]) => `<option value="${k}" ${k === fid ? 'selected' : ''}>${escaparHTML(x.nombre)} (${eqDeF(k).length} equipo${eqDeF(k).length === 1 ? '' : 's'})</option>`).join('')}</select>
    <p class="field-hint" style="margin:6px 0">${eqDeF(fid).length} equipo${eqDeF(fid).length === 1 ? '' : 's'} · inscripciones ${f.abiertas ? 'abiertas 🔓' : 'cerradas 🔒'}. Lo que un equipo trabaja en esta tarea se queda con ese equipo.</p>
    <div class="td-eqacc"><button type="button" class="btn btn-small btn-primary" data-x="nueva">➕ Formar equipos nuevos solo para esta tarea</button><button type="button" class="btn btn-small" data-x="proy">📽️ Proyectar sus QR</button><button type="button" class="btn btn-small" data-x="imp">🖨️ Imprimir</button><button type="button" class="btn btn-small" data-x="ab">${f.abiertas ? '🔒 Cerrar inscripciones' : '🔓 Abrir inscripciones'}</button><button type="button" class="btn btn-small" data-x="ver">Editar equipos →</button></div>`;
  caja.querySelector('.td-eqsel').addEventListener('change', async e => {
    const nf = e.target.value;
    if (!confirm(`¿«${a.nombre}» usará los equipos de «${nombreF(nf)}»? Lo que ya hayan trabajado con los equipos anteriores no se borra.`)) { e.target.value = fid; return; }
    await setDoc(doc(db, 'grupos', grupoActivo), { equiposTarea: { [id]: nf } }, { merge: true });
  });
  caja.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => {
    const x = b.dataset.x;
    if (x === 'nueva') irAEquipos(fid, id);
    else if (x === 'proy') abrirProyeccion(fid, false);
    else if (x === 'imp') abrirProyeccion(fid, true);
    else if (x === 'ab') alternarInscripciones(fid);
    else irAEquipos(fid);
  }));
}

// ---- Monitor en vivo de Mi atlas: equipos e individual, con mapas que se colorean al instante
const MON = { act: 'atlas', cu: 'cuadro-mm', clave: false, cont: 'africa', ver: 'todos', subs: [], datos: {}, equipos: [], grupo: null, reloj: null, abierto: null };
let MON_ATLAS = null, MON_PAIS = {};
// ---- Monitor: actividades agrupadas en «En equipo» e «Individuales», cada grupo con su desplegable (4 de diciembre).
// Los botones originales siguen ahí (ocultos) y hacen todo el trabajo; el desplegable solo los «toca».
function agruparMonitor(esIndividual, extrasIndividuales = []) {
  const ca = document.getElementById('mon-act'); if (!ca || ca._agrupado) return; ca._agrupado = true;
  const chips = [...ca.querySelectorAll('[data-a]')]; if (!chips.length) return;
  const grupos = [
    { id: 'eq', ico: '👥', nom: 'En equipo', items: chips.filter(b => !esIndividual(b)).map(b => ({ b, t: b.textContent.trim() })) },
    { id: 'ind', ico: '✍️', nom: 'Individuales', items: [...chips.filter(b => esIndividual(b)).map(b => ({ b, t: b.textContent.trim() })), ...extrasIndividuales.map(id => document.getElementById(id)).filter(Boolean).map(b => ({ b, t: b.textContent.trim() }))] },
  ].filter(g => g.items.length);
  grupos.forEach(g => g.items.forEach(it => it.b.classList.add('mon-oculto')));
  const ancla = chips[0];
  grupos.forEach(g => {
    const w = document.createElement('div'); w.className = 'mon-grupo';
    w.innerHTML = `<button type="button" class="chip-mon" data-grupo="${g.id}" aria-pressed="false">${g.ico} ${g.nom}</button>
      <select class="mon-grupo-sel" aria-label="${g.nom}">${g.items.map((it, k) => `<option value="${k}">${escaparHTML(it.t)}</option>`).join('')}</select>`;
    ancla.parentNode.insertBefore(w, ancla);
    const sel = w.querySelector('select'), bt = w.querySelector('button');
    sel.addEventListener('change', () => g.items[+sel.value].b.click());
    bt.addEventListener('click', () => g.items[+sel.value].b.click());
    g.w = w; g.sel = sel; g.bt = bt;
  });
  const sync = () => grupos.forEach(g => {
    const k = g.items.findIndex(it => it.b.getAttribute('aria-pressed') === 'true');
    if (g.bt.getAttribute('aria-pressed') !== String(k >= 0)) g.bt.setAttribute('aria-pressed', String(k >= 0));
    if (g.w.classList.contains('activo') !== (k >= 0)) g.w.classList.toggle('activo', k >= 0);
    if (k >= 0 && document.activeElement !== g.sel) g.sel.value = String(k);
  });
  new MutationObserver(ms => { if (ms.some(m => !m.target.dataset.grupo)) sync(); }).observe(ca, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  sync();
}
async function iniciarMonitor() {
  if (!grupoActivo) { document.getElementById('mon-grid').innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  if (!MON_ATLAS) {
    try { MON_ATLAS = ATLAS_DATA || await fetch('data/atlas.json').then(r => r.json()); } catch { document.getElementById('mon-grid').innerHTML = '<p class="empty-inline">No se pudo cargar el Atlas.</p>'; return; }
    Object.values(MON_ATLAS.regiones).forEach(r => r.paises.forEach(p => { MON_PAIS[p.id] = { n: p.n.replace(/ \(.*\)$/, ''), cont: r.cont }; }));
    const cc = document.getElementById('mon-conts');
    cc.innerHTML = Object.entries(MON_ATLAS.continentes).map(([k, c]) => `<button type="button" class="chip-mon" data-c="${k}" aria-pressed="${k === MON.cont}">${escaparHTML(c.nombre)}</button>`).join('');
    cc.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { MON.cont = b.dataset.c; cc.querySelectorAll('[data-c]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); suscribirEquiposCont(); pintarMonitor(true); }));
    document.querySelectorAll('#mon-ver [data-v]').forEach(b => b.addEventListener('click', () => { MON.ver = b.dataset.v; document.querySelectorAll('#mon-ver [data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); pintarMonitor(true); }));
    document.querySelectorAll('#mon-act [data-a]').forEach(b => b.addEventListener('click', () => {
      MON.act = b.dataset.a; MON.cu = b.dataset.cu || 'cuadro-mm'; pintarClaveCu(); document.querySelectorAll('#mon-act [data-a]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      document.getElementById('mon-expo').hidden = !['especias', 'recado'].includes(MON.act); document.getElementById('mon-r1').hidden = document.getElementById('mon-r2').hidden = MON.act !== 'recado';
      document.getElementById('mon-clave').hidden = MON.act !== 'cuadro'; document.getElementById('mon-votar').hidden = MON.act !== 'influencias'; document.getElementById('mon-resultados').hidden = MON.act !== 'influencias'; document.getElementById('mon-conts').hidden = MON.act !== 'atlas'; document.getElementById('mon-ver').querySelectorAll('[data-v]').forEach(x => { x.hidden = MON.act !== 'atlas'; });
      Object.keys(MON.datos).filter(k => k.startsWith('e:')).forEach(k => delete MON.datos[k]); suscribirEquiposCont(); pintarMonitor(true);
    }));
    document.getElementById('mon-juegos').addEventListener('click', () => jvEntrar('juegos'));
    document.getElementById('mon-tareas').addEventListener('click', () => jvEntrar('tareas'));
    agruparMonitor(b => b.dataset.a === 'atlas', ['mon-tareas']);
    document.querySelectorAll('#mon-act [data-a]').forEach(b => b.addEventListener('click', jvSalir));
    document.getElementById('mon-votar').addEventListener('click', async () => { const ab = MON.votacion === 'abierta'; if (ab && !confirm('¿Cerrar la votación? Los alumnos ya no podrán votar ni cambiar su voto.')) return; await setDoc(doc(db, 'grupos', grupoActivo), { votaciones: { [INFLUENCIAS.votacion]: ab ? 'cerrada' : 'abierta' } }, { merge: true }); });
    document.getElementById('mon-resultados').addEventListener('click', abrirResultados);
    document.getElementById('mon-expo').addEventListener('click', () => abrirExpo(0));
    document.getElementById('expo-cerrar').addEventListener('click', cerrarExpo);
    document.getElementById('expo-ant').addEventListener('click', () => moverExpo(-1));
    document.getElementById('expo-sig').addEventListener('click', () => moverExpo(1));
    document.addEventListener('keydown', e => { if (document.getElementById('expo-proy').hidden) return; if (e.key === 'ArrowRight') moverExpo(1); else if (e.key === 'ArrowLeft') moverExpo(-1); else if (e.key === 'Escape') cerrarExpo(); });
    document.getElementById('mon-qr').addEventListener('click', () => abrirProyeccion(formacionDeTarea(MON.g, monTarea()), false));
    document.getElementById('voto-cerrar').addEventListener('click', cerrarResultados);
    document.getElementById('mon-clave').addEventListener('click', async () => { await setDoc(doc(db, 'grupos', grupoActivo), { claves: { [CUA().clave]: !MON.clave } }, { merge: true }); });
    ['recado1', 'recado2'].forEach((k, i) => document.getElementById('mon-r' + (i + 1)).addEventListener('click', async () => { const on = !((MON.g.claves || {})[k]); await setDoc(doc(db, 'grupos', grupoActivo), { claves: { [k]: on } }, { merge: true }); }));
    document.getElementById('mon-full').addEventListener('click', e => { const on = document.body.classList.toggle('mon-completo'); e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.textContent = on ? '✕ Salir de pantalla completa' : '⛶ Pantalla completa'; });
    document.getElementById('mon-det-cerrar').addEventListener('click', cerrarDetalle);
    document.getElementById('mon-detalle').addEventListener('click', e => { if (e.target.id === 'mon-detalle') cerrarDetalle(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && MON.abierto) cerrarDetalle(); });
  }
  detenerMonitor();
  MON.grupo = grupoActivo; MON.datos = {}; MON.equipos = []; MON.todos = []; MON.g = {};
  const g = grupoActivo;
  // individual: un oyente por alumno
  alumnosCache.forEach(a => MON.subs.push(onSnapshot(doc(db, 'grupos', g, 'alumnos', a.id, 'atlas', 'mi-atlas'), sn => {
    MON.datos['a:' + a.id] = sn.exists() ? sn.data() : null; programarPintado('a:' + a.id);
  }, () => {})));
  // equipos
  MON.eqSub = onSnapshot(collection(db, 'grupos', g, 'equipos'), sn => {
    MON.todos = sn.docs.map(d => ({ id: d.id, ...d.data() }));
    suscribirEquiposCont(); pintarMonitor(true);
  }, () => {});
  MON.subs.push(onSnapshot(doc(db, 'grupos', g), sn => { MON.g = sn.exists() ? sn.data() : {}; if (monFiltrar()) { Object.keys(MON.datos).filter(k => k.startsWith('e:')).forEach(k => delete MON.datos[k]); suscribirEquiposCont(); pintarMonitor(true); } MON.votacion = sn.exists() ? ((sn.data().votaciones || {})[INFLUENCIAS.votacion] || 'cerrada') : 'cerrada'; const bv = document.getElementById('mon-votar'); bv.setAttribute('aria-pressed', String(MON.votacion === 'abierta')); bv.textContent = MON.votacion === 'abierta' ? '🔒 Cerrar votación' : '🗳️ Abrir votación'; pintarClaveCu(); const cl = (MON.g.claves || {}), r1 = document.getElementById('mon-r1'), r2 = document.getElementById('mon-r2'); r1.setAttribute('aria-pressed', String(!!cl.recado1)); r1.textContent = cl.recado1 ? '🔒 Ocultar clave 1' : '🔑 Liberar clave 1 · ingredientes y guisos'; r2.setAttribute('aria-pressed', String(!!cl.recado2)); r2.textContent = cl.recado2 ? '🔒 Ocultar clave 2' : '🔑 Liberar clave 2 · rutas'; }, () => {}));
  MON.reloj = setInterval(() => pintarTiempos(), 10000);
  pintarMonitor(true);
  if (JV.on) jvSuscribir();
}
// actividades de documento vivo (equipo o individual), a diferencia de Mi atlas
const monVivo = () => ['cuadro', 'influencias', 'especias', 'recado'].includes(MON.act);
// en el monitor solo aparecen los equipos que usa la tarea que estás viendo
const CUA = () => CUADROS[MON.cu] || CUADRO_MM;
function pintarClaveCu() { MON.clave = !!((MON.g || {}).claves || {})[CUA().clave]; const b = document.getElementById('mon-clave'); if (!b) return; b.setAttribute('aria-pressed', String(MON.clave)); b.textContent = MON.clave ? '🔒 Ocultar clave a los alumnos' : '🔑 Liberar clave'; }
const monTarea = () => MON.act === 'cuadro' ? MON.cu : MON.act === 'influencias' ? 'influencias' : MON.act === 'especias' ? 'especias' : MON.act === 'recado' ? 'recado' : 'atlas-' + MON.cont;
function monFiltrar() {
  const antes = MON.equipos.map(e => e.id).join();
  MON.equipos = equiposDe(MON.todos || [], formacionDeTarea(MON.g, monTarea())).sort(ordenEq);
  return antes !== MON.equipos.map(e => e.id).join();
}
function suscribirEquiposCont() {
  (MON.eqSubs || []).forEach(u => u()); MON.eqSubs = [];
  monFiltrar();
  const docAct = MON.act === 'cuadro' ? CUA().id : MON.act === 'influencias' ? INFLUENCIAS.id : MON.act === 'especias' ? ESPECIAS.id : MON.act === 'recado' ? RECADOS.id : MON.cont;
  MON.equipos.forEach(eq => MON.eqSubs.push(onSnapshot(doc(db, 'grupos', MON.grupo, 'equipos', eq.id, 'atlas', docAct), sn => {
    MON.datos['e:' + eq.id] = sn.exists() ? sn.data() : null; programarPintado('e:' + eq.id);
  }, () => {})));
  // quienes hacen el cuadro o las influencias solos (sin equipo): su trabajo vive en su cuenta
  Object.keys(MON.datos).filter(k => k.startsWith('i:')).forEach(k => delete MON.datos[k]);
  if (monVivo()) {
    const docInd = { cuadro: CUA().ind, influencias: 'tarea-influencias', especias: 'tarea-especias', recado: 'tarea-recado' }[MON.act];
    alumnosCache.forEach(a => MON.eqSubs.push(onSnapshot(doc(db, 'grupos', MON.grupo, 'alumnos', a.id, 'atlas', docInd), sn => {
      MON.datos['i:' + a.id] = sn.exists() ? { ...sn.data(), ultimoNombre: sn.data().ultimoNombre || a.nombre } : null; programarPintado('i:' + a.id);
    }, () => {})));
  }
}
function detenerMonitor() {
  jvDetener();
  document.body.classList.remove('mon-completo'); const mf = document.getElementById('mon-full'); if (mf) { mf.setAttribute('aria-pressed', 'false'); mf.textContent = '⛶ Pantalla completa'; }
  MON.subs.forEach(u => u()); MON.subs = []; (MON.eqSubs || []).forEach(u => u()); MON.eqSubs = [];
  if (MON.eqSub) { MON.eqSub(); MON.eqSub = null; }
  clearInterval(MON.reloj); MON.reloj = null;
}
// convierte los datos guardados a un formato común: {regiones:[...], asign, por, act, ultimo, autor}
function monVista(clave) {
  const d = MON.datos[clave]; if (!d) return null;
  if (clave.startsWith('e:')) {
    const regs = Object.entries(d.regiones || {}).map(([id, r]) => ({ ...r, id })).sort((a, b) => (a.orden || 0) - (b.orden || 0));
    return { regiones: regs, asign: d.asign || {}, por: d.por || {}, paises: d.paises || {}, act: d.actualizado, ultimo: d.ultimoCambio || '', autor: d.ultimoNombre || '' };
  }
  const c = ((d.datos || {}).conts || {})[MON.cont] || null;
  return { regiones: c ? c.regiones || [] : [], asign: c ? c.asign || {} : {}, por: {}, paises: c ? c.paises || {} : {}, act: d.actualizado, ultimo: d.ultimoCont === MON.cont || !d.ultimoCont ? (d.ultimoCambio || '') : '', autor: '', vacio: !c };
}
const MON_CAMPOS = [['clima', 'Clima y paisaje'], ['ingredientes', 'Ingredientes base'], ['platillos', 'Platillos'], ['tecnicas', 'Técnicas y utensilios'], ['historia', 'Historia e influencias'], ['dato', 'Dato curioso'], ['fuentes', 'Fuentes']];
function monMapa(v, clase) {
  const k = MON.cont, [x, y, w, h] = MON_ATLAS.mundo.cajas[k];
  const col = id => { const rid = v && v.asign[id]; const r = rid && v.regiones.find(z => z.id === rid); return r ? r.color : ''; };
  let s = `<svg class="${clase}" viewBox="${x - w * .03} ${y - h * .03} ${w * 1.06} ${h * 1.06}" aria-hidden="true">`;
  MON_ATLAS.mundo.paises.forEach(p => { if (p.i && MON_PAIS[p.i] && MON_PAIS[p.i].cont === k) { const c = col(p.i); s += `<path d="${p.d}" data-i="${p.i}"${c ? ` style="fill:${c}"` : ''}><title>${escaparHTML(MON_PAIS[p.i].n)}</title></path>`; } });
  MON_ATLAS.mundo.islas.forEach(i => { if (MON_PAIS[i.i] && MON_PAIS[i.i].cont === k) { const c = col(i.i); s += `<circle cx="${i.x}" cy="${i.y}" r="${w / 70}" data-i="${escaparHTML(i.i)}"${c ? ` style="fill:${c}"` : ''}/>`; } });
  return s + '</svg>';
}
function monStats(v) {
  const total = Object.values(MON_PAIS).filter(p => p.cont === MON.cont).length;
  const cl = v ? Object.keys(v.asign).filter(i => MON_PAIS[i] && MON_PAIS[i].cont === MON.cont).length : 0;
  const fi = v ? v.regiones.filter(r => MON_CAMPOS.filter(([f]) => (r[f] || '').trim()).length >= 4).length : 0;
  const pal = v ? v.regiones.reduce((s, r) => s + MON_CAMPOS.reduce((x, [f]) => x + ((r[f] || '').trim().match(/\S+/g) || []).length, 0), 0) : 0;
  return { total, cl, fi, pal, regs: v ? v.regiones.length : 0 };
}
function hace(ts) {
  if (!ts || !ts.toMillis) return { txt: 'sin actividad', cls: 'gris' };
  const s = Math.max(0, Math.round((Date.now() - ts.toMillis()) / 1000));
  const txt = s < 60 ? `hace ${s} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : ts.toDate().toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return { txt, cls: s < 120 ? 'verde' : s < 300 ? 'amarillo' : 'gris' };
}
function monTarjetas() {
  const out = [];
  if (monVivo()) {
    const sr = (eq, id) => MON.act === 'especias' ? `${subregionDe(eq, id)[1]} · ` : MON.act === 'recado' ? `${recDe(eq ? 'e:' + eq.id : 'a:' + id)[1]} · ` : '';
    MON.equipos.forEach(eq => out.push({ clave: 'e:' + eq.id, titulo: eq.nombre, sub: sr(eq) + ((eq.nombres || []).join(', ') || 'sin integrantes'), tipo: 'equipo' }));
    alumnosCache.forEach(a => { if (MON.datos['i:' + a.id]) out.push({ clave: 'i:' + a.id, titulo: a.nombre, sub: sr(null, a.id) + 'trabajo individual', tipo: 'alumno' }); });
    return out;
  }
  if (MON.ver !== 'individual') MON.equipos.forEach(eq => out.push({ clave: 'e:' + eq.id, titulo: eq.nombre, sub: (eq.nombres || []).join(', ') || 'sin integrantes', tipo: 'equipo' }));
  if (MON.ver !== 'equipos') alumnosCache.forEach(a => { const d = MON.datos['a:' + a.id]; if (d) out.push({ clave: 'a:' + a.id, titulo: a.nombre, sub: d.equipo ? `👥 ${d.equipo}` : 'trabajo individual', tipo: 'alumno' }); });
  return out;
}
let monPend = new Set(), monT = null;
function programarPintado(clave) { monPend.add(clave); clearTimeout(monT); monT = setTimeout(() => { const ks = [...monPend]; monPend.clear(); ks.forEach(actualizarTarjeta); if (MON.abierto && ks.includes(MON.abierto)) pintarDetalle(); pintarResumen(); }, 150); }
function pintarMonitor(todo) {
  const grid = document.getElementById('mon-grid'); if (!grid || MON.grupo !== grupoActivo && MON.grupo) return;
  const ts = monTarjetas();
  grid.innerHTML = ts.length ? ts.map(t => `<button type="button" class="mon-card" data-clave="${t.clave}"><div class="mon-card-cab"><span class="mon-tipo">${t.tipo === 'equipo' ? '👥' : '👤'}</span><div><b>${escaparHTML(t.titulo)}</b><small>${escaparHTML(t.sub)}</small></div><span class="mon-punto" data-punto></span></div>
      <div class="mon-mapa" data-mapa></div><div class="mon-barra"><i data-barra></i></div><p class="mon-num" data-num></p><p class="mon-ult" data-ult></p></button>`).join('')
    : MON.act === 'atlas' ? '<p class="empty-inline">Todavía no hay equipos ni alumnos trabajando en Mi atlas.</p>'
      : '<p class="empty-inline">Todavía no hay equipos para esta actividad ni alumnos trabajándola solos. Para formar los equipos toca <b>🔳 Códigos QR</b> (si ya existen) o ve a Tareas → Tareas digitales → 👥 de esta tarea → «Formar equipos nuevos».</p>';
  grid.querySelectorAll('.mon-card').forEach(b => { actualizarTarjeta(b.dataset.clave, true); b.addEventListener('click', () => abrirDetalle(b.dataset.clave)); });
  const pre = MON.act === 'atlas' ? 'a:' : 'i:';
  const sin = alumnosCache.filter(a => !MON.datos[pre + a.id] && !MON.equipos.some(e => (e.integrantes || []).includes(a.id)));
  document.getElementById('mon-sin').textContent = (MON.ver !== 'equipos' || MON.act !== 'atlas') && sin.length ? `Sin equipo y sin empezar ${MON.act === 'atlas' ? 'Mi atlas' : 'esta actividad'}: ${sin.map(a => a.nombre).join(', ')}.` : '';
  pintarResumen();
}
function actualizarTarjeta(clave, nuevo) {
  const card = document.querySelector(`.mon-card[data-clave="${clave}"]`);
  if (!card) { if ((clave.startsWith('a:') && MON.ver !== 'equipos' || clave.startsWith('i:')) && MON.datos[clave]) pintarMonitor(true); return; }
  if (MON.act === 'cuadro') return actualizarCuadro(card, clave, nuevo);
  if (MON.act === 'influencias') return actualizarInfluencias(card, clave, nuevo);
  if (MON.act === 'especias') return actualizarEspecias(card, clave, nuevo);
  if (MON.act === 'recado') return actualizarRecado(card, clave, nuevo);
  const v = monVista(clave), st = monStats(v);
  const mapa = card.querySelector('[data-mapa]');
  if (nuevo || !mapa.firstChild) mapa.innerHTML = monMapa(v, 'mon-svg');
  else mapa.querySelectorAll('[data-i]').forEach(e => { const rid = v && v.asign[e.dataset.i]; const r = rid && v.regiones.find(z => z.id === rid); const c = r ? r.color : ''; if (e.style.fill !== c) { e.style.fill = c; if (c) { e.classList.remove('mon-nuevo'); void e.getBBox; e.classList.add('mon-nuevo'); } } });
  card.querySelector('[data-barra]').style.width = (st.total ? Math.round(100 * st.cl / st.total) : 0) + '%';
  card.querySelector('[data-num]').innerHTML = `<b>${st.cl}/${st.total}</b> países · ${st.regs} ${st.regs === 1 ? 'región' : 'regiones'} · ${st.fi} ficha${st.fi === 1 ? '' : 's'} · ${st.pal} palabras`;
  const ul = card.querySelector('[data-ult]');
  ul.innerHTML = v && v.ultimo ? `✍️ ${v.autor ? `<b>${escaparHTML(v.autor)}</b> ` : ''}${escaparHTML(v.ultimo)}` : (v && !v.vacio ? '' : '<i>todavía no empieza este continente</i>');
  card.dataset.act = v && v.act && v.act.toMillis ? v.act.toMillis() : '';
  pintarTiempo(card, v ? v.act : null);
  if (!nuevo) { card.classList.remove('mon-latido'); void card.offsetWidth; card.classList.add('mon-latido'); }
}
// ---- cuadros comparativos (mexica–maya, Versalles–Topkapi) en el monitor
const cuFilas = () => CUA().filas.map(([f, t, , inv]) => [f, t, inv]);
const cuCols = () => CUA().columnas.map(([c], i) => [c, CUA().cortos[i], CUA().colores[i]]);
function actualizarCuadro(card, clave, nuevo) {
  const CU_FILAS = cuFilas(), CU_COLS = cuCols(), d = MON.datos[clave] || {}, cel = d.celdas || {};
  const ok = k => ((cel[k] || '').trim().match(/\S+/g) || []).length >= MIN_PALABRAS_CELDA;
  const llenas = CU_FILAS.flatMap(([f]) => CU_COLS.map(([c]) => ok(`${f}_${c}`))).filter(Boolean).length, total = CU_FILAS.length * CU_COLS.length;
  card.querySelector('[data-mapa]').innerHTML = `<div class="cu-mini">${CU_FILAS.map(([f]) => CU_COLS.map(([c, , col]) => `<i style="${ok(`${f}_${c}`) ? `background:${col}` : (cel[`${f}_${c}`] || '').trim() ? `background:${col};opacity:.35` : ''}"></i>`).join('')).join('')}</div>`;
  card.querySelector('[data-barra]').style.width = Math.round(100 * llenas / total) + '%';
  card.querySelector('[data-num]').innerHTML = `<b>${llenas}/${total}</b> celdas · sugerida <b>${sugerirCuadro(cel, CUA()).nota}</b>`;
  card.querySelector('[data-ult]').innerHTML = d.ultimoCambio ? `✍️ <b>${escaparHTML(d.ultimoNombre || '')}</b> ${escaparHTML(d.ultimoCambio)}` : '<i>todavía no empiezan</i>';
  pintarTiempo(card, d.actualizado || null);
  if (!nuevo) { card.classList.remove('mon-latido'); void card.offsetWidth; card.classList.add('mon-latido'); }
}
function actualizarInfluencias(card, clave, nuevo) {
  const d = MON.datos[clave] || {}, inf = d.inf || {};
  const si = INFLUENCIAS.lista.filter(([k]) => inf[k] && inf[k].si).length;
  card.querySelector('[data-mapa]').innerHTML = `<div class="in-mini"><p>${d.platillo ? `🍽️ <b>${escaparHTML(d.platillo)}</b>` : '<i>sin platillo</i>'}</p><div>${INFLUENCIAS.lista.map(([k, n, col]) => `<span title="${n}" style="${inf[k] && inf[k].si ? `background:${col};color:#fff` : ''}">${n.slice(0, 3)}</span>`).join('')}</div></div>`;
  card.querySelector('[data-barra]').style.width = Math.round(100 * si / 7) + '%';
  card.querySelector('[data-num]').innerHTML = `<b>${si}/7</b> influencias · ${sugerirInfluencias(d).detalle.split('·').pop().trim()}`;
  card.querySelector('[data-ult]').innerHTML = d.ultimoCambio ? `✍️ <b>${escaparHTML(d.ultimoNombre || '')}</b> ${escaparHTML(d.ultimoCambio)}` : '<i>todavía no empiezan</i>';
  pintarTiempo(card, d.actualizado || null);
  if (!nuevo) { card.classList.remove('mon-latido'); void card.offsetWidth; card.classList.add('mon-latido'); }
}
// ---- Las especias de Asia: tarjeta, ficha y proyección de las exposiciones
const subDe = clave => { const id = clave.slice(2), eq = clave.startsWith('e:') ? MON.equipos.find(e => e.id === id) : null; return subregionDe(eq, eq ? null : id); };
function actualizarEspecias(card, clave, nuevo) {
  const d = MON.datos[clave] || {}, c = d.campos || {}, [, sn, col] = subDe(clave);
  const pal = k => ((c[k] || '').trim().match(/\S+/g) || []).length;
  const listos = ESPECIAS.campos.filter(([k, , , min]) => k === 'fuente' ? (c[k] || '').trim() : pal(k) >= min).length;
  card.querySelector('[data-mapa]').innerHTML = `<div class="in-mini"><p style="color:${col}">🌶️ <b>${escaparHTML(sn)}</b></p><div>${ESPECIAS.campos.map(([k, t, , min]) => `<span title="${escaparHTML(t)}" style="${(k === 'fuente' ? (c[k] || '').trim() : pal(k) >= min) ? `background:${col};color:#fff` : ''}">${t.split(' ')[0]}</span>`).join('')}</div></div>`;
  card.querySelector('[data-barra]').style.width = Math.round(100 * listos / ESPECIAS.campos.length) + '%';
  card.querySelector('[data-num]').innerHTML = `<b>${listos}/${ESPECIAS.campos.length}</b> apartados · sugerida <b>${sugerirEspecias(d).nota}</b>${d.entregado ? ' · ✅ entregada' : ''}`;
  card.querySelector('[data-ult]').innerHTML = d.ultimoCambio ? `✍️ <b>${escaparHTML(d.ultimoNombre || '')}</b> ${escaparHTML(d.ultimoCambio)}` : '<i>todavía no empiezan</i>';
  pintarTiempo(card, d.actualizado || null);
  if (!nuevo) { card.classList.remove('mon-latido'); void card.offsetWidth; card.classList.add('mon-latido'); }
  if (!document.getElementById('expo-proy').hidden) pintarExpo();
}
function fichaEspeciasHTML(clave, grande) {
  const d = MON.datos[clave] || {}, c = d.campos || {}, por = d.por || {}, [, sn, col, pista] = subDe(clave);
  const e = x => escaparHTML(x || '').replace(/\n/g, '<br>');
  return `<div class="expo-ficha ${grande ? 'grande' : ''}" style="--c:${col}">${grande ? '' : `<p class="expo-sr"><b>${escaparHTML(sn)}</b> · ${escaparHTML(pista)}</p>`}
    ${ESPECIAS.campos.map(([k, t]) => `<section class="expo-c expo-${k}"><h4>${t}${por[k] && !grande ? ` <small class="mon-autor">✍️ ${escaparHTML(por[k])}</small>` : ''}</h4><p>${(c[k] || '').trim() ? e(c[k]) : '<span class="mon-vacio">—</span>'}</p></section>`).join('')}</div>`;
}
// ---- fotos de la exposición: se leen solo al abrir la ficha o proyectar (no en las tarjetas)
const FOTOS_MON = {};
async function cargarFotosMon(clave, forzar) {
  if (!forzar && clave in FOTOS_MON) return FOTOS_MON[clave];
  const id = clave.slice(2), eq = clave.startsWith('e:'), base = MON.act === 'recado' ? (eq ? RECADOS.id : 'tarea-recado') : (eq ? ESPECIAS.id : 'tarea-especias');
  const out = [];
  for (const i of [1, 2]) { try { const s = await getDoc(eq ? doc(db, 'grupos', MON.grupo, 'equipos', id, 'atlas', idFoto(base, i)) : doc(db, 'grupos', MON.grupo, 'alumnos', id, 'atlas', idFoto(base, i))); if (s.exists() && s.data().img) out.push(s.data()); } catch { /* */ } }
  FOTOS_MON[clave] = out; return out;
}
const fotosHTML = L => (L || []).map(f => `<figure class="expo-foto"><img src="${f.img}" alt="${escaparHTML(f.pie || 'Foto de la exposición')}">${(f.pie || '').trim() ? `<figcaption>${escaparHTML(f.pie)}</figcaption>` : ''}</figure>`).join('');
// ---- El recado campechano: tarjeta, ficha y proyección
// El recado de un equipo: el guardado en su trabajo (o el del sorteo). Si es el verde, también hace el blanco.
const recDe = clave => {
  const d = MON.datos[clave] || {}, id = clave.slice(2), eq = clave.startsWith('e:') ? MON.equipos.find(e => e.id === id) : null;
  const k = d.recado || recadoDe(eq, eq ? null : id)[0], L = recadosDe(k), [, , col, pista, otros] = infoRecado(k);
  return [k, L.map(x => infoRecado(x)[1]).join(' y '), col, L.length > 1 ? L.map(x => `${infoRecado(x)[1]}: ${infoRecado(x)[3]}`).join(' · ') : pista, otros];
};
const nomOr = k => (ORIGENES.find(x => x[0] === k) || [, ''])[1], colOr = k => (ORIGENES.find(x => x[0] === k) || [, , '#C9BFAE'])[2], nomLl = k => (LLEGADAS.find(x => x[0] === k) || [, ''])[1];
function actualizarRecado(card, clave, nuevo) {
  const d = MON.datos[clave] || {}, L = ingsDe(d), [, rn, col] = recDe(clave), sg = sugerirRecado(d);
  card.querySelector('[data-mapa]').innerHTML = `<div class="in-mini"><p style="color:${col === '#2B2622' ? '#555' : col}">🫙 <b>${escaparHTML(rn)}</b></p><div>${L.length ? L.map(x => `<span title="${escaparHTML(nomOr(x.o) || 'sin origen')}" style="${x.o ? `background:${colOr(x.o)};color:#fff` : ''}">${escaparHTML(x.n.slice(0, 12))}</span>`).join('') : '<i>sin ingredientes</i>'}</div></div>`;
  card.querySelector('[data-barra]').style.width = Math.round(10 * sg.nota) + '%';
  card.querySelector('[data-num]').innerHTML = `<b>${L.length}</b> ingredientes · ${L.filter(x => x.o && x.l).length} con origen · sugerida <b>${sg.nota}</b>${d.entregado ? ' · ✅ entregada' : ''}`;
  card.querySelector('[data-ult]').innerHTML = d.ultimoCambio ? `✍️ <b>${escaparHTML(d.ultimoNombre || '')}</b> ${escaparHTML(d.ultimoCambio)}` : '<i>todavía no empiezan</i>';
  pintarTiempo(card, d.actualizado || null);
  if (!nuevo) { card.classList.remove('mon-latido'); void card.offsetWidth; card.classList.add('mon-latido'); }
  if (!document.getElementById('expo-proy').hidden) pintarExpo();
}
function fichaRecadoHTML(clave, grande) {
  const d = MON.datos[clave] || {}, c = d.campos || {}, por = d.por || {}, L = ingsDe(d), [, rn, col, pista] = recDe(clave);
  const e = x => escaparHTML(x || '').replace(/\n/g, '<br>');
  const conts = [...new Set(L.map(x => x.o).filter(Boolean))];
  const [rk] = recDe(clave);
  return `<div class="expo-ficha re-ficha ${grande ? 'grande' : ''}" style="--c:${col}">${grande ? '' : `<p class="expo-sr"><b>${escaparHTML(rn)}</b> · ${escaparHTML(pista)}</p>
    <label class="re-cambiar">Cambiar el recado de este equipo: <select data-cambiar-recado="${escaparHTML(clave)}">${RECADOS.lista.map(([k, n]) => `<option value="${k}"${k === rk ? ' selected' : ''}>${escaparHTML(n)}${recadosDe(k).length > 1 ? ' (y blanco)' : ''}</option>`).join('')}</select></label>`}
    <div class="re-mon-conts">${conts.map(k => `<span style="background:${colOr(k)}">${escaparHTML(nomOr(k))} · ${L.filter(x => x.o === k).length}</span>`).join('')}</div>
    <div class="re-mon-ings">${L.length ? L.map(x => `<div class="re-mon-ing" style="--o:${colOr(x.o)}"><b>${escaparHTML(x.n)}</b> <small>${escaparHTML(nomOr(x.o) || 'sin origen')} · ${escaparHTML(nomLl(x.l) || 'sin llegada')}</small>${(x.ruta || '').trim() ? `<p>${e(x.ruta)}</p>` : ''}${x.por && !grande ? `<small class="mon-autor">✍️ ${escaparHTML(x.por)}</small>` : ''}</div>`).join('') : '<p class="mon-vacio">Todavía sin ingredientes.</p>'}</div>
    ${RECADOS.campos.map(([k, t]) => `<section class="expo-c"><h4>${t}${por[k] && !grande ? ` <small class="mon-autor">✍️ ${escaparHTML(por[k])}</small>` : ''}</h4><p>${(c[k] || '').trim() ? e(c[k]) : '<span class="mon-vacio">—</span>'}</p></section>`).join('')}
    ${grande ? '' : '<div class="expo-fotos" data-fotos></div>'}</div>`;
}
let EXPO = 0;
const expoClaves = () => monTarjetas().filter(t => MON.datos[t.clave]).map(t => t.clave)
  .sort((a, b) => MON.act === 'recado' ? RECADOS.lista.findIndex(x => x[0] === recDe(a)[0]) - RECADOS.lista.findIndex(x => x[0] === recDe(b)[0])
    : ESPECIAS.subregiones.findIndex(x => x[0] === subDe(a)[0]) - ESPECIAS.subregiones.findIndex(x => x[0] === subDe(b)[0]));
function abrirExpo(i) { Object.keys(FOTOS_MON).forEach(k => delete FOTOS_MON[k]); EXPO = i; document.getElementById('expo-proy').hidden = false; document.body.classList.add('con-qr'); pintarExpo(); }
function cerrarExpo() { document.getElementById('expo-proy').hidden = true; document.body.classList.remove('con-qr'); }
function moverExpo(d) { const n = expoClaves().length; if (!n) return; EXPO = (EXPO + d + n) % n; pintarExpo(); }
function pintarExpo() {
  const ks = expoClaves(), cuerpo = document.getElementById('expo-cuerpo');
  if (!ks.length) { document.getElementById('expo-tit').textContent = MON.act === 'recado' ? 'El recado campechano' : 'Las especias de Asia'; document.getElementById('expo-tit').style.color = ''; document.getElementById('expo-sub').textContent = ''; cuerpo.innerHTML = '<p>Todavía ningún equipo ha escrito su ficha.</p>'; return; }
  EXPO = Math.min(EXPO, ks.length - 1);
  const k = ks[EXPO], t = monTarjetas().find(x => x.clave === k) || { titulo: '' }, [, sn, col] = MON.act === 'recado' ? recDe(k) : subDe(k);
  const et = document.getElementById('expo-tit'); et.textContent = MON.act === 'recado' ? '🫙 ' + sn : sn; et.style.color = col;
  document.getElementById('expo-sub').textContent = `${t.titulo} · ${EXPO + 1} de ${ks.length} · usa ← → para cambiar de equipo`;
  const fotos = FOTOS_MON[k];
  cuerpo.innerHTML = `<div class="expo-con-fotos">${MON.act === 'recado' ? fichaRecadoHTML(k, true) : fichaEspeciasHTML(k, true)}${fotos && fotos.length ? `<div class="expo-fotos">${fotosHTML(fotos)}</div>` : ''}</div>`;
  if (!(k in FOTOS_MON)) cargarFotosMon(k).then(f => { if (f.length && !document.getElementById('expo-proy').hidden) pintarExpo(); });
}
// ---- resultados de la votación, en vivo para proyectar
let VOTOS = { subs: [], votos: {} };
function abrirResultados() {
  cerrarResultados(true);
  document.getElementById('voto-proy').hidden = false; document.body.classList.add('con-qr');
  alumnosCache.forEach(a => VOTOS.subs.push(onSnapshot(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'atlas', 'tarea-voto-influencias'), sn => { VOTOS.votos[a.id] = sn.exists() ? sn.data().voto : null; pintarResultados(); }, () => {})));
  pintarResultados();
}
function cerrarResultados(soloSubs) { VOTOS.subs.forEach(u => u()); VOTOS.subs = []; VOTOS.votos = {}; if (soloSubs !== true) { document.getElementById('voto-proy').hidden = true; document.body.classList.remove('con-qr'); } }
function pintarResultados() {
  const cuenta = {}; Object.values(VOTOS.votos).forEach(v => { if (v) cuenta[v] = (cuenta[v] || 0) + 1; });
  const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
  const filas = MON.equipos.map(eq => ({ eq, pl: (MON.datos['e:' + eq.id] || {}).platillo || '', n: cuenta[eq.id] || 0 })).filter(x => x.pl || x.n).sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...filas.map(x => x.n));
  document.getElementById('voto-total').textContent = `${total} voto${total === 1 ? '' : 's'} de ${alumnosCache.length} alumnos · ${MON.votacion === 'abierta' ? 'votación abierta' : 'votación cerrada'}`;
  document.getElementById('voto-barras').innerHTML = filas.length ? filas.map((x, i) => `<div class="voto-fila ${i === 0 && x.n ? 'lider' : ''}"><div class="voto-nom"><b>${escaparHTML(x.pl || '(sin platillo)')}</b><small>${escaparHTML(x.eq.nombre)}</small></div><div class="voto-barra"><i style="width:${Math.round(100 * x.n / max)}%"></i></div><span class="voto-n">${x.n}</span></div>`).join('') : '<p>Todavía ningún equipo eligió platillo.</p>';
}
function pintarTiempo(card, ts) { const h = hace(ts), p = card.querySelector('[data-punto]'); p.className = 'mon-punto ' + h.cls; p.textContent = h.txt; }
function actividadDe(clave) { if (monVivo()) return (MON.datos[clave] || {}).actualizado || null; const v = monVista(clave); return v ? v.act : null; }
function pintarTiempos() { document.querySelectorAll('.mon-card').forEach(c => pintarTiempo(c, actividadDe(c.dataset.clave))); pintarResumen(); }
function pintarResumen() {
  const el = document.getElementById('mon-resumen'); if (!el) return;
  const ts = monTarjetas(); const activos = ts.filter(t => hace(actividadDe(t.clave)).cls === 'verde').length;
  el.innerHTML = `<span class="mon-punto verde"></span> <b>${activos}</b> trabajando ahora (últimos 2 min) · ${ts.length} en total · ${MON.act === 'especias' ? 'Las especias de Asia' : MON.act === 'recado' ? 'El recado campechano' : MON.act === 'influencias' ? 'Siete influencias' : MON.act === 'cuadro' ? CUA().corto : escaparHTML(MON_ATLAS ? MON_ATLAS.continentes[MON.cont].nombre : '')} · 👥 ${escaparHTML((formaciones(MON.g)[formacionDeTarea(MON.g, monTarea())] || {}).nombre || '')}`;
}
function abrirDetalle(clave) { MON.abierto = clave; document.getElementById('mon-detalle').hidden = false; document.body.classList.add('con-qr'); pintarDetalle(true); }
function cerrarDetalle() { MON.abierto = null; document.getElementById('mon-detalle').hidden = true; document.body.classList.remove('con-qr'); }
function pintarDetalle(nuevo) {
  const clave = MON.abierto; if (!clave) return;
  if (MON.act === 'recado') {
    const t = monTarjetas().find(x => x.clave === clave) || { titulo: '', sub: '' }, d = MON.datos[clave] || {};
    document.getElementById('mon-det-titulo').textContent = t.titulo;
    document.getElementById('mon-det-sub').textContent = `${t.sub} · El recado campechano · ${hace(d.actualizado).txt} · sugerida ${sugerirRecado(d).nota}`;
    document.getElementById('mon-det-cuerpo').innerHTML = fichaRecadoHTML(clave);
    cargarFotosMon(clave).then(f => { if (MON.abierto === clave) { const z = document.querySelector('#mon-det-cuerpo [data-fotos]'); if (z) z.innerHTML = fotosHTML(f); } });
    const sel = document.querySelector('#mon-det-cuerpo [data-cambiar-recado]');
    if (sel) sel.addEventListener('change', async () => {
      const id = clave.slice(2), eq = clave.startsWith('e:');
      if (!confirm(`¿Cambiarle el recado a «${t.titulo}»? Lo que ya escribieron se conserva.`)) { sel.value = recDe(clave)[0]; return; }
      const ref = eq ? doc(db, 'grupos', MON.grupo, 'equipos', id, 'atlas', RECADOS.id) : doc(db, 'grupos', MON.grupo, 'alumnos', id, 'atlas', 'tarea-recado');
      try { await setDoc(ref, { recado: sel.value }, { merge: true }); } catch (e) { alert('No se pudo cambiar: ' + (e.message || e)); }
    });
    return;
  }
  if (MON.act === 'especias') {
    const t = monTarjetas().find(x => x.clave === clave) || { titulo: '', sub: '' }, d = MON.datos[clave] || {};
    document.getElementById('mon-det-titulo').textContent = t.titulo;
    document.getElementById('mon-det-sub').textContent = `${t.sub} · Las especias de Asia · ${hace(d.actualizado).txt} · sugerida ${sugerirEspecias(d).nota}`;
    document.getElementById('mon-det-cuerpo').innerHTML = fichaEspeciasHTML(clave) + '<div class="expo-fotos" data-fotos></div>';
    cargarFotosMon(clave, nuevo).then(f => { if (MON.abierto === clave) { const z = document.querySelector('#mon-det-cuerpo [data-fotos]'); if (z) z.innerHTML = fotosHTML(f); } });
    return;
  }
  if (MON.act === 'influencias') {
    const t = monTarjetas().find(x => x.clave === clave) || { titulo: '', sub: '' }, d = MON.datos[clave] || {}, inf = d.inf || {}, por = d.por || {};
    const e = x => escaparHTML(x || '').replace(/\n/g, '<br>');
    document.getElementById('mon-det-titulo').textContent = `${t.titulo}${d.platillo ? ' · ' + d.platillo : ''}`;
    document.getElementById('mon-det-sub').textContent = `${t.sub} · Siete influencias · ${hace(d.actualizado).txt}`;
    document.getElementById('mon-det-cuerpo').innerHTML = `<div class="taller-tabla-wrap"><table class="cu-det"><thead><tr><th>Influencia</th><th>¿Está?</th><th>Evidencia</th></tr></thead><tbody>${INFLUENCIAS.lista.map(([k, n, col]) => { const v = inf[k] || {}; return `<tr><th style="border-left:5px solid ${col}">${n}${por[k] ? `<br><small class="mon-autor">✍️ ${escaparHTML(por[k])}</small>` : ''}</th><td>${v.si === true ? '<b style="color:#3F7A4F">Sí</b>' : v.si === false ? 'No' : '—'}</td><td>${(v.ev || '').trim() ? e(v.ev) : '<span class="mon-vacio">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>
      <h4>Argumento ${por.argumento ? `<small class="mon-autor">✍️ ${escaparHTML(por.argumento)}</small>` : ''}</h4><p>${(d.argumento || '').trim() ? e(d.argumento) : '<span class="mon-vacio">—</span>'}</p>`;
    return;
  }
  if (MON.act === 'cuadro') {
    const CU_FILAS = cuFilas(), CU_COLS = cuCols();
    const t = monTarjetas().find(x => x.clave === clave) || { titulo: '', sub: '' }, d = MON.datos[clave] || {}, cel = d.celdas || {}, por = d.por || {};
    document.getElementById('mon-det-titulo').textContent = t.titulo;
    document.getElementById('mon-det-sub').textContent = `${t.sub} · ${CUA().corto} · ${hace(d.actualizado).txt}`;
    const e = x => escaparHTML(x || '').replace(/\n/g, '<br>');
    document.getElementById('mon-det-cuerpo').innerHTML = `<div class="taller-tabla-wrap"><table class="cu-det"><thead><tr><th></th>${CU_COLS.map(([, n, col]) => `<th style="color:${col}">${n}</th>`).join('')}</tr></thead><tbody>${CU_FILAS.map(([f, n, inv]) => `<tr><th>${inv ? '🔎 ' : ''}${n}${inv ? `<br><small class="mon-autor">📚 ${(cel[f + '_fuente'] || '').trim() ? escaparHTML(cel[f + '_fuente']) : '<i>sin fuente</i>'}</small>` : ''}</th>${CU_COLS.map(([c]) => { const k = `${f}_${c}`; return `<td>${(cel[k] || '').trim() ? e(cel[k]) : '<span class="mon-vacio">—</span>'}${por[k] ? `<br><small class="mon-autor">✍️ ${escaparHTML(por[k])}</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    return;
  }
  const t = monTarjetas().find(x => x.clave === clave) || { titulo: '', sub: '' }, v = monVista(clave), st = monStats(v);
  document.getElementById('mon-det-titulo').textContent = t.titulo;
  document.getElementById('mon-det-sub').textContent = `${t.sub} · ${MON_ATLAS.continentes[MON.cont].nombre} · ${st.cl}/${st.total} países · ${hace(v && v.act).txt}`;
  const cuerpo = document.getElementById('mon-det-cuerpo');
  const abiertas = new Set([...cuerpo.querySelectorAll('details[open]')].map(d => d.dataset.id));
  const e = x => escaparHTML(x || '').replace(/\n/g, '<br>');
  cuerpo.innerHTML = `<div class="mon-det-grid"><div class="mon-det-mapa">${monMapa(v, 'mon-svg grande')}${v && v.ultimo ? `<p class="mon-ult">✍️ ${v.autor ? `<b>${escaparHTML(v.autor)}</b> ` : ''}${escaparHTML(v.ultimo)}</p>` : ''}</div>
    <div class="mon-det-fichas">${v && v.regiones.length ? v.regiones.map(r => {
      const ps = Object.entries(v.asign).filter(([, x]) => x === r.id).map(([i]) => (MON_PAIS[i] || {}).n || i).sort((a, b) => a.localeCompare(b, 'es'));
      const por = v.por[r.id] || {}, llenos = MON_CAMPOS.filter(([f]) => (r[f] || '').trim()).length;
      return `<details data-id="${r.id}" ${abiertas.has(r.id) || nuevo && v.regiones.length <= 2 ? 'open' : ''} style="--c:${escaparHTML(r.color)}"><summary><i></i><b>${escaparHTML(r.nombre)}</b><small>${ps.length} países · ${llenos}/7</small></summary>
        <p><b>Países:</b> ${escaparHTML(ps.join(', ') || '—')}</p>${MON_CAMPOS.map(([f, tt]) => `<p><b>${tt}</b>${por[f] ? ` <small class="mon-autor">✍️ ${escaparHTML(por[f])}</small>` : ''}<br>${(r[f] || '').trim() ? e(r[f]) : '<span class="mon-vacio">—</span>'}</p>`).join('')}</details>`;
    }).join('') : '<p class="empty-inline">Todavía no crean regiones en este continente.</p>'}</div></div>`;
}

// Prórroga: abrirle una tarea a un solo alumno hasta la fecha que diga el docente (grupos/{g}.tareasDig.{id}.extra.{alumnoId}).
function pintarProrroga(caja, id, est) {
  const ex = (est[id] && est[id].extra) || {}, d = new Date(Date.now() + 86400000), pre = `${d.toLocaleDateString('en-CA')}T23:59`;
  const fmt = v => new Date(v).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const vig = Object.entries(ex).filter(([, v]) => v && Date.parse(v) > Date.now());
  caja.innerHTML = `<p class="field-hint">Ábrele <b>${escaparHTML(nombreCatalogo(TAREAS_DIG[id]))}</b> solo a un alumno: por ejemplo, si faltó con justificante. Los demás siguen con la tarea cerrada.</p>
    <div class="td-pro-form"><select id="tp-al"><option value="">— Elige al alumno —</option>${alumnosCache.map(a => `<option value="${escaparHTML(a.id)}">${escaparHTML(a.nombre)}</option>`).join('')}</select>
      <label>hasta <input type="datetime-local" id="tp-hasta" value="${pre}"></label><button type="button" class="btn btn-small btn-primary" id="tp-ok">Abrirle la tarea</button></div>
    ${vig.length ? `<ul class="td-pro-lista">${vig.map(([al, v]) => `<li>👤 <b>${escaparHTML((alumnosCache.find(a => a.id === al) || {}).nombre || al)}</b> · abierta hasta ${escaparHTML(fmt(v))} <button type="button" class="btn btn-small" data-quitar="${escaparHTML(al)}">Quitar</button></li>`).join('')}</ul>` : '<p class="field-hint">Nadie tiene prórroga en esta tarea.</p>'}`;
  const guardar = async (al, v) => { await setDoc(doc(db, 'grupos', grupoActivo), { tareasDig: { [id]: { extra: { [al]: v } } } }, { merge: true }); await cargarTareasDig(); const b = document.querySelector(`[data-pro="${id}"]`); if (b) b.click(); };
  caja.querySelector('#tp-ok').addEventListener('click', () => {
    const al = caja.querySelector('#tp-al').value, v = caja.querySelector('#tp-hasta').value;
    if (!al) { alert('Elige al alumno.'); return; }
    if (!v || Date.parse(v) <= Date.now()) { alert('La fecha límite debe ser posterior a este momento.'); return; }
    guardar(al, v);
  });
  caja.querySelectorAll('[data-quitar]').forEach(x => x.addEventListener('click', () => guardar(x.dataset.quitar, '')));
}
// Las tareas digitales de las clases desde el 19 de noviembre entran solas al catálogo el día de su clase.
let AUTO_CAT = '';
async function autoCatalogo() {
  const g = grupoActivo, hoy = new Date().toLocaleDateString('en-CA');
  if (!g || AUTO_CAT === g + hoy) return;
  try {
    const sn = await getDocs(collection(db, 'grupos', g, 'tareas_catalogo')), ya = new Set(sn.docs.map(d => d.id));
    let td = {}; try { td = ((await getDoc(doc(db, 'grupos', g))).data() || {}).tareasDig || {}; } catch { /* */ }
    const nuevas = Object.values(TAREAS_DIG).filter(a => califica(a) && esAuto(a) && a.fecha <= hoy && !ya.has(catalogoId(a.id)) && !(td[a.id] && td[a.id].noCat));
    await Promise.all(nuevas.map(a => setDoc(doc(db, 'grupos', g, 'tareas_catalogo', catalogoId(a.id)), { nombre: nombreCatalogo(a), fecha: a.fecha, parcial: parcialDe(a.fecha), digital: a.id, auto: true, creado: serverTimestamp() })));
    AUTO_CAT = g + hoy;
    if (nuevas.length && g === grupoActivo) { try { cargarCatalogo('tareas'); } catch { /* */ } }
  } catch (e) { console.warn('No se pudo agregar al catálogo:', e); }
}
// ---- Tareas digitales: catálogo, abrir/cerrar y calificar con sugerencia
let TD_ATLAS = null;
async function cargarTareasDig() {
  const cont = document.getElementById('td-lista'); if (!cont) return;
  if (!grupoActivo) { cont.innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  cont.innerHTML = '<p class="empty-inline">Cargando…</p>';
  let est = {}, enCat = new Set();
  try { const g = await getDoc(doc(db, 'grupos', grupoActivo)); est = (g.exists() && g.data().tareasDig) || {}; } catch { /* */ }
  try { const sn = await getDocs(collection(db, 'grupos', grupoActivo, 'tareas_catalogo')); sn.forEach(d => { if (d.id.startsWith('dig-')) enCat.add(d.id); }); } catch { /* */ }
  const cuenta = await conteoCalificadas();
  // La clase de hoy (o la próxima) resalta, con un botón para ir directo a ella
  const d0 = new Date(), HOY = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
  const deHoy = TEMAS_TAREAS.find(t => t.fecha === HOY), prox = deHoy ? null : TEMAS_TAREAS.find(t => t.fecha > HOY), dest = deHoy || prox;
  cont.innerHTML = (dest ? `<button type="button" class="btn btn-small td-ir-hoy" id="td-ir-hoy">${deHoy ? '★ Ir a la clase de hoy' : '→ Ir a la próxima clase'} · ${escaparHTML(dest.fechaTexto)}</button>` : '') + BLOQUES_TD.filter(([pk]) => TEMAS_TAREAS.some(t => bloqueDe(t.fecha) === pk)).map(([pk, nom, nota]) => `<details class="td-bloque ${pk}"${pk === 'final' ? ' open' : ''}><summary><span class="td-bloque-tit">${nom}</span> <small>${TEMAS_TAREAS.filter(t => bloqueDe(t.fecha) === pk).length} clases</small></summary><p class="field-hint">${nota}</p>${TEMAS_TAREAS.filter(t => bloqueDe(t.fecha) === pk).map(t => `<div class="td-tema${t === dest ? ' td-destacada' : ''}"${t === dest ? ' id="td-hoy"' : ''}><p class="td-tit">${t === dest ? `<span class="td-marca-hoy">${deHoy ? '★ Hoy' : 'Próxima clase'}</span> ` : ''}<b>${escaparHTML(t.tema)} · ${escaparHTML(t.titulo)}</b> <small>${escaparHTML(t.fechaTexto)}</small> ${marcaParcial(t.fecha)}</p>${t.acts.some(califica) ? '' : '<p class="field-hint">Solo juegos en vivo: cuentan para la participación del Final.</p>'}${t.acts.filter(califica).map(a => {
    const cat = enCat.has(catalogoId(a.id)), auto = esAuto(TAREAS_DIG[a.id]) && !(est[a.id] && 'cierre' in est[a.id]), cierre = cierreDe(est[a.id], TAREAS_DIG[a.id]), pro = Object.entries((est[a.id] && est[a.id].extra) || {}).filter(([, v]) => v && Date.parse(v) > Date.now()).length, vencida = !!cierre && Date.now() > Date.parse(cierre), ab = !(est[a.id] && est[a.id].abierta === false) && !vencida;
    return `<div class="td-fila"><span class="td-nom">${a.icono} ${escaparHTML(a.nombre)} ${marcaParcial(t.fecha, true)}${cat ? ` <span data-marca="${catalogoId(a.id)}">${marcaCalificada(cuenta[catalogoId(a.id)] || 0, alumnosCache.length)}</span>` : ''}</span>
      <label class="td-cierre" title="${auto ? 'Automático: cierra a las 23:59 del día de la clase. Cámbiala si quieres otra fecha; vacía, la cierras tú.' : 'Fecha y hora límite: la tarea se cierra sola. Déjala vacía para cerrarla tú.'}"><span>⏰ Cierra${auto ? ' <small class="td-auto">auto</small>' : ''}</span><input type="datetime-local" data-cierre="${a.id}" value="${escaparHTML(cierre)}"></label>
      <button type="button" class="btn btn-small td-cat ${cat ? 'si' : ''}" data-cat="${a.id}" title="${cat ? 'Toca para quitarla del catálogo' : 'Toca para que cuente en la calificación'}">${cat ? '✓ En el catálogo' : '+ Agregar al catálogo'}</button>
      <button type="button" class="btn btn-small td-ab ${ab ? 'si' : 'no'}" data-ab="${a.id}">${ab ? '🔓 Abierta' : vencida ? '🔒 Cerrada (venció)' : '🔒 Cerrada'}</button>
      ${enEquipo(a) ? `<button type="button" class="btn btn-small td-eq" data-eqt="${a.id}" aria-expanded="false">👥 Equipos</button>` : ''}
      <button type="button" class="btn btn-small td-pro${pro ? ' si' : ''}" data-pro="${a.id}" aria-expanded="false" title="Abrir esta tarea solo a un alumno (falta justificada u otra razón)">👤 Prórroga${pro ? ` (${pro})` : ''}</button>
      <button type="button" class="btn btn-small btn-primary ${cat ? claseBotonCal(cuenta[catalogoId(a.id)] || 0, alumnosCache.length) : ''}" data-cal="${a.id}" ${cat ? `data-btncal="${catalogoId(a.id)}"` : ''}>${cat ? textoBotonCal(cuenta[catalogoId(a.id)] || 0, alumnosCache.length) : 'Calificar'}</button></div>`;
  }).join('')}</div>`).join('')}</details>`).join('');
  const irHoy = document.getElementById('td-ir-hoy'); if (irHoy) irHoy.addEventListener('click', () => document.getElementById('td-hoy').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  cont.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', async () => {
    const a = TAREAS_DIG[b.dataset.cat];
    if (enCat.has(catalogoId(a.id))) { if (await quitarDelCatalogo('tareas', { id: catalogoId(a.id), nombre: nombreCatalogo(a) })) { cargarTareasDig(); } return; }
    if (!confirm(`¿Agregar «${nombreCatalogo(a)}» a las tareas del ${parcialDe(a.fecha) === 'final' ? 'Examen Final' : 'Parcial 2'}?\n\nDesde este momento cuenta para la calificación: a quien no la entregue le contará como cero en el promedio de tareas.`)) return;
    await setDoc(doc(db, 'grupos', grupoActivo, 'tareas_catalogo', catalogoId(a.id)), { nombre: nombreCatalogo(a), fecha: a.fecha, parcial: parcialDe(a.fecha), digital: a.id, creado: serverTimestamp() });
    await setDoc(doc(db, 'grupos', grupoActivo), { tareasDig: { [a.id]: { noCat: false } } }, { merge: true }).catch(() => {});
    cargarTareasDig(); cargarCatalogo('tareas');
  }));
  cont.querySelectorAll('[data-ab]').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.ab, c = cierreDe(est[id], TAREAS_DIG[id]), venc = !!c && Date.now() > Date.parse(c), ab = !(est[id] && est[id].abierta === false) && !venc;
    if (ab && !confirm('¿Cerrar la tarea? Los alumnos ya no podrán hacer cambios (lo que llevan se conserva).')) return;
    if (!ab && venc && !confirm('Esta tarea se cerró porque pasó su fecha límite. ¿Abrirla otra vez? Se quitará la fecha límite.')) return;
    await setDoc(doc(db, 'grupos', grupoActivo), { tareasDig: { [id]: { abierta: !ab, ...(venc ? { cierre: '' } : {}) } } }, { merge: true });
    cargarTareasDig();
  }));
  cont.querySelectorAll('[data-cierre]').forEach(i => i.addEventListener('change', async () => {
    await setDoc(doc(db, 'grupos', grupoActivo), { tareasDig: { [i.dataset.cierre]: { cierre: i.value || '', ...(i.value && Date.parse(i.value) > Date.now() ? { abierta: true } : {}) } } }, { merge: true });
    cargarTareasDig();
  }));
  escucharEquiposAdmin(); pintarTdEquipos();
  cont.querySelectorAll('[data-eqt]').forEach(b => b.addEventListener('click', () => {
    const previa = cont.querySelector('.td-eqbox'), mismo = previa && previa.dataset.t === b.dataset.eqt;
    if (previa) previa.remove(); cont.querySelectorAll('[data-eqt]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    if (mismo) return;
    const caja = document.createElement('div'); caja.className = 'td-eqbox'; caja.dataset.t = b.dataset.eqt;
    b.closest('.td-fila').after(caja); b.setAttribute('aria-expanded', 'true'); pintarTdCaja(caja);
  }));
  cont.querySelectorAll('[data-pro]').forEach(b => b.addEventListener('click', () => {
    const previa = cont.querySelector('.td-probox'), mismo = previa && previa.dataset.t === b.dataset.pro;
    if (previa) previa.remove(); cont.querySelectorAll('[data-pro]').forEach(x => x.setAttribute('aria-expanded', 'false'));
    if (mismo) return;
    const id = b.dataset.pro, caja = document.createElement('div'); caja.className = 'td-probox'; caja.dataset.t = id;
    b.closest('.td-fila').after(caja); b.setAttribute('aria-expanded', 'true'); pintarProrroga(caja, id, est);
  }));
  cont.querySelectorAll('[data-cal]').forEach(b => b.addEventListener('click', () => calificarTareaDig(TAREAS_DIG[b.dataset.cal], enCat.has(catalogoId(b.dataset.cal)))));
}
// ¿Escribió algo este alumno en el trabajo del equipo? Se ve en «aportes» (desde nov 2026) y, para
// trabajos anteriores, en los «por» (quién escribió por último cada campo) y en el último autor.
function aporteDe(d, al) {
  if (!d) return { si: false, n: 0 };
  let n = 0;
  const contar = v => { if (typeof v === 'string') { if (v === al.nombre) n++; } else if (v && typeof v === 'object') Object.values(v).forEach(contar); };
  const andar = o => { if (!o || typeof o !== 'object') return; Object.entries(o).forEach(([k, v]) => { if (k === 'por') contar(v); else if (v && typeof v === 'object' && k !== 'aportes') andar(v); }); };
  andar(d);
  const si = n > 0 || !!(d.aportes && d.aportes[al.id]) || d.ultimoAutor === al.id;
  return { si, n };
}
// Reúne, para una tarea digital, el trabajo de cada alumno (o de su equipo): sugerida, entrega, resumen,
// calificación guardada y datos para el Word. Lo usan «Calificar» y el «Concentrado de trabajos».
async function reunirTareaDig(a) {
  const g = grupoActivo;
  let equipos = [];
  try { const [gs, sn] = await Promise.all([getDoc(doc(db, 'grupos', g)), getDocs(collection(db, 'grupos', g, 'equipos'))]); equipos = equiposDe(sn.docs.map(d => ({ id: d.id, ...d.data() })), formacionDeTarea(gs.exists() ? gs.data() : {}, a.id)); } catch { /* */ }
  if (a.tipo === 'atlas' && !TD_ATLAS) { try { TD_ATLAS = await fetch('data/atlas.json').then(r => r.json()); } catch { TD_ATLAS = null; } }
  const total = a.tipo === 'atlas' && TD_ATLAS ? Object.values(TD_ATLAS.regiones).filter(r => r.cont === a.cont).reduce((x, r) => x + r.paises.length, 0) : 0;
  const cacheEq = {};
  const docEquipo = async (eq, id) => { const k = eq.id + '/' + id; if (!(k in cacheEq)) { try { const s = await getDoc(doc(db, 'grupos', g, 'equipos', eq.id, 'atlas', id)); cacheEq[k] = s.exists() ? s.data() : null; } catch { cacheEq[k] = null; } } return cacheEq[k]; };
  const filas = await Promise.all(alumnosCache.map(async al => {
    let eq = enEquipo(a) ? equipos.find(e => (e.integrantes || []).includes(al.id)) || null : null;
    // Si el equipo no entregó y el alumno hizo la tarea individual (reapertura del Parcial 2), se califica su trabajo individual.
    if (eq) {
      try {
        const idEq = { atlas: a.cont, cuadro: (CUADROS[a.id] || CUADRO_MM).id, influencias: INFLUENCIAS.id, especias: ESPECIAS.id, recado: RECADOS.id }[a.tipo];
        const de = idEq ? await docEquipo(eq, idEq) : null;
        if (!(de && de.entregado)) {
          const idInd = { cuadro: (CUADROS[a.id] || CUADRO_MM).ind, influencias: 'tarea-influencias', especias: 'tarea-especias', recado: 'tarea-recado' }[a.tipo];
          if (idInd) { const si = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', idInd)); if (si.exists()) eq = null; }
          else if (a.tipo === 'atlas') { const si = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'mi-atlas')); const dd = si.exists() ? si.data().datos || {} : {}; if ((dd.entregas || {})[a.cont]) eq = null; }
        }
      } catch { /* */ }
    }
    let sug = { nota: 0, detalle: 'Sin trabajo' }, entregado = null, resumen = '', cal = '', exento = false, word = null;
    try { const c = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'tareas', catalogoId(a.id))); if (c.exists()) { cal = c.data().calificacion ?? ''; exento = !!c.data().exento; } } catch { /* */ }
    try {
      if (a.tipo === 'atlas') {
        let c = null;
        if (eq) { const d = await docEquipo(eq, a.cont); if (d) { c = { regiones: Object.entries(d.regiones || {}).map(([id, r]) => ({ ...r, id })).sort((x, y) => (x.orden || 0) - (y.orden || 0)), asign: d.asign || {}, paises: d.paises || {}, por: d.por || {} }; entregado = d.entregado || null; } }
        if (!c) { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'mi-atlas')); if (s.exists()) { const dd = s.data().datos || {}; c = (dd.conts || {})[a.cont] || null; const en = (dd.entregas || {})[a.cont]; if (en) entregado = { t: en }; } }
        word = c && (c.regiones || []).length ? c : null;
        sug = sugerirAtlas(c, total); resumen = c ? (c.regiones || []).map(r => `${r.nombre} (${Object.values(c.asign).filter(x => x === r.id).length})`).join(' · ') : '';
      } else if (a.tipo === 'cuadro') {
        const A = CUADROS[a.id] || CUADRO_MM;
        const d = eq ? await docEquipo(eq, A.id) : null;
        let datos = d;
        if (!datos) { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', A.ind)); datos = s.exists() ? s.data() : null; }
        if (datos) { word = datos; sug = sugerirCuadro(datos.celdas, A); entregado = datos.entregado || null; resumen = A.filas.map(([f, t]) => `${t}: ${A.columnas.map(([c]) => ((datos.celdas || {})[`${f}_${c}`] || '').trim().split(/\s+/).filter(Boolean).length >= MIN_PALABRAS_CELDA ? '●' : '○').join('')}`).join(' · '); }
      } else if (a.tipo === 'influencias') {
        let datos = eq ? await docEquipo(eq, INFLUENCIAS.id) : null;
        if (!datos) { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'tarea-influencias')); datos = s.exists() ? s.data() : null; }
        if (datos) { word = datos; sug = sugerirInfluencias(datos); entregado = datos.entregado || null; resumen = INFLUENCIAS.lista.map(([k, n]) => `${n}: ${((datos.inf || {})[k] || {}).si ? 'sí' : '—'}`).join(' · ') + (datos.argumento ? ' · ' + datos.argumento.slice(0, 200) : ''); }
      } else if (a.tipo === 'especias') {
        let datos = eq ? await docEquipo(eq, ESPECIAS.id) : null;
        if (!datos) { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'tarea-especias')); datos = s.exists() ? s.data() : null; }
        if (datos) { word = datos; sug = sugerirEspecias(datos); entregado = datos.entregado || null; const c = datos.campos || {}; resumen = `${subregionDe(eq, al.id)[1]} · ` + ESPECIAS.campos.slice(0, 3).map(([k, t]) => `${t.replace(/^\S+\s/, '')}: ${(c[k] || '—').slice(0, 80)}`).join(' · '); }
      } else if (a.tipo === 'recado') {
        let datos = eq ? await docEquipo(eq, RECADOS.id) : null;
        if (!datos) { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'tarea-recado')); datos = s.exists() ? s.data() : null; }
        if (datos) { word = datos; sug = sugerirRecado(datos); entregado = datos.entregado || null; resumen = `${recadosDe(datos.recado || recadoDe(eq, al.id)[0]).map(k => infoRecado(k)[1]).join(' y ')} · ` + ingsDe(datos).map(x => x.n).join(', ') + ((datos.campos || {}).guisos ? ' · Guisos: ' + datos.campos.guisos.slice(0, 160) : ''); }
      } else if (a.tipo === 'ficha') {
        const F = FICHAS[a.id], s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', F.ind));
        if (s.exists()) { const datos = s.data(), c = datos.campos || {}; word = datos; sug = sugerirFicha(F, datos); entregado = datos.entregado || null; resumen = F.campos.slice(0, 3).map(([k, t]) => `${t.replace(/^\S+\s/, '')}: ${(c[k] || '—').slice(0, 140)}`).join(' · '); }
      } else if (a.tipo === 'fusion') {
        const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', FUSION.ind));
        if (s.exists()) { const datos = s.data(), c = datos.campos || {}; word = datos; sug = sugerirFusion(datos); entregado = datos.entregado || null; resumen = FUSION.campos.slice(0, 4).map(([k, t]) => `${t.replace(/^\S+\s/, '')}: ${(c[k] || '—').slice(0, 120)}`).join(' · '); }
      } else if (a.tipo === 'desarma') {
        const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'tarea-desarma'));
        if (s.exists()) { const m = s.data().datos || {}; if ((m.ficha || {}).nombre) word = m; sug = sugerirDesarma(m); entregado = s.data().entregado || null; resumen = ['q1', 'q2', 'q3'].map(k => ((m.ficha || {})[k] || '').trim()).filter(Boolean).join(' · ').slice(0, 400); }
      }
    } catch { /* */ }
    // Cero automático: en equipo, quien no escribió nada lleva 0; los que aportaron, la sugerencia del equipo.
    let ap = null;
    if (eq) {
      const idDoc = { atlas: a.cont, cuadro: (CUADROS[a.id] || CUADRO_MM).id, influencias: INFLUENCIAS.id, especias: ESPECIAS.id, recado: RECADOS.id }[a.tipo];
      const d = idDoc ? await docEquipo(eq, idDoc) : null;
      if (d) { ap = aporteDe(d, al); if (!ap.si) sug = { nota: 0, detalle: '✋ No aportó: no escribió nada en el trabajo del equipo · ' + sug.detalle }; }
    }
    return { al, eq, sug, entregado, resumen, cal, exento, word, ap };
  }));
  // en especias y recado, las fotos de la exposición también van al Word
  const fotosDe = async x => {
    if (!['especias', 'recado'].includes(a.tipo)) return null;
    const base = a.tipo === 'recado' ? (x.eq ? RECADOS.id : 'tarea-recado') : (x.eq ? ESPECIAS.id : 'tarea-especias'), out = [];
    for (const i of [1, 2]) { try { const s = await getDoc(x.eq ? doc(db, 'grupos', g, 'equipos', x.eq.id, 'atlas', idFoto(base, i)) : doc(db, 'grupos', g, 'alumnos', x.al.id, 'atlas', idFoto(base, i))); if (s.exists() && s.data().img) out.push(s.data()); } catch { /* */ } }
    return out;
  };
  const wordDe = async x => wordTarea(a, x.word, { eq: x.eq, nombre: x.al.nombre, alumnoId: x.al.id, fotos: await fotosDe(x) });
  return { filas, wordDe };
}

async function calificarTareaDig(a, enCatalogo) {
  const wrap = document.getElementById('td-calificar'); wrap.hidden = false;
  wrap.innerHTML = '<p class="empty-inline">Reuniendo el trabajo de cada alumno…</p>';
  wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const g = grupoActivo;
  const { filas, wordDe } = await reunirTareaDig(a);
  const f = t => t && t.toDate ? t.toDate().toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : typeof t === 'number' ? new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  wrap.innerHTML = `<h4 class="td-h4">Calificar: ${escaparHTML(nombreCatalogo(a))}</h4>
    ${enCatalogo ? '' : '<p class="aviso-td">⚠️ Esta tarea todavía no está en el catálogo: las calificaciones se guardan, pero no cuentan en el promedio hasta que la agregues.</p>'}
    <p class="field-hint">La calificación sugerida sale de qué tan completo está el trabajo${a.tipo === 'atlas' ? ' (la mitad por países clasificados y la mitad por fichas con al menos 4 de 7 apartados)' : a.tipo === 'cuadro' ? ` (8 puntos por las ${(CUADROS[a.id] || CUADRO_MM).filas.length * (CUADROS[a.id] || CUADRO_MM).columnas.length} celdas llenas —cuenta la que tiene ${MIN_PALABRAS_CELDA} palabras o más— y 2 puntos por las fuentes de las ${(CUADROS[a.id] || CUADRO_MM).filas.filter(x => x[3]).length} filas de investigación, repartidos entre ellas)` : a.tipo === 'influencias' ? ' (1 punto por elegir platillo, 1.5 por cada influencia con evidencia —hasta 4— y 3 por un argumento de al menos 60 palabras)' : a.tipo === 'ficha' ? ` (${FICHAS[a.id].campos.map(([, t, , min, , pts]) => `${pts} por «${t.replace(/^\S+\s/, '')}»`).join(', ')}; cada uno en proporción a lo escrito)` : a.tipo === 'fusion' ? ' (1 por el platillo, 2 por cada capa —indígena, británica y migrante— con 15 palabras o más, hasta 2 por una conclusión de 25 palabras y 1 por dos fuentes)' : a.tipo === 'especias' ? ' (1.5 por cada uno de especia, técnica, platillo y conexión con México con 8 palabras o más, hasta 3 por un «por qué» de 30 palabras y 1 por la fuente)' : a.tipo === 'recado' ? ' (0.5 por ingrediente con origen y llegada —hasta 6—, 0.5 por ruta explicada con 10 palabras o más —hasta 4—, 2 por los guisos, 2 por la conclusión y 1 por las fuentes)' : ' (solo la ficha del platillo investigado: datos 1.5, ingredientes clasificados y su origen 4, técnicas 1, conclusión de 25 palabras por pregunta 3 y fuentes 0.5; la del proyecto no cuenta)'}. En equipo, quien <b>no escribió nada</b> en el trabajo sale con sugerida <b>0</b> (✋ No aportó); los que sí aportaron llevan la del equipo. Puedes corregirla a mano si alguien trabajó desde el celular de un compañero.</p>
    <div class="quiz-actions" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;"><button type="button" class="btn btn-ghost-dark btn-small" id="td-usar">Usar sugeridas en las vacías</button><button type="button" class="btn btn-ghost-dark btn-small" id="td-zip">⬇ Word de todos (.zip)</button><button type="button" class="btn btn-ghost-dark btn-small" id="td-cerrar">Cerrar</button><span class="field-hint" id="td-zip-msg"></span></div>
    <div class="taller-tabla-wrap"><table class="taller-tabla td-tabla"><thead><tr><th>Alumno</th><th>Trabajo</th><th>Entrega</th><th>Sugerida</th><th>Calificación</th><th title="Falta justificada: la tarea no le cuenta en el promedio">Exento</th><th>Word</th></tr></thead><tbody>
    ${filas.map(x => `<tr data-id="${x.al.id}"><td><b>${escaparHTML(x.al.nombre)}</b>${x.eq ? `<br><small>👥 ${escaparHTML(x.eq.nombre)}</small>` : ''}</td>
      <td><small>${escaparHTML(x.sug.detalle)}</small>${x.resumen ? `<details><summary>Ver</summary><small>${escaparHTML(x.resumen)}</small></details>` : ''}</td>
      <td>${x.entregado ? `<span class="td-ok">✓ ${escaparHTML(f(x.entregado.t))}</span>` : '<span class="td-no">No entregada</span>'}</td>
      <td><b class="td-sug">${x.sug.nota}</b>${x.ap && !x.ap.si ? `<br><small class="td-noap" title="No escribió nada en el trabajo del equipo">✋ No aportó${x.cal !== '' && Number(x.cal) > 0 ? ' · ⚠️ revisa: ya tiene calificación' : ''}</small>` : x.ap && x.ap.n ? `<br><small class="td-siap">✍️ ${x.ap.n} campo${x.ap.n === 1 ? '' : 's'}</small>` : ''}</td>
      <td><input type="number" min="0" max="10" step="0.1" class="calif-input td-in" value="${x.cal}" placeholder="0-10" data-sug="${x.sug.nota}" ${x.exento ? 'disabled' : ''}></td>
      <td><input type="checkbox" class="td-ex" ${x.exento ? 'checked' : ''} aria-label="Exento"></td>
      <td>${x.word ? `<button type="button" class="btn btn-small td-word" data-w="${x.al.id}" title="Descargar su trabajo en Word">⬇</button>` : '<small>—</small>'}</td></tr>`).join('')}</tbody></table></div>
    <button type="button" class="btn btn-primary btn-block" id="td-guardar">Guardar calificaciones</button><p class="save-msg" id="td-msg" hidden></p>`;
  document.getElementById('td-cerrar').addEventListener('click', () => { wrap.hidden = true; });
  wrap.querySelectorAll('.td-word').forEach(b => b.addEventListener('click', async () => {
    const x = filas.find(y => y.al.id === b.dataset.w); b.disabled = true;
    try { const r = await wordDe(x); bajarArchivo(r.blob, r.archivo); } catch (e) { alert('No se pudo generar el Word: ' + (e.message || e)); } finally { b.disabled = false; }
  }));
  document.getElementById('td-zip').addEventListener('click', async e => {
    const b = e.currentTarget, msg = document.getElementById('td-zip-msg'), vistos = new Set();
    // en equipo, un solo Word por equipo
    const con = filas.filter(x => x.word && !(x.eq && vistos.has(x.eq.id)) && (x.eq ? vistos.add(x.eq.id) : true));
    if (!con.length) { msg.textContent = 'Todavía nadie tiene trabajo en esta tarea.'; return; }
    b.disabled = true; msg.textContent = `Armando ${con.length} documentos…`;
    try { const docs = []; for (const x of con) docs.push(await wordDe(x)); await bajarZipWord(docs, `${slugArchivo(nombreCatalogo(a))}_${slugArchivo(grupoActivo)}.zip`); msg.textContent = `✓ ${docs.length} documentos en el .zip`; }
    catch (er) { msg.textContent = 'No se pudo armar el .zip: ' + (er.message || er); } finally { b.disabled = false; }
  });
  document.getElementById('td-usar').addEventListener('click', () => wrap.querySelectorAll('.td-in:not(:disabled)').forEach(i => { if (i.value === '') i.value = i.dataset.sug; }));
  wrap.querySelectorAll('.td-ex').forEach(c => c.addEventListener('change', () => { const i = c.closest('tr').querySelector('.td-in'); i.disabled = c.checked; if (c.checked) i.value = ''; }));
  document.getElementById('td-guardar').addEventListener('click', async () => {
    const msg = document.getElementById('td-msg'), escr = [];
    wrap.querySelectorAll('tr[data-id]').forEach(tr => {
      const i = tr.querySelector('.td-in'), ex = tr.querySelector('.td-ex'), ref = doc(db, 'grupos', g, 'alumnos', tr.dataset.id, 'tareas', catalogoId(a.id));
      if (ex.checked) escr.push(setDoc(ref, { parcial: parcialDe(a.fecha), nombre: nombreCatalogo(a), fecha: a.fecha, exento: true, actualizado: serverTimestamp() }));
      else if (i.value === '') escr.push(deleteDoc(ref).catch(() => {}));
      else escr.push(setDoc(ref, { parcial: parcialDe(a.fecha), nombre: nombreCatalogo(a), fecha: a.fecha, calificacion: Math.max(0, Math.min(10, parseFloat(i.value))), actualizado: serverTimestamp() }));
    });
    try { await Promise.all(escr); msg.textContent = '✓ Calificaciones guardadas. Ya se ven en Mi progreso.'; msg.hidden = false; refrescarMarcas(); }
    catch (e) { msg.textContent = 'No se pudo guardar: ' + (e.message || e); msg.hidden = false; }
  });
}

// ---------- CONCENTRADO DE TRABAJOS ----------
// Alumnos (filas) contra trabajos con Word (columnas). Arriba, resaltado, el proyecto «Mi Plato, Mi Historia»
// por entrega. Cada celda abre una ventana para ver, calificar y pasar al siguiente alumno sin salir de la tabla.
const TIPOS_WORD = ['atlas', 'cuadro', 'influencias', 'especias', 'recado', 'ficha', 'fusion', 'desarma'];
const CLASE_NOMBRE_ZIP = 'Origen de las Cocinas';
const CT = { cols: [], datos: {}, enCat: new Set(), grupo: null, dlg: null };
const ctFecha = t => { const d = t && t.toDate ? t.toDate() : typeof t === 'number' ? new Date(t) : t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : ''; };
const ctNorm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
on('ct-busca', 'input', () => ctFiltrar());
on('ct-recientes', 'change', () => { if (CT.grupo) ctPintarTabla(); });

function ctColumnas() {
  const tareas = TEMAS_TAREAS.flatMap(t => t.acts.filter(a => califica(a) && TIPOS_WORD.includes(a.tipo))
    .map(a => ({ id: a.id, tipo: 'tarea', a, nombre: a.nombre, icono: a.icono, fecha: t.fechaTexto, orden: t.fecha || '' })));
  const rec = document.getElementById('ct-recientes'); if (!rec || rec.checked) tareas.reverse();
  const D = MP_DATA;
  const proy = ENTREGAS_PROYECTO.map(k => ({ id: 'mp-' + k, tipo: 'proyecto', ent: k, icono: '📘', nombre: (D && D.entregas[k] && D.entregas[k].nombre) || k, fecha: ((D && D.entregas[k] && D.entregas[k].fecha) || '').replace(/^Ya la entregaste el (\w)/, (m, l) => l.toUpperCase()) }));
  return [...proy, ...tareas];
}

async function cargarConcentrado() {
  const cont = document.getElementById('ct-tabla'); if (!cont) return;
  if (!grupoActivo) { cont.innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  if (!alumnosCache.length) { cont.innerHTML = '<p class="empty-inline">Este grupo aún no tiene alumnos.</p>'; return; }
  try { MP_DATA = MP_DATA || await fetch('data/mi-plato.json?v=2026120301').then(r => r.json()); } catch { /* sin taller */ }
  // Siempre fresco: las calificaciones pudieron cambiar en otras pestañas.
  CT.datos = {}; CT.grupo = grupoActivo; CT_MP = null;
  CT.enCat = new Set();
  try { const sn = await getDocs(collection(db, 'grupos', grupoActivo, 'tareas_catalogo')); sn.forEach(d => CT.enCat.add(d.id)); } catch { /* */ }
  ctPintarTabla();
  const g = grupoActivo, pend = CT.cols.filter(c => !CT.datos[c.id]);
  const est = document.getElementById('ct-estado');
  let hechas = 0; est.textContent = pend.length ? `Cargando ${pend.length} trabajos…` : '';
  const una = async c => { try { CT.datos[c.id] = c.tipo === 'proyecto' ? await ctReunirProyecto(c) : await reunirTareaDig(c.a); } catch (e) { CT.datos[c.id] = { error: true, filas: [] }; } if (g !== grupoActivo) return; hechas++; est.textContent = hechas < pend.length ? `Cargando… ${hechas} de ${pend.length}` : ''; ctPintarColumna(c); };
  // de cuatro en cuatro, para no saturar
  const cola = [...pend]; await Promise.all([0, 1, 2, 3].map(async () => { while (cola.length) await una(cola.shift()); }));
}

// Proyecto: una sola lectura del taller sirve para las tres entregas.
let CT_MP = null;
async function ctReunirProyecto(c) {
  if (!CT_MP || CT_MP.g !== grupoActivo) {
    const filas = await Promise.all(alumnosCache.map(async al => {
      let d = null; try { const s = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', al.id, 'atlas', 'tarea-mi-plato')); d = s.exists() ? s.data() : null; } catch { /* */ }
      const cal = {}; await Promise.all(ENTREGAS_PROYECTO.map(async k => { try { const s = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', al.id, 'proyecto', k)); cal[k] = s.exists() ? s.data() : {}; } catch { cal[k] = {}; } }));
      return { al, d, cal };
    }));
    CT_MP = { g: grupoActivo, filas };
  }
  const D = MP_DATA, k = c.ent, tot = D ? numsMiPlato(D, k).length : 0;
  return { filas: CT_MP.filas.map(({ al, d, cal }) => {
    const T = (d && d.datos) || {}, es = d && D ? estadoMiPlato(T, D, k) : { entregada: false }, av = ((d && d.avance) || {})[k] || 0;
    const ca = cal[k] || {};
    return { al, d, T, es, av, tot, importado: k === 'entrega1' && T.importado ? T.importado : null, cal: ca.calificacion ?? '', comentario: ca.comentario || '', word: d && d.datos ? T : null };
  }) };
}

// Marca en el encabezado si la tarea está en el catálogo (cuenta para la calificación) o no, con botón para agregarla.
function ctMarcaCat(c) {
  if (!c || c.tipo !== 'tarea') return '';
  return CT.enCat.has(catalogoId(c.a.id))
    ? '<span class="ct-cat ct-cat-si" title="Está en el catálogo: cuenta para la calificación">✓ En catálogo</span>'
    : `<span class="ct-cat ct-cat-no" title="No está en el catálogo: no cuenta en el promedio">✗ Fuera del catálogo <button type="button" class="ct-cat-btn" data-ctcat="${c.a.id}">Agregar</button></span>`;
}
function ctPintarTabla() {
  CT.cols = ctColumnas();
  const cont = document.getElementById('ct-tabla');
  cont.innerHTML = `<table class="ct-tabla"><thead><tr><th class="ct-al">Alumno</th>${CT.cols.map(c => `<th class="${c.tipo === 'proyecto' ? 'ct-proy' : ''}" data-col="${c.id}"><span class="ct-ico">${c.icono}</span><b>${escaparHTML(c.nombre)}</b><small>${escaparHTML(c.fecha)}</small>${ctMarcaCat(c)}</th>`).join('')}</tr></thead>
    <tbody>${alumnosCache.map(al => `<tr data-al="${al.id}" data-n="${escaparHTML(ctNorm(al.nombre))}"><th class="ct-al" scope="row"><span class="ct-al-n">${escaparHTML(al.nombre)}</span><button type="button" class="ct-al-zip" data-zipal="${al.id}" title="Descargar todo el trabajo de este alumno en un .zip">⬇ .zip</button></th>${CT.cols.map(c => `<td class="${c.tipo === 'proyecto' ? 'ct-proy' : ''}" data-c="${c.id}"><span class="ct-carga">…</span></td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th class="ct-al">Todos<button type="button" class="btn btn-small ct-zip ct-zip-grupo" id="ct-zip-grupo" title="Un .zip con una carpeta (.zip) por alumno">⬇ Grupo completo</button></th>${CT.cols.map(c => `<td class="${c.tipo === 'proyecto' ? 'ct-proy' : ''}"><button type="button" class="btn btn-small ct-zip" data-zip="${c.id}" title="Descargar el Word de todos en un .zip">⬇ .zip</button></td>`).join('')}</tr></tfoot></table>`;
  cont.querySelectorAll('[data-zip]').forEach(b => b.addEventListener('click', () => ctZip(CT.cols.find(c => c.id === b.dataset.zip), b)));
  cont.querySelectorAll('[data-zipal]').forEach(b => b.addEventListener('click', () => ctZipAlumno(alumnosCache.find(a => a.id === b.dataset.zipal), b)));
  document.getElementById('ct-zip-grupo')?.addEventListener('click', e => ctZipGrupo(e.currentTarget));
  cont.querySelectorAll('[data-ctcat]').forEach(b => b.addEventListener('click', async () => {
    const a = TAREAS_DIG[b.dataset.ctcat]; if (!a) return;
    if (!confirm(`¿Agregar «${nombreCatalogo(a)}» a las tareas del ${parcialDe(a.fecha) === 'final' ? 'Examen Final' : 'Parcial 2'}?\n\nDesde este momento cuenta para la calificación: a quien no la entregue le contará como cero en el promedio de tareas.`)) return;
    b.disabled = true;
    try {
      await setDoc(doc(db, 'grupos', grupoActivo, 'tareas_catalogo', catalogoId(a.id)), { nombre: nombreCatalogo(a), fecha: a.fecha, parcial: parcialDe(a.fecha), digital: a.id, creado: serverTimestamp() });
      CT.enCat.add(catalogoId(a.id)); const th = b.closest('th'); const m = th && th.querySelector('.ct-cat'); if (m) m.outerHTML = ctMarcaCat(CT.cols.find(c => c.id === a.id));
      try { cargarCatalogo('tareas'); } catch { /* */ }
    } catch (e) { b.disabled = false; alert('No se pudo agregar: ' + (e.message || e)); }
  }));
  CT.cols.forEach(c => { if (CT.datos[c.id]) ctPintarColumna(c); });
  ctFiltrar();
}

const ctFila = (c, alId) => ((CT.datos[c.id] || {}).filas || []).find(x => x.al.id === alId);
function ctCelda(c, x) {
  if (!x) return '<span class="ct-nada">—</span>';
  const nota = x.exento ? '<span class="ct-cal ex">Exento</span>' : x.cal !== '' && x.cal != null ? `<span class="ct-cal">${escaparHTML(String(x.cal))}</span>` : '';
  let est = '';
  if (c.tipo === 'proyecto') {
    est = x.es.entregada ? `<span class="ct-ok" title="${x.es.modificada ? 'Lo cambió después de entregarlo' : 'Entregado'}">${x.es.modificada ? '✏️' : '✓'} ${ctFecha(x.es.t)}</span>` : x.importado ? `<span class="ct-ok" title="Subió su Word">📥 ${ctFecha(x.importado.t)}</span>` : x.av ? `<span class="ct-proc">✎ ${x.av}/${x.tot}</span>` : '<span class="ct-nada">—</span>';
  } else {
    est = x.entregado ? `<span class="ct-ok">✓ ${ctFecha(x.entregado.t)}</span>` : x.word ? '<span class="ct-proc">✎ sin entregar</span>' : '<span class="ct-nada">—</span>';
    if (x.eq) est += ' <span title="Equipo: ' + escaparHTML(x.eq.nombre) + '">👥</span>';
    if (x.ap && !x.ap.si) est += ' <span title="No escribió nada en el trabajo del equipo">✋</span>';
  }
  return `<button type="button" class="ct-abrir" data-abrir="${c.id}|${x.al.id}" title="Ver y calificar">${est}${nota}</button>${x.word ? `<button type="button" class="ct-bajar" data-bajar="${c.id}|${x.al.id}" title="Descargar su Word">⬇</button>` : ''}`;
}
function ctPintarColumna(c) {
  document.querySelectorAll(`#ct-tabla td[data-c="${c.id}"]`).forEach(td => {
    const alId = td.closest('tr').dataset.al;
    td.innerHTML = CT.datos[c.id].error ? '<span class="ct-nada" title="No se pudo cargar">⚠️</span>' : ctCelda(c, ctFila(c, alId));
    td.querySelectorAll('[data-abrir]').forEach(b => b.addEventListener('click', () => ctAbrir(c, alId)));
    td.querySelectorAll('[data-bajar]').forEach(b => b.addEventListener('click', () => ctBajar(c, ctFila(c, alId), b)));
  });
}
function ctFiltrar() {
  const q = ctNorm((document.getElementById('ct-busca') || {}).value || '').trim();
  document.querySelectorAll('#ct-tabla tbody tr').forEach(tr => { tr.hidden = !!q && !tr.dataset.n.includes(q); });
}

async function ctWord(c, x) {
  if (c.tipo === 'proyecto') return wordMiPlato(x.T, MP_DATA, c.ent, x.al.nombre, { soloBlob: true });
  return CT.datos[c.id].wordDe(x);
}
async function ctBajar(c, x, b) {
  if (!x || !x.word) return; b.disabled = true;
  try { const r = await ctWord(c, x); bajarArchivo(r.blob, r.archivo); } catch (e) { alert('No se pudo generar el Word: ' + (e.message || e)); } finally { b.disabled = false; }
}
// ---- Todo el trabajo de un alumno (individual y en equipo) y el grupo completo
const ctListo = () => CT.cols.every(c => CT.datos[c.id]);
const ctOrdenCols = () => [...CT.cols].sort((a, b) => (a.tipo === 'proyecto') - (b.tipo === 'proyecto') || String(a.orden || '').localeCompare(String(b.orden || '')));
async function ctArchivosAlumno(al) {
  const arch = [], filas = [], usados = new Set();
  const cols = ctOrdenCols();
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i], num = String(i + 1).padStart(2, '0');
    const x = ((CT.datos[c.id] || {}).filas || []).find(f => f.al && f.al.id === al.id);
    const modo = c.tipo === 'proyecto' ? 'Proyecto' : x && x.eq ? `En equipo${x.eq.nombre ? ` (${x.eq.nombre})` : ''}` : 'Individual';
    const est = c.tipo === 'proyecto'
      ? (x && x.es && x.es.entregada ? 'ok' : x && x.importado ? 'ok' : x && x.word ? 'medio' : 'nada')
      : (x && x.exento ? 'exento' : x && x.entregado ? 'ok' : x && x.word ? 'medio' : 'nada');
    const cal = x && x.cal !== undefined && x.cal !== null && x.cal !== '' && !isNaN(Number(x.cal)) ? Number(x.cal) : null;
    let archivo = '';
    if (x && x.word) {
      try {
        const rr = await ctWord(c, x);
        let nom = `${num}_${rr.archivo}`; while (usados.has(nom)) nom = nom.replace(/\.docx$/, '_b.docx'); usados.add(nom);
        arch.push([nom, new Uint8Array(await rr.blob.arrayBuffer())]); archivo = nom;
      } catch { archivo = '(no se pudo generar)'; }
    }
    filas.push({ num, c, modo, est, cal, archivo });
  }
  // Resumen en Word, legible para el docente y para Coordinación.
  const n = k => filas.filter(f => f.est === k).length, conCal = filas.filter(f => f.cal !== null);
  const prom = conCal.length ? Math.round(conCal.reduce((s, f) => s + f.cal, 0) / conCal.length * 10) / 10 : null;
  const ESTADO = { ok: ['✓ Entregada', '2F6B3F', 'E3F0E5'], medio: ['✎ Empezada, sin entregar', '8F5F17', 'FBF0DC'], nada: ['✗ Sin trabajo', 'A63D2F', 'F8E3DF'], exento: ['○ Exento (falta justificada)', '5E584F', 'EFEBE3'] };
  const D = new DocITES();
  const hoyTxt = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  D.h1('Resumen de trabajos del alumno', `${CLASE_NOMBRE_ZIP} · Grupo ${grupoActivo} · al ${hoyTxt}`);
  D.p([[al.nombre, { fuente: 'Georgia', b: true, tam: 16 }]], { despues: 160 });
  D.tabla([
    [{ t: 'Actividades del curso', b: true }, { t: String(filas.length) }, { t: 'Entregadas', b: true }, { t: `${n('ok')} de ${filas.length - n('exento')}`, b: true, color: '2F6B3F' }],
    [{ t: 'Empezadas, sin entregar', b: true }, { t: String(n('medio')), color: n('medio') ? '8F5F17' : null }, { t: 'Sin trabajo', b: true }, { t: String(n('nada')), b: !!n('nada'), color: n('nada') ? 'A63D2F' : null }],
    [{ t: 'Promedio de lo calificado', b: true }, { t: prom === null ? 'Sin calificaciones' : `${prom} (de ${conCal.length} calificadas)`, b: prom !== null }, { t: 'Exento', b: true }, { t: String(n('exento')) }],
  ], { anchos: [2700, 2000, 2400, 2260], encabezado: false, cebra: false });
  D.h2('Detalle por actividad');
  D.tabla([
    ['N.º', 'Actividad', 'Fecha', 'Modalidad', 'Estado', 'Calif.'],
    ...filas.map(f => { const [t, col, fondo] = ESTADO[f.est];
      return [{ t: f.num, color: '5E584F' }, { t: f.c.nombre, b: true }, { t: f.c.fecha || '—', tam: 9 }, { t: f.modo, tam: 9 }, { t, color: col, b: true, fondo, tam: 9 }, { t: f.cal === null ? '—' : String(f.cal), b: f.cal !== null, color: f.cal !== null && f.cal < 6 ? 'A63D2F' : null }]; }),
  ], { anchos: [620, 3300, 1500, 1500, 1720, 720] });
  D.nota('Los documentos Word de este archivo llevan el mismo número de la tabla (por ejemplo, «03_…»). Las actividades sin trabajo no tienen documento.');
  arch.unshift([`00_Resumen_${slugArchivo(al.nombre)}.docx`, new Uint8Array(await D.blob().arrayBuffer())]);
  return { arch, conWord: arch.length - 1 };
}
async function ctZipAlumno(al, b) {
  const msg = document.getElementById('ct-zip-msg'); if (!al) return;
  if (!ctListo()) { msg.textContent = 'Espera a que termine de cargar toda la tabla.'; return; }
  b.disabled = true; msg.textContent = `Armando el trabajo de ${al.nombre}…`;
  try { const { arch, conWord } = await ctArchivosAlumno(al); bajarArchivo(new Blob([zipDocx(arch)], { type: 'application/zip' }), `${slugArchivo(al.nombre)}_${slugArchivo(grupoActivo)}.zip`); msg.textContent = `✓ ${al.nombre}: el resumen y ${conWord} documentos en el .zip`; }
  catch (e) { msg.textContent = 'No se pudo armar el .zip: ' + (e.message || e); } finally { b.disabled = false; }
}
async function ctZipGrupo(b) {
  const msg = document.getElementById('ct-zip-msg');
  if (!ctListo()) { msg.textContent = 'Espera a que termine de cargar toda la tabla.'; return; }
  b.disabled = true; const tot = alumnosCache.length, fuera = [];
  try {
    for (let i = 0; i < tot; i++) {
      const al = alumnosCache[i]; msg.textContent = `Armando el grupo completo… ${i + 1} de ${tot} (${al.nombre})`;
      const { arch } = await ctArchivosAlumno(al);
      fuera.push([`${slugArchivo(al.nombre)}.zip`, new Uint8Array(await zipDocx(arch).arrayBuffer())]);
    }
    bajarArchivo(new Blob([zipDocx(fuera)], { type: 'application/zip' }), `${slugArchivo(CLASE_NOMBRE_ZIP)}_${slugArchivo(grupoActivo)}_grupo_completo.zip`);
    msg.textContent = `✓ Grupo completo: ${tot} alumnos, cada uno en su propio .zip`;
  } catch (e) { msg.textContent = 'No se pudo armar el .zip del grupo: ' + (e.message || e); } finally { b.disabled = false; }
}

async function ctZip(c, b) {
  const msg = document.getElementById('ct-zip-msg'), D = CT.datos[c.id];
  if (!D) { msg.textContent = 'Espera a que termine de cargar ese trabajo.'; return; }
  const vistos = new Set(), con = D.filas.filter(x => x.word && !(x.eq && vistos.has(x.eq.id)) && (x.eq ? vistos.add(x.eq.id) : true));
  if (!con.length) { msg.textContent = `«${c.nombre}»: todavía nadie tiene trabajo.`; return; }
  b.disabled = true; msg.textContent = `Armando ${con.length} documentos de «${c.nombre}»…`;
  try { const docs = []; for (const x of con) docs.push(await ctWord(c, x)); await bajarZipWord(docs, `${slugArchivo(c.nombre)}_${slugArchivo(grupoActivo)}.zip`); msg.textContent = `✓ ${docs.length} documentos de «${c.nombre}» en el .zip`; }
  catch (e) { msg.textContent = 'No se pudo armar el .zip: ' + (e.message || e); } finally { b.disabled = false; }
}

// ---- Archivo para el alumno (p. ej., su Word corregido): se guarda en Firestore (la lista en «archivos»
// y el contenido en «archivosContenido») y el alumno lo descarga desde Mi progreso.
const CT_MAX_ARCH = 700 * 1024;
const ctClaveArch = c => c.tipo === 'proyecto' ? 'proyecto-' + c.ent : 'tarea-' + c.id;
async function ctPintarArchivo(c, x) {
  const box = document.getElementById('ct-arch'); if (!box) return;
  const k = ctClaveArch(c), base = ['grupos', grupoActivo, 'alumnos', x.al.id];
  let a = null; try { const s = await getDoc(doc(db, ...base, 'archivos', k)); a = s.exists() ? s.data() : null; } catch { /* */ }
  if (!document.getElementById('ct-arch') || document.getElementById('ct-dlg-tit').textContent !== x.al.nombre) return;
  box.innerHTML = `<p class="ct-arch-t">📎 Archivo para el alumno <small>(lo descarga en Mi progreso)</small></p>
    ${a ? `<p class="ct-arch-ya">✓ <b>${escaparHTML(a.nombre)}</b> · ${Math.max(1, Math.round((a.tam || 0) / 1024))} KB <button type="button" class="btn btn-small btn-ghost-dark" id="ct-arch-quitar">Quitar</button></p>` : ''}
    <label class="ct-arch-sel"><input type="file" id="ct-arch-in" accept=".docx,.doc,.pdf,.xlsx,.pptx,.jpg,.jpeg,.png"> <span class="btn btn-small">${a ? 'Reemplazar archivo' : '⬆ Adjuntar archivo (Word corregido, PDF…)'}</span></label>
    <input type="text" id="ct-arch-nota" maxlength="200" placeholder="Nota opcional para el alumno (p. ej., «Tu trabajo con las citas corregidas»)" value="${escaparHTML((a && a.nota) || '')}">
    <span class="field-hint" id="ct-arch-msg"></span>`;
  const msg = document.getElementById('ct-arch-msg');
  document.getElementById('ct-arch-in').addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    if (f.size > CT_MAX_ARCH) { msg.textContent = `El archivo pesa ${Math.round(f.size / 1024)} KB; el máximo es 700 KB. Quítale imágenes o guárdalo como PDF.`; ev.target.value = ''; return; }
    msg.textContent = 'Subiendo…';
    try {
      const buf = new Uint8Array(await f.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      const nota = (document.getElementById('ct-arch-nota').value || '').trim();
      await setDoc(doc(db, ...base, 'archivosContenido', k), { b64: btoa(bin) });
      await setDoc(doc(db, ...base, 'archivos', k), { nombre: f.name, tipo: f.type || '', tam: f.size, trabajo: c.nombre, nota, t: serverTimestamp() });
      ctPintarArchivo(c, x); 
    } catch (e) { msg.textContent = 'No se pudo subir: ' + (e.message || e); }
  });
  document.getElementById('ct-arch-nota').addEventListener('change', async ev => { if (!a) return; try { await setDoc(doc(db, ...base, 'archivos', k), { nota: ev.target.value.trim() }, { merge: true }); msg.textContent = '✓ Nota guardada'; } catch { /* */ } });
  const q = document.getElementById('ct-arch-quitar');
  if (q) q.addEventListener('click', async () => { if (!confirm('¿Quitar el archivo? El alumno ya no podrá descargarlo.')) return; try { await deleteDoc(doc(db, ...base, 'archivos', k)); await deleteDoc(doc(db, ...base, 'archivosContenido', k)); ctPintarArchivo(c, x); } catch (e) { msg.textContent = 'No se pudo quitar: ' + (e.message || e); } });
}

// ---- Ventana de calificar: ver, calificar, «Guardar y siguiente»
function ctVisibles() { return [...document.querySelectorAll('#ct-tabla tbody tr')].filter(tr => !tr.hidden).map(tr => tr.dataset.al); }
function ctAbrir(c, alId) {
  const dlg = document.getElementById('ct-dlg'), cu = document.getElementById('ct-dlg-cuerpo'), x = ctFila(c, alId);
  if (!x) return;
  const orden = ctVisibles(), i = orden.indexOf(alId), sig = orden[i + 1], ant = orden[i - 1];
  const e = escaparHTML;
  let info = '';
  if (c.tipo === 'proyecto') {
    const cp = Object.entries(x.T.copia || {}).filter(([, v]) => MP_DATA && v > MP_DATA.maxCopia).map(([n]) => n);
    info = `<p><b>Platillo:</b> ${e(x.T.platillo || '—')}</p>
      <p><b>Avance:</b> ${x.av} de ${x.tot} preguntas${x.es.entregada ? ` · ${x.es.modificada ? '✏️ la cambió después de entregarla' : '✓ entregada'} el ${e(ctFecha(x.es.t))}` : x.importado ? ` · 📥 subió su Word el ${e(ctFecha(x.importado.t))}` : ' · sin entregar'}</p>
      ${cp.length ? `<p class="ct-alerta">⚠️ Preguntas con mucho texto igual al compendio: ${e(cp.join(', '))}</p>` : ''}
      ${x.d ? `<details><summary>Leer sus respuestas</summary>${(MP_DATA ? MP_DATA.preguntas.filter(p => numsMiPlato(MP_DATA, c.ent).includes(p.n)) : []).map(p => `<p class="ct-resp"><b>${p.n}. ${e(p.texto)}</b><br>${e(((x.T.respuestas || {})[p.n]) || '—')}</p>`).join('')}</details>` : '<p><i>Aún no entra al taller.</i></p>'}`;
  } else {
    info = `<p><b>Entrega:</b> ${x.entregado ? `✓ ${e(ctFecha(x.entregado.t))}` : x.word ? '✎ lo empezó, sin entregar' : 'sin trabajo'}${x.eq ? ` · 👥 ${e(x.eq.nombre)}` : ''}</p>
      <p><b>Sugerida: ${e(String(x.sug.nota))}</b> <small>· ${e(x.sug.detalle)}</small></p>
      ${x.ap && !x.ap.si ? '<p class="ct-alerta">✋ No escribió nada en el trabajo del equipo.</p>' : ''}
      ${x.resumen ? `<details><summary>Ver el resumen del trabajo</summary><p class="ct-resp">${e(x.resumen)}</p></details>` : ''}
      ${CT.enCat.has(catalogoId(c.a.id)) ? '' : '<p class="ct-alerta">⚠️ Esta tarea todavía no está en el catálogo: la calificación se guarda, pero no cuenta en el promedio hasta que la agregues (Tareas → Tareas digitales).</p>'}`;
  }
  cu.innerHTML = `<div class="ct-dlg-cab"><div><small>${e(c.icono)} ${e(c.nombre)}</small><h3 id="ct-dlg-tit">${e(x.al.nombre)}</h3></div><button type="button" class="ct-x" id="ct-cerrar" aria-label="Cerrar">✕</button></div>
    <div class="ct-dlg-info">${info}</div>
    <div class="ct-dlg-cal">
      <label><span>Calificación</span><input type="number" min="0" max="10" step="0.1" class="calif-input" id="ct-cal" value="${e(String(x.cal ?? ''))}" placeholder="0-10" ${x.exento ? 'disabled' : ''}></label>
      ${c.tipo === 'tarea' ? `<button type="button" class="btn btn-small btn-ghost-dark" id="ct-usar">Usar sugerida (${e(String(x.sug.nota))})</button><label class="ct-ex"><input type="checkbox" id="ct-ex" ${x.exento ? 'checked' : ''}> Exento (falta justificada)</label>` : ''}
      ${c.tipo === 'proyecto' ? `<textarea id="ct-com" rows="3" placeholder="Comentarios para el alumno: qué salió bien y qué debe corregir (lo verá en Mi progreso)">${e(x.comentario || '')}</textarea>` : ''}
    </div>
    <div class="ct-arch" id="ct-arch"><span class="field-hint">Buscando archivos compartidos…</span></div>
    <p class="save-msg" id="ct-msg" hidden></p>
    <div class="ct-dlg-acc">
      <button type="button" class="btn btn-small btn-ghost-dark" id="ct-ant" ${ant ? '' : 'disabled'}>← Anterior</button>
      ${x.word ? '<button type="button" class="btn btn-small" id="ct-word">⬇ Word</button>' : ''}
      <button type="button" class="btn btn-small btn-ghost-dark" id="ct-guardar">Guardar</button>
      <button type="button" class="btn btn-small btn-primary" id="ct-sig">${sig ? 'Guardar y siguiente →' : 'Guardar y cerrar'}</button>
    </div>`;
  const $d = id => document.getElementById(id);
  $d('ct-cerrar').addEventListener('click', () => dlg.close());
  if ($d('ct-usar')) $d('ct-usar').addEventListener('click', () => { if (!$d('ct-ex').checked) $d('ct-cal').value = x.sug.nota; });
  if ($d('ct-ex')) $d('ct-ex').addEventListener('change', ev => { $d('ct-cal').disabled = ev.target.checked; if (ev.target.checked) $d('ct-cal').value = ''; });
  if ($d('ct-word')) $d('ct-word').addEventListener('click', ev => ctBajar(c, x, ev.currentTarget));
  const guardar = async () => {
    const msg = $d('ct-msg'), v = $d('ct-cal').value, ex = $d('ct-ex') ? $d('ct-ex').checked : false;
    if (v !== '' && (isNaN(parseFloat(v)) || parseFloat(v) < 0 || parseFloat(v) > 10)) { msg.textContent = 'La calificación va de 0 a 10.'; msg.hidden = false; return false; }
    try {
      if (c.tipo === 'proyecto') {
        const comentario = ($d('ct-com').value || '').trim(), calificacion = v === '' ? null : parseFloat(v);
        await setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', x.al.id, 'proyecto', c.ent), { calificacion, comentario, actualizado: serverTimestamp() });
        x.cal = calificacion ?? ''; x.comentario = comentario;
        const m = CT_MP && CT_MP.filas.find(y => y.al.id === x.al.id); if (m) m.cal[c.ent] = { calificacion, comentario };
      } else {
        const a = c.a, ref = doc(db, 'grupos', grupoActivo, 'alumnos', x.al.id, 'tareas', catalogoId(a.id));
        if (ex) await setDoc(ref, { parcial: parcialDe(a.fecha), nombre: nombreCatalogo(a), fecha: a.fecha, exento: true, actualizado: serverTimestamp() });
        else if (v === '') await deleteDoc(ref).catch(() => {});
        else await setDoc(ref, { parcial: parcialDe(a.fecha), nombre: nombreCatalogo(a), fecha: a.fecha, calificacion: Math.max(0, Math.min(10, parseFloat(v))), actualizado: serverTimestamp() });
        x.exento = ex; x.cal = ex || v === '' ? '' : Math.max(0, Math.min(10, parseFloat(v)));
        refrescarMarcas();
      }
      ctPintarColumna(c); msg.textContent = '✓ Guardado.'; msg.hidden = false; return true;
    } catch (er) { msg.textContent = 'No se pudo guardar: ' + (er.message || er); msg.hidden = false; return false; }
  };
  $d('ct-guardar').addEventListener('click', guardar);
  $d('ct-sig').addEventListener('click', async () => { if (!(await guardar())) return; if (sig) ctAbrir(c, sig); else dlg.close(); });
  $d('ct-ant').addEventListener('click', () => { if (ant) ctAbrir(c, ant); });
  ctPintarArchivo(c, x);
  if (!dlg.open) dlg.showModal();
  setTimeout(() => { const i = $d('ct-cal'); if (i && !i.disabled) i.focus(); }, 30);
}

async function cargarProyecto() {
  const empty = document.getElementById('proyecto-empty');
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  cargarAvanceMiPlato();
  for (const entrega of ENTREGAS_PROYECTO) { await cargarEntregaProyecto(entrega); }
}

// ---- Avance en el Taller de Mi Plato (grupos/{g}/alumnos/{a}/investigacion/mi-plato)
let MP_DATA = null, MP_ENT = 'entrega2';
const bajarArchivo = (blob, nombre) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
async function bajarZipWord(docs, nombre) {
  const usados = new Set(), arch = [];
  for (const { blob, archivo } of docs) { let n = archivo, i = 2; while (usados.has(n)) n = archivo.replace(/\.docx$/, `_${i++}.docx`); usados.add(n); arch.push([n, new Uint8Array(await blob.arrayBuffer())]); }
  bajarArchivo(new Blob([zipDocx(arch)], { type: 'application/zip' }), nombre);
}
async function cargarAvanceMiPlato() {
  const cont = document.getElementById('miplato-avance');
  if (!cont) return;
  cont.innerHTML = '<p class="empty-inline">Cargando…</p>';
  try { MP_DATA = MP_DATA || await fetch('data/mi-plato.json?v=2026120301').then(r => r.json()); } catch { cont.innerHTML = '<p class="empty-inline">No se pudo cargar el taller.</p>'; return; }
  const D = MP_DATA, tot = Object.fromEntries(ORDEN_MP.map(k => [k, numsMiPlato(D, k).length]));
  const filas = await Promise.all(alumnosCache.map(async a => {
    try { const s = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'atlas', 'tarea-mi-plato')); return [a, s.exists() ? s.data() : null]; }
    catch { return [a, null]; }
  }));
  const fecha = t => t && t.toDate ? t.toDate().toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
  const corta = t => new Date(t).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const pal = t => (String(t || '').trim().match(/\S+/g) || []).length;
  const empezaron = filas.filter(([, d]) => d).length;
  const nEnt = { entrega1: 'Entrega 1 (1-12)', entrega2: 'Entrega 2 (1-20)', entregaFinal: 'Entrega final (1-23)', trabajoFinal: 'Trabajo final (ensayo)' };
  cont.innerHTML = `<p class="field-hint"><b>${empezaron} de ${filas.length}</b> alumnos ya entraron al taller. Una respuesta cuenta cuando tiene al menos ${D.minPalabras} palabras. 📥 = subió su Word de la Entrega 1 · 📬 = entregó (con fecha) · ✏️ = cambió su trabajo después de entregarlo. <b>Copia</b> = preguntas con más del ${D.maxCopia} % igual al compendio.</p>
    <div class="taller-bajar"><span>Descargar en Word:</span>${Object.entries(nEnt).map(([k, n]) => `<button type="button" class="chip-mon" data-mpent="${k}" aria-pressed="${k === MP_ENT}">${n}</button>`).join('')}
      <button type="button" class="btn btn-small" id="mp-zip">⬇ Todos en .zip</button><span class="field-hint" id="mp-zip-msg"></span></div>
    <div class="taller-tabla-wrap"><table class="taller-tabla"><thead><tr><th>Alumno</th><th>Platillo</th><th>1-12</th><th>13-20</th><th>21-23</th><th>Trabajo final</th><th>Copia</th><th>Última vez</th><th></th></tr></thead><tbody>
    ${filas.map(([a, d]) => {
      if (!d) return `<tr class="sin"><td>${escaparHTML(a.nombre)}</td><td colspan="8"><i>Aún no entra al taller</i></td></tr>`;
      const T = d.datos || {}, av = d.avance || {}, cp = Object.entries(T.copia || {}).filter(([, v]) => v > D.maxCopia).map(([n]) => n);
      const c = k => { const es = k === 'entrega1' ? null : estadoMiPlato(T, D, k); return `<td class="${(av[k] || 0) === tot[k] ? 'ok' : ''}">${av[k] || 0}/${tot[k]}${k === 'entrega1' && T.importado ? ' 📥' : ''}${es && es.entregada ? `<br><small title="${es.modificada ? 'Lo cambió después de entregarlo' : 'Entregado'}">${es.modificada ? '✏️' : '📬'} ${corta(es.t)}</small>` : ''}</td>`; };
      return `<tr><td>${escaparHTML(a.nombre)}</td><td>${escaparHTML(d.platillo || '—')}</td>${c('entrega1')}${c('entrega2')}${c('entregaFinal')}${(() => { const w = (((T.final || {}).secciones) || []).reduce((s, x) => s + pal(x), 0), es = estadoMiPlato(T, D, 'trabajoFinal'); return `<td class="${es.entregada && !es.modificada ? 'ok' : ''}">${w} pal.${es.entregada ? `<br><small title="${es.modificada ? 'Lo cambió después de entregarlo' : 'Entregado'}">${es.modificada ? '✏️' : '📬'} ${corta(es.t)}</small>` : ''}</td>`; })()}<td class="${cp.length ? 'mal' : ''}">${cp.length ? cp.join(', ') : '—'}</td><td>${fecha(d.actualizado)}</td><td class="taller-acc"><button type="button" class="btn btn-small taller-ver" data-mpver="${a.id}">Ver</button><button type="button" class="btn btn-small taller-word" data-mpword="${a.id}" title="Descargar su Word de la entrega elegida arriba">⬇ Word</button></td></tr>
        <tr class="taller-det" id="mpdet-${a.id}" hidden><td colspan="9"></td></tr>`;
    }).join('')}</tbody></table></div>`;
  const datos = Object.fromEntries(filas.map(([a, d]) => [a.id, d])), nombreDe = id => (alumnosCache.find(a => a.id === id) || {}).nombre || '';
  cont.querySelectorAll('[data-mpent]').forEach(b => b.addEventListener('click', () => { MP_ENT = b.dataset.mpent; cargarAvanceMiPlato(); }));
  cont.querySelectorAll('[data-mpword]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true; try { await wordMiPlato(datos[b.dataset.mpword].datos || {}, D, MP_ENT, nombreDe(b.dataset.mpword)); } finally { b.disabled = false; }
  }));
  document.getElementById('mp-zip').addEventListener('click', async e => {
    const b = e.currentTarget, msg = document.getElementById('mp-zip-msg'), con = filas.filter(([, d]) => d && d.datos);
    if (!con.length) { msg.textContent = 'Nadie ha escrito todavía.'; return; }
    b.disabled = true; msg.textContent = `Armando ${con.length} documentos…`;
    try {
      const docs = []; for (const [a, d] of con) docs.push(await wordMiPlato(d.datos, D, MP_ENT, a.nombre, { soloBlob: true }));
      await bajarZipWord(docs, `Mi_Plato_Mi_Historia_${{ entrega1: 'Entrega_1', entrega2: 'Entrega_2', entregaFinal: 'Entrega_final', trabajoFinal: 'Trabajo_final' }[MP_ENT]}_${slugArchivo(grupoActivo)}.zip`);
      msg.textContent = `✓ ${docs.length} documentos en el .zip`;
    } catch (er) { msg.textContent = 'No se pudo armar el .zip: ' + (er.message || er); } finally { b.disabled = false; }
  });
  cont.querySelectorAll('[data-mpver]').forEach(b => b.addEventListener('click', () => {
    const tr = document.getElementById('mpdet-' + b.dataset.mpver), T = datos[b.dataset.mpver].datos || {};
    if (!tr.hidden) { tr.hidden = true; b.textContent = 'Ver'; return; }
    const e = x => escaparHTML(x || '—'), cp = T.copia || {}, refs = [...(T.refs && T.refs.libro !== false ? [D.libro.apa] : []), ...((T.refs || {}).lista || []).map(r => r.apa), ...String((T.refs || {}).otras || '').split('\n').filter(x => x.trim())];
    tr.firstElementChild.innerHTML = `<div class="taller-detalle">
      <p><b>Platillo:</b> ${e(T.platillo)}${T.importado ? ` · 📥 Subió su Entrega 1 el ${new Date(T.importado.t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}` : ''}</p>
      ${D.preguntas.map(p => { const t = (T.respuestas || {})[p.n], w = pal(t); return `<details><summary>${p.n}. ${escaparHTML(p.texto)} <small>(${w} palabras${w && cp[p.n] ? ` · ${cp[p.n]} % igual al compendio${cp[p.n] > D.maxCopia ? ' ⚠️' : ''}` : ''})</small></summary><p class="taller-resp">${e(t)}</p></details>`; }).join('')}
      <details><summary>Referencias (${refs.length})</summary><ul>${refs.map(r => `<li>${escaparHTML(r.replace(/\*/g, ''))}</li>`).join('') || '<li>—</li>'}</ul></details></div>`;
    tr.hidden = false; b.textContent = 'Ocultar';
  }));
}

async function cargarEntregaProyecto(entrega) {
  const cont = document.getElementById(`proyecto-${entrega}-lista`);
  if (!cont) return;
  cont.innerHTML = '<p class="empty-inline">Cargando…</p>';
  const valores = {};
  const comentarios = {};
  await Promise.all(alumnosCache.map(async (a) => {
    try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', a.id, 'proyecto', entrega)); valores[a.id] = snap.exists() ? snap.data().calificacion : ''; comentarios[a.id] = snap.exists() ? (snap.data().comentario || '') : ''; }
    catch { valores[a.id] = ''; comentarios[a.id] = ''; }
  }));
  cont.innerHTML = '';
  alumnosCache.forEach(a => {
    const row = document.createElement('div');
    row.className = 'ens-row'; row.dataset.alumnoId = a.id;
    row.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}</span><input type="number" min="0" max="10" step="0.1" class="calif-input" value="${valores[a.id] ?? ''}" placeholder="0-10"><textarea class="proy-comentario" rows="2" placeholder="Comentarios para el alumno: qué salió bien y qué debe corregir (lo verá en Mi progreso)">${escaparHTML(comentarios[a.id] || '')}</textarea>`;
    cont.appendChild(row);
  });
}

async function guardarEntregaProyecto(entrega) {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const filas = document.querySelectorAll(`#proyecto-${entrega}-lista .ens-row`);
  const escrituras = [];
  filas.forEach(row => {
    const alumnoId = row.dataset.alumnoId;
    const input = row.querySelector('.calif-input');
    const calificacion = input.value === '' ? null : parseFloat(input.value);
    const comentario = (row.querySelector('.proy-comentario')?.value || '').trim();
    escrituras.push(setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'proyecto', entrega), { calificacion, comentario, actualizado: serverTimestamp() }));
  });
  try { await Promise.all(escrituras); } catch (err) { marcarResultado(`btn-guardar-${entrega}`, `${entrega}-msg`, false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado(`btn-guardar-${entrega}`, `${entrega}-msg`, true, '✓ Guardado.', '');
}

// ---------- EXAMEN EN LÍNEA ----------
let examenesAbiertos = [];
on('btn-guardar-examenes-abiertos', 'click', guardarExamenesAbiertos);
on('enlinea-parcial', 'change', cargarIntentos);

async function cargarExamenesAbiertos() {
  const cont = document.getElementById('examenes-abiertos-lista');
  if (!cont) return;
  if (!grupoActivo) { cont.innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'config', 'examenes')); examenesAbiertos = snap.exists() && Array.isArray(snap.data().abiertos) ? snap.data().abiertos : []; }
  catch { examenesAbiertos = []; }
  renderExamenesAbiertos();
}

function renderExamenesAbiertos() {
  const cont = document.getElementById('examenes-abiertos-lista');
  cont.innerHTML = '';
  PARCIALES_EXAMEN.forEach(p => {
    const abierto = examenesAbiertos.includes(p);
    const row = document.createElement('button');
    row.type = 'button'; row.className = 'asis-row ' + (abierto ? 'asis-presente' : 'asis-falta');
    row.innerHTML = `<span class="asis-dot"></span><span class="student-name">${ETIQUETAS_EXAMEN[p]}</span><span class="asis-estado-label">${abierto ? 'Abierto' : 'Cerrado'}</span>`;
    row.addEventListener('click', () => { examenesAbiertos = abierto ? examenesAbiertos.filter(x => x !== p) : [...examenesAbiertos, p]; renderExamenesAbiertos(); });
    cont.appendChild(row);
  });
}

async function guardarExamenesAbiertos() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  try { await setDoc(doc(db, 'grupos', grupoActivo, 'config', 'examenes'), { abiertos: examenesAbiertos, actualizado: serverTimestamp() }, { merge: true }); }
  catch (err) { marcarResultado('btn-guardar-examenes-abiertos', 'abiertos-msg', false, '', 'No se pudo guardar: ' + (err.message || err)); return; }
  marcarResultado('btn-guardar-examenes-abiertos', 'abiertos-msg', true, '✓ Guardado.', '');
}

// La tabla se mantiene EN VIVO: cada alumno tiene dos "escuchas" (su intento
// y su calificación de examen) y, en cuanto algo cambia en la base de datos,
// su fila se vuelve a pintar sola. No hace falta recargar la página.
let intentosSubs = [];
let intentosReloj = null;
let intentosPintado = null;
let intentosSesion = 0;

function detenerIntentosEnVivo() {
  intentosSubs.forEach(u => { try { u(); } catch { /* nada */ } });
  intentosSubs = [];
  clearInterval(intentosReloj); intentosReloj = null;
  clearTimeout(intentosPintado); intentosPintado = null;
  intentosSesion++;
}

const ESTADO_EXAMEN = {
  sin:       { texto: 'Sin iniciar', clase: 'mz-ex-sin' },
  en_curso:  { texto: 'En curso',    clase: 'mz-ex-curso' },
  bloqueado: { texto: 'Bloqueado',   clase: 'mz-ex-bloq' },
  entregado: { texto: 'Entregado',   clase: 'mz-ex-ok' },
};

// Tiempo restante de un intento en curso, con la misma cuenta que usa el
// examen del alumno (incluye pausas por reapertura y minutos extra).
function minutosRestantes(est) {
  const base = est.segundosAlPausar ?? ((est.minutos || 60) * 60);
  const desde = est.reanudadoEn || est.iniciado;
  if (!desde) return null;
  const seg = base + (est.minutosExtra || 0) * 60 - Math.floor((Date.now() - desde) / 1000);
  return Math.max(0, Math.ceil(seg / 60));
}

function filaIntentoHTML(parcial, { alumno, est, examenDoc }) {
  const clave = !est ? 'sin' : (est.estado || 'en_curso');
  const info = ESTADO_EXAMEN[clave] || ESTADO_EXAMEN.en_curso;
  let calif = '—', aciertos = '—', salidas = '—', acciones = '';

  if (clave === 'entregado') {
    calif = `${Number(est.calificacion ?? 0).toFixed(1)} / 10`;
    aciertos = `${est.aciertos}/${est.total}${est.automatico ? ' ⏱' : ''}`;
    salidas = est.salidas ? String(est.salidas) : '0';
    acciones = `<button type="button" class="mz-btn" data-descargar-examen="${alumno.id}">PDF</button><button type="button" class="mz-btn" data-reabrir-entregado="${alumno.id}" title="Vuelve a abrir el examen con sus respuestas guardadas y el tiempo que tú indiques">Reabrir</button>`;
  } else if (clave === 'bloqueado') {
    aciertos = `${Object.keys(est.respuestas || {}).length}/${(est.ids || []).length}`;
    salidas = String(est.salidas || 1);
    acciones = `<button type="button" class="mz-btn mz-btn-fuerte" data-reabrir="${alumno.id}">Reabrir</button><button type="button" class="mz-btn" data-extra="${alumno.id}">+ min</button>`;
  } else if (clave === 'en_curso') {
    const restante = minutosRestantes(est);
    calif = restante === null ? 'en curso' : `~${restante} min`;
    aciertos = `${Object.keys(est.respuestas || {}).length}/${(est.ids || []).length}`;
    salidas = String(est.salidas || 0);
    acciones = `<button type="button" class="mz-btn" data-extra="${alumno.id}">+ min</button>`;
  }

  // Permiso individual: sirve cuando el examen está cerrado para el grupo
  // (alumno que faltó o que se le reabrió). Si el examen está abierto para
  // todos, no hace falta.
  if (!examenesAbiertos.includes(parcial)) {
    const tiene = permisoIndividual(parcial).includes(alumno.id);
    acciones += tiene
      ? `<button type="button" class="mz-btn mz-btn-fuerte" data-permiso-quitar="${alumno.id}" title="Solo este alumno puede entrar a este examen, aunque esté cerrado para el grupo">Habilitado ✓</button>`
      : `<button type="button" class="mz-btn" data-permiso-dar="${alumno.id}" title="Abre este examen solo para este alumno">Habilitar</button>`;
  }

  // El Diagnóstico no tiene calificación oficial que ajustar.
  const esAjusteManual = examenDoc && examenDoc.origen && examenDoc.origen !== 'examen en línea';
  if (parcial !== 'diag') {
    if (esAjusteManual) calif = `${Number(examenDoc.calificacion).toFixed(1)} / 10 ✎`;
    acciones += `<button type="button" class="mz-btn" data-ajustar-examen="${alumno.id}">Ajustar</button>`;
  }

  return `
    <tr>
      <th class="mz-col-nombre" scope="row" title="${escaparHTML(alumno.nombre)}"><span class="mz-nombre-txt">${escaparHTML(alumno.nombre)}</span></th>
      <td class="mz-celda"><span class="mz-ex-chip ${info.clase}">${info.texto}</span></td>
      <td class="mz-celda mz-ex-dato"${esAjusteManual ? ' title="Calificación ajustada a mano por el docente"' : ''}>${calif}</td>
      <td class="mz-celda mz-ex-dato">${aciertos}</td>
      <td class="mz-celda mz-ex-dato">${salidas}</td>
      <td class="mz-celda mz-ex-acciones">${acciones || '—'}</td>
    </tr>`;
}

// Concentrado grupal por sección — solo para el Examen Diagnóstico.
// Usa las categorías codificadas en el id de cada reactivo
// (diag-a.. = Cultura gastronómica, diag-b.. = Historia/geografía,
// diag-c.. = Comprensión lectora, diag-d.. = Experiencia práctica,
// diag-e.. = Vocabulario y técnicas).
function pintarConcentradoDiag(contConcentrado, filas, bancoDiag) {
  const NOMBRE_CATEGORIA = {
    a: 'Cultura gastronómica general',
    b: 'Historia y geografía general',
    c: 'Comprensión lectora',
    d: 'Experiencia práctica en cocina',
    e: 'Vocabulario y técnicas culinarias',
  };
  const categoriaDe = {};
  bancoDiag.reactivos.forEach(r => { categoriaDe[r.id] = (r.id.split('-')[1] || '')[0]; });
  const correctasPorCat = { a: 0, b: 0, c: 0, d: 0, e: 0 };
  const totalPorCat = { a: 0, b: 0, c: 0, d: 0, e: 0 };
  let entregados = 0, sumaCalif = 0;
  filas.forEach(({ est }) => {
    if (est && est.estado === 'entregado' && Array.isArray(est.detalle)) {
      entregados++;
      sumaCalif += Number(est.calificacion) || 0;
      est.detalle.forEach(d => {
        const cat = categoriaDe[d.id];
        if (!cat || !(cat in totalPorCat)) return;
        totalPorCat[cat]++;
        if (d.correcto) correctasPorCat[cat]++;
      });
    }
  });
  if (entregados === 0) {
    contConcentrado.innerHTML = '<h4>Concentrado grupal — Examen Diagnóstico</h4><p class="empty-inline">Todavía nadie ha entregado este examen.</p>';
    return;
  }
  const filasCategoria = Object.keys(NOMBRE_CATEGORIA).map(cat => {
    const pct = totalPorCat[cat] ? (correctasPorCat[cat] / totalPorCat[cat] * 100) : 0;
    return `<div class="res-row"><span>${NOMBRE_CATEGORIA[cat]}</span><strong>${pct.toFixed(0)}% de aciertos</strong></div>`;
  }).join('');
  contConcentrado.innerHTML = `
    <h4>Concentrado grupal — Examen Diagnóstico</h4>
    <div class="res-row"><span>Alumnos que entregaron</span><strong>${entregados} de ${filas.length}</strong></div>
    <div class="res-row"><span>Promedio general del grupo</span><strong>${(sumaCalif / entregados).toFixed(1)} / 10</strong></div>
    ${filasCategoria}
    <p class="field-hint" style="margin-top:10px;">Porcentaje de aciertos promedio por sección, considerando solo a quienes ya entregaron.</p>`;
}

async function cargarIntentos() {
  detenerIntentosEnVivo();
  const sesion = intentosSesion;
  const cont = document.getElementById('intentos-lista');
  const empty = document.getElementById('intentos-empty');
  if (!cont) return;
  cont.innerHTML = '';
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }

  // Lista de alumnos recién leída, por si un nombre se corrigió en otro lado.
  try { await cargarAlumnos(); } catch { /* se usa la que ya está */ }
  if (sesion !== intentosSesion) return; // se cambió de pestaña o de examen mientras cargaba
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  const parcial = document.getElementById('enlinea-parcial').value;
  const grupo = grupoActivo;

  let btnTodos = document.getElementById('btn-descargar-examenes-grupo');
  if (!btnTodos) {
    btnTodos = document.createElement('button');
    btnTodos.id = 'btn-descargar-examenes-grupo'; btnTodos.type = 'button'; btnTodos.className = 'btn btn-ghost-dark btn-small'; btnTodos.style.marginBottom = '14px';
    cont.parentNode.insertBefore(btnTodos, cont);
  }
  btnTodos.textContent = `Descargar todos los exámenes de ${ETIQUETAS_EXAMEN[parcial]} (PDF)`;
  btnTodos.onclick = () => descargarExamenesGrupo(parcial);

  let contConcentrado = document.getElementById('concentrado-diag-grupal');
  let bancoDiag = null;
  if (parcial === 'diag') {
    if (!contConcentrado) {
      contConcentrado = document.createElement('div');
      contConcentrado.id = 'concentrado-diag-grupal';
      contConcentrado.className = 'res-card';
      contConcentrado.style.marginBottom = '14px';
      cont.parentNode.insertBefore(contConcentrado, cont);
    }
    contConcentrado.innerHTML = '<p class="empty-inline">Calculando concentrado grupal…</p>';
    try { bancoDiag = await cargarBancoExamen('diag'); }
    catch (err) { contConcentrado.innerHTML = `<p class="empty-inline">No se pudo calcular el concentrado: ${err.message || err}</p>`; }
    if (sesion !== intentosSesion) return;
  } else if (contConcentrado) {
    contConcentrado.remove(); contConcentrado = null;
  }

  // Estructura fija de la tabla; solo el cuerpo se repinta.
  cont.innerHTML = `
    <span class="en-vivo" id="intentos-en-vivo">En vivo — se actualiza solo</span>
    <div style="margin:10px 0;"><button type="button" class="btn btn-secondary" id="btn-tiempo-grupo">Dar más tiempo a todos los que no terminaron</button>
    <p class="field-hint" style="margin-top:6px;">Reabre, con los minutos que indiques, a todos los que no terminaron: todos los que lo abrieron y no contestaron todas las preguntas: los que se quedaron sin tiempo (⏱), los bloqueados, los que siguen en curso y los que lo entregaron incompleto o en blanco. Conservan sus respuestas. Quien contestó todo no se toca.</p></div>
    <div class="mz-scroll">
      <table class="mz-tabla">
        <thead>
          <tr>
            <th class="mz-col-nombre">Alumno</th>
            <th class="mz-col-act"><span class="mz-col-tit">Estado</span></th>
            <th class="mz-col-act"><span class="mz-col-tit">Calificación</span><span class="mz-col-sub">o tiempo</span></th>
            <th class="mz-col-act"><span class="mz-col-tit">Aciertos</span></th>
            <th class="mz-col-act"><span class="mz-col-tit">Salidas</span></th>
            <th class="mz-col-act mz-col-ancha"><span class="mz-col-tit">Acciones</span></th>
          </tr>
        </thead>
        <tbody id="intentos-tbody"><tr><td colspan="6" class="mz-celda">Cargando…</td></tr></tbody>
      </table>
    </div>
    <p class="field-hint" style="margin-top:10px;">Desliza la tabla de lado para ver todas las columnas. El reloj ⏱ marca que se entregó por tiempo agotado, y el lápiz ✎ que la calificación se ajustó a mano.</p>`;

  await cargarPermisos();
  const filas = alumnosCache.map(alumno => ({ alumno, est: null, examenDoc: null }));
  const btnGrupo = document.getElementById('btn-tiempo-grupo');
  if (btnGrupo) btnGrupo.addEventListener('click', () => darTiempoAlGrupo(parcial, filas));
  const porId = new Map(filas.map(f => [f.alumno.id, f]));
  let pendientesIniciales = filas.length * 2;

  const pintar = () => {
    if (sesion !== intentosSesion) return;
    const tbody = document.getElementById('intentos-tbody');
    if (!tbody) return;
    tbody.innerHTML = filas.map(f => filaIntentoHTML(parcial, f)).join('');
    tbody.querySelectorAll('[data-reabrir]').forEach(b => b.addEventListener('click', () => reabrirExamen(b.dataset.reabrir, parcial)));
    tbody.querySelectorAll('[data-extra]').forEach(b => b.addEventListener('click', () => darTiempoExtra(b.dataset.extra, parcial)));
    tbody.querySelectorAll('[data-permiso-dar]').forEach(b => b.addEventListener('click', async () => { await cambiarPermiso(parcial, b.dataset.permisoDar, true); pintar(); }));
    tbody.querySelectorAll('[data-permiso-quitar]').forEach(b => b.addEventListener('click', async () => { await cambiarPermiso(parcial, b.dataset.permisoQuitar, false); pintar(); }));
    tbody.querySelectorAll('[data-reabrir-entregado]').forEach(b => b.addEventListener('click', () => reabrirEntregado(b.dataset.reabrirEntregado, parcial)));
    tbody.querySelectorAll('[data-descargar-examen]').forEach(b => b.addEventListener('click', () => descargarExamenAlumno(b.dataset.descargarExamen, parcial)));
    tbody.querySelectorAll('[data-ajustar-examen]').forEach(b => b.addEventListener('click', () => ajustarCalificacionExamen(b.dataset.ajustarExamen, parcial)));
    if (contConcentrado && bancoDiag) pintarConcentradoDiag(contConcentrado, filas, bancoDiag);
  };
  // Varias actualizaciones seguidas (por ejemplo, 27 alumnos entrando a la
  // vez) se juntan en un solo repintado.
  const programarPintado = () => {
    if (pendientesIniciales > 0) return; // se pinta todo junto cuando llegó lo primero
    clearTimeout(intentosPintado);
    intentosPintado = setTimeout(pintar, 250);
  };
  const marcarConexion = (ok) => {
    const el = document.getElementById('intentos-en-vivo');
    if (!el) return;
    el.classList.toggle('sin-conexion', !ok);
    el.textContent = ok ? 'En vivo — se actualiza solo' : 'Sin conexión en vivo — recarga la página';
  };

  filas.forEach(f => {
    const base = ['grupos', grupo, 'alumnos', f.alumno.id];
    let primeraIntento = true, primeraExamen = true;
    const llegoPrimera = () => {
      pendientesIniciales--;
      if (pendientesIniciales === 0) pintar();
    };
    intentosSubs.push(onSnapshot(doc(db, ...base, 'intentos', parcial), snap => {
      const fila = porId.get(f.alumno.id); if (!fila) return;
      fila.est = snap.exists() ? snap.data() : null;
      marcarConexion(true);
      if (primeraIntento) { primeraIntento = false; llegoPrimera(); } else programarPintado();
    }, err => {
      console.warn('[en vivo] intento', f.alumno.id, err);
      marcarConexion(false);
      if (primeraIntento) { primeraIntento = false; llegoPrimera(); }
    }));
    intentosSubs.push(onSnapshot(doc(db, ...base, 'examenes', parcial), snap => {
      const fila = porId.get(f.alumno.id); if (!fila) return;
      fila.examenDoc = snap.exists() ? snap.data() : null;
      if (primeraExamen) { primeraExamen = false; llegoPrimera(); } else programarPintado();
    }, err => {
      console.warn('[en vivo] examen', f.alumno.id, err);
      if (primeraExamen) { primeraExamen = false; llegoPrimera(); }
    }));
  });

  // El tiempo restante de quienes están contestando se recalcula cada 30 s.
  intentosReloj = setInterval(() => {
    if (filas.some(f => f.est && f.est.estado === 'en_curso')) programarPintado();
  }, 30000);
}

let bancosExamenCache = {};
async function cargarBancoExamen(parcial) {
  if (bancosExamenCache[parcial]) return bancosExamenCache[parcial];
  // El Diagnóstico vive en un archivo con nombre distinto al patrón
  // examen_{parcial}.json de los demás parciales.
  const archivo = parcial === 'diag' ? 'data/examen_diagnostico.json' : `data/examen_${parcial}.json`;
  const res = await fetch(archivo, { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se encontró el banco de reactivos de ${ETIQUETAS_EXAMEN[parcial]} (HTTP ${res.status})`);
  const banco = await res.json();
  bancosExamenCache[parcial] = banco;
  return banco;
}

async function descargarExamenAlumno(alumnoId, parcial) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  if (!alumno) return;
  try {
    const [snap, banco] = await Promise.all([getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'intentos', parcial)), cargarBancoExamen(parcial)]);
    if (!snap.exists()) { alert('Este alumno no tiene un examen registrado en este parcial.'); return; }
    await reporteExamenAlumno({ nombreGrupo: nombreDelGrupo(), alumno, parcial, intento: snap.data(), banco });
  } catch (err) { console.error(err); alert('No se pudo generar el examen: ' + (err.message || err)); }
}

async function descargarExamenesGrupo(parcial) {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  if (alumnosCache.length === 0) { alert('Este grupo no tiene alumnos.'); return; }
  const btnTodos = document.getElementById('btn-descargar-examenes-grupo');
  const textoOriginal = btnTodos ? btnTodos.textContent : '';
  if (btnTodos) { btnTodos.disabled = true; btnTodos.textContent = 'Generando…'; }
  try {
    await cargarAlumnos();
    const banco = await cargarBancoExamen(parcial);
    const entregas = [];
    for (const alumno of alumnosCache) {
      let intento = null;
      try { const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', alumno.id, 'intentos', parcial)); intento = snap.exists() ? snap.data() : null; } catch { /* nada */ }
      entregas.push({ alumno, intento });
    }
    await reporteExamenGrupo({ nombreGrupo: nombreDelGrupo(), parcial, entregas, banco });
  } catch (err) { console.error(err); alert('No se pudo generar el PDF: ' + (err.message || err)); }
  finally { if (btnTodos) { btnTodos.disabled = false; btnTodos.textContent = textoOriginal; } }
}

async function reabrirExamen(alumnoId, parcial) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  if (!confirm(`¿Reabrir el examen de ${alumno?.nombre || 'este alumno'}?`)) return;
  const ref = doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'intentos', parcial);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const est = snap.data();
  const seg = est.segundosAlPausar ?? ((est.minutos || 60) * 60);
  await setDoc(ref, { ...est, estado: 'en_curso', segundosAlPausar: seg, minutosExtra: 0, reanudadoEn: Date.now(), reabiertoEn: new Date().toISOString(), actualizado: serverTimestamp() });
  await asegurarAcceso(parcial, [alumnoId]);
  const m = Math.floor(seg / 60), s = seg % 60;
  alert(`Examen reabierto. Continuará con ${m}:${String(s).padStart(2, '0')}.`);
}

// ---------- Permiso individual de examen ----------
let permisosIndividuales = {};
function permisoIndividual(parcial) { return permisosIndividuales[parcial] || []; }

async function cargarPermisos() {
  try {
    const snap = await getDoc(doc(db, 'grupos', grupoActivo, 'config', 'examenes'));
    const d = snap.exists() ? snap.data() : {};
    permisosIndividuales = d.individual || {};
    examenesAbiertos = Array.isArray(d.abiertos) ? d.abiertos : [];
  } catch { /* se queda lo que había */ }
}

async function cambiarPermiso(parcial, alumnoId, dar) {
  await cargarPermisos();
  const lista = new Set(permisoIndividual(parcial));
  if (dar) lista.add(alumnoId); else lista.delete(alumnoId);
  permisosIndividuales[parcial] = [...lista];
  await setDoc(doc(db, 'grupos', grupoActivo, 'config', 'examenes'), { individual: { [parcial]: [...lista] }, actualizado: serverTimestamp() }, { merge: true });
}

// Si el examen está cerrado para el grupo, reabrirle a alguien también le
// da permiso individual; si no, no podría verlo.
async function asegurarAcceso(parcial, alumnoIds) {
  await cargarPermisos();
  if (examenesAbiertos.includes(parcial)) return;
  const lista = new Set(permisoIndividual(parcial));
  alumnoIds.forEach(id => lista.add(id));
  permisosIndividuales[parcial] = [...lista];
  await setDoc(doc(db, 'grupos', grupoActivo, 'config', 'examenes'), { individual: { [parcial]: [...lista] }, actualizado: serverTimestamp() }, { merge: true });
}

// Intento que vuelve a quedar abierto con sus respuestas y N minutos por
// delante. Se quitan los datos de la entrega anterior; al volver a entregar,
// el examen se califica de nuevo con todas sus respuestas.
function intentoReabierto(est, minutos) {
  const { aciertos, total, calificacion, detalle, entregadoEn, automatico, ...resto } = est;
  return { ...resto, estado: 'en_curso', segundosAlPausar: minutos * 60, minutosExtra: 0,
    reanudadoEn: Date.now(), reabiertoEn: new Date().toISOString(), actualizado: serverTimestamp() };
}

function pedirMinutos(texto) {
  const n = parseInt(prompt(texto, '20'), 10);
  return isNaN(n) || n <= 0 ? null : n;
}

async function reabrirEntregado(alumnoId, parcial) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  const ref = doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'intentos', parcial);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const est = snap.data();
  const aviso = parcial === 'diag' ? '' : '\n\nOjo: es un examen con valor. Al volver a entregar, su calificación se reemplaza por la nueva.';
  const n = pedirMinutos(`${alumno?.nombre || 'Este alumno'} ya entregó (${est.aciertos}/${est.total}${est.automatico ? ', por tiempo agotado' : ''}).\n\nSe reabre con sus respuestas guardadas. ¿Cuántos minutos le das?${aviso}`);
  if (!n) return;
  await setDoc(ref, intentoReabierto(est, n));
  await asegurarAcceso(parcial, [alumnoId]);
  alert(`Examen reabierto con ${n} minutos. Que el alumno recargue la página y entre de nuevo a Examen.`);
}

async function darTiempoAlGrupo(parcial, filas) {
  // Cuenta como pendiente todo el que lo abrió y no contestó TODO: en curso,
  // bloqueado, entregado por tiempo, o entregado a medias (incluso en blanco).
  const contestadas = est => Object.keys(est.respuestas || {}).length;
  const pendientes = filas.filter(f => f.est && (f.est.estado !== 'entregado' || f.est.automatico || contestadas(f.est) < (f.est.ids || []).length));
  const sinAbrir = filas.filter(f => !f.est).length;
  if (pendientes.length === 0) { alert('Nadie tiene el examen pendiente: todos los que lo abrieron contestaron todas las preguntas.' + (sinAbrir ? `\n\n${sinAbrir} alumno(s) no lo han abierto: al iniciarlo tendrán el tiempo completo.` : '')); return; }
  const n = pedirMinutos(`Se reabrirá el ${ETIQUETAS_EXAMEN[parcial]} a ${pendientes.length} alumno(s) que no terminaron:\n\n${pendientes.map(f => '• ' + f.alumno.nombre).join('\n')}\n\nConservan sus respuestas.${sinAbrir ? `\n(${sinAbrir} que no lo han abierto tendrán el tiempo completo al iniciarlo.)` : ''}\n\n¿Cuántos minutos les das a partir de ahora?`);
  if (!n) return;
  const ahora = Date.now();
  await asegurarAcceso(parcial, pendientes.map(f => f.alumno.id));
  await Promise.all(pendientes.map(f => setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', f.alumno.id, 'intentos', parcial), { ...intentoReabierto(f.est, n), reanudadoEn: ahora })));
  alert(`Listo: ${pendientes.length} alumno(s) con ${n} minutos. Que recarguen la página y entren de nuevo a Examen.\n\nEl tiempo empieza a correr desde ahora; si lo harán mañana en clase, usa este botón mañana al iniciar.`);
}

async function darTiempoExtra(alumnoId, parcial) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  const ref = doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'intentos', parcial);
  const snap = await getDoc(ref);
  if (!snap.exists()) { alert('Ese alumno todavía no ha iniciado el examen.'); return; }
  const est = snap.data();
  const base = est.segundosAlPausar ?? ((est.minutos || 60) * 60);
  const desde = est.reanudadoEn || est.iniciado;
  const restante = est.estado === 'bloqueado' ? base : Math.max(0, base + (est.minutosExtra || 0) * 60 - Math.floor((Date.now() - desde) / 1000));
  const rm = Math.floor(restante / 60), rs = restante % 60;
  const min = prompt(`${alumno?.nombre || 'Este alumno'} tiene ${rm}:${String(rs).padStart(2, '0')} restantes.\n\n¿Cuántos minutos EXTRA le agrego?`, '10');
  const n = parseInt(min, 10);
  if (isNaN(n) || n <= 0) return;
  await setDoc(ref, { ...est, minutosExtra: (est.minutosExtra || 0) + n, actualizado: serverTimestamp() });
  await asegurarAcceso(parcial, [alumnoId]);
  alert(`Se agregaron ${n} minutos.`);
}

async function ajustarCalificacionExamen(alumnoId, parcial) {
  const alumno = alumnosCache.find(a => a.id === alumnoId);
  const actualRef = doc(db, 'grupos', grupoActivo, 'alumnos', alumnoId, 'examenes', parcial);
  let actual = null;
  try { const snap = await getDoc(actualRef); actual = snap.exists() ? snap.data() : null; } catch { /* nada */ }
  const sugerido = actual && actual.calificacion !== undefined ? actual.calificacion : '';
  const etiquetaParcial = parcial === 'p2' ? `${ETIQUETAS_EXAMEN[parcial]} (solo la parte escrita)` : ETIQUETAS_EXAMEN[parcial];
  const val = prompt(`Calificación de examen para ${alumno?.nombre || 'este alumno'} — ${etiquetaParcial} (0-10).`, sugerido !== '' ? String(sugerido) : '');
  if (val === null) return;
  const calificacion = parseFloat(val);
  if (isNaN(calificacion) || calificacion < 0 || calificacion > 10) { alert('Escribe un número entre 0 y 10.'); return; }
  try { await setDoc(actualRef, { calificacion, origen: 'ajuste manual del docente', actualizado: serverTimestamp() }); }
  catch (err) { alert('No se pudo guardar el ajuste: ' + (err.message || err)); return; }
  alert(`Calificación actualizada a ${calificacion.toFixed(1)} / 10.`);
}

// ---------- HISTORIAL ----------
async function datosDeAlumno(alumnoId) {
  const base = ['grupos', grupoActivo, 'alumnos', alumnoId];
  const juegosP = Promise.all(JUEGOS_FINAL.map(id => getDoc(doc(db, ...base, 'atlas', 'tarea-juego-' + id)).catch(() => null)));
  const [alumnoSnap, catalogoSnap, tarSnap, partSnap, asisSnap, unifP1, unifP2, exaP1, exaP2, exaFinal, practicoP2, proyE1, proyE2, proyEF, actSnap] = await Promise.all([
    // Documento del alumno: ahí se guardan las decisiones de redondeo.
    getDoc(doc(db, ...base)).catch(() => null),
    // Catálogo de tareas del grupo: define cuántas tareas existen en cada
    // parcial. Es el denominador del promedio, para que una tarea del
    // catálogo que el alumno no entregó cuente como cero.
    getDocs(collection(db, 'grupos', grupoActivo, 'tareas_catalogo')).catch(() => null),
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
  ]);
  const juegos = (await juegosP).filter(x => x && x.exists()).map(x => x.data());
  return {
    juegos,
    actividades: actSnap ? actSnap.docs.map(d => d.data()) : [],
    redondeos: alumnoSnap && alumnoSnap.exists() ? (alumnoSnap.data().redondeos || {}) : {},
    catalogoTareas: catalogoSnap ? catalogoSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    // Se conserva el id del documento: es el mismo id que la tarea tiene en
    // el catálogo, y es con lo que se emparejan entregadas contra esperadas.
    tareas: tarSnap ? tarSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    participaciones: partSnap ? partSnap.docs.map(d => ({ id: d.id, ...d.data() })) : [],
    asistencias: asisSnap ? asisSnap.docs.map(d => d.data()) : [],
    uniformes: { p1: unifP1 && unifP1.exists() ? unifP1.data() : null, p2: unifP2 && unifP2.exists() ? unifP2.data() : null },
    examenes: { p1: exaP1 && exaP1.exists() ? exaP1.data() : null, p2: exaP2 && exaP2.exists() ? exaP2.data() : null, final: exaFinal && exaFinal.exists() ? exaFinal.data() : null },
    practico: { p2: practicoP2 && practicoP2.exists() ? practicoP2.data() : null },
    proyecto: { entrega1: proyE1 && proyE1.exists() ? proyE1.data() : null, entrega2: proyE2 && proyE2.exists() ? proyE2.data() : null, entregaFinal: proyEF && proyEF.exists() ? proyEF.data() : null },
  };
}

let parcialesReporte = ['p1', 'p2', 'final'];
function renderParcialesReporte() {
  const cont = document.getElementById('hist-parciales');
  if (!cont) return;
  cont.innerHTML = '';
  PARCIALES.forEach(p => {
    const incluido = parcialesReporte.includes(p);
    const row = document.createElement('button');
    row.type = 'button'; row.className = 'asis-row ' + (incluido ? 'asis-presente' : 'asis-falta');
    row.innerHTML = `<span class="asis-dot"></span><span class="student-name">${NOMBRES_PARCIAL[p]}</span><span class="asis-estado-label">${incluido ? 'Incluido' : 'Omitido'}</span>`;
    row.addEventListener('click', () => {
      if (incluido) { if (parcialesReporte.length === 1) { alert('Deja al menos un parcial incluido.'); return; } parcialesReporte = parcialesReporte.filter(x => x !== p); }
      else { parcialesReporte = [...parcialesReporte, p]; }
      renderParcialesReporte();
    });
    cont.appendChild(row);
  });
}

on('hist-modo', 'change', () => { document.getElementById('hist-alumno-wrap').hidden = document.getElementById('hist-modo').value !== 'alumno'; });

function renderSelectHistAlumno() {
  const selectHist = document.getElementById('hist-alumno-select');
  if (!selectHist) return;
  const actual = selectHist.value;
  selectHist.innerHTML = '<option value="">— Elige un alumno —</option>';
  alumnosCache.forEach(a => { const opt = document.createElement('option'); opt.value = a.id; opt.textContent = a.nombre; selectHist.appendChild(opt); });
  if (actual && alumnosCache.some(a => a.id === actual)) selectHist.value = actual;
}

on('btn-pdf', 'click', generarPDF);

// Antes de cualquier reporte se vuelve a leer la lista de alumnos desde la
// base de datos. Así, si un nombre se corrigió (en esta pestaña, en otra
// ventana o en el celular), el reporte usa el registro nuevo y no uno viejo
// que ya quedó vacío — eso era lo que sacaba a un alumno en ceros.
async function refrescarAlumnos() {
  await cargarAlumnos();
  renderSelectHistAlumno();
}

// Revisa si hay calificaciones en la zona .51-.59 sin decidir. Si las hay,
// pregunta antes de generar. Devuelve false si el docente prefiere decidir
// primero.
function confirmarPendientes(lista) {
  const pendientes = [];
  lista.forEach(({ alumno, datos }) => {
    const res = {};
    PARCIALES.forEach(p => { res[p] = calcularParcial(p, datos); });
    zonaDeDecision(res, datos.redondeos).filter(x => x.calif.pendiente)
      .forEach(x => pendientes.push(`• ${alumno.nombre} — ${NOMBRES_REDONDEO[x.clave]}: ${x.calif.cruda.toFixed(2)}`));
  });
  if (pendientes.length === 0) return true;
  return confirm(`Hay ${pendientes.length} calificación(es) por decidir (¿subir o dejar?):\n\n${pendientes.slice(0, 12).join('\n')}${pendientes.length > 12 ? '\n…' : ''}\n\nPuedes decidirlas en "Redondeos por decidir", aquí mismo en Historial.\n\n¿Generar de todos modos? Saldrán marcadas como "por decidir".`);
}

async function generarPDF() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const modo = document.getElementById('hist-modo').value;
  const elegido = document.getElementById('hist-alumno-select').value;
  const msg = document.getElementById('export-msg');
  msg.textContent = 'Generando reporte…'; msg.hidden = false;
  try {
    await refrescarAlumnos();
    if (alumnosCache.length === 0) { alert('Este grupo no tiene alumnos.'); msg.hidden = true; return; }
    if (modo === 'alumno') {
      if (!elegido) { alert('Elige un alumno de la lista.'); msg.hidden = true; return; }
      const alumno = alumnosCache.find(a => a.id === elegido);
      if (!alumno) { alert('Ese alumno ya no está con ese nombre (probablemente se corrigió). La lista ya se actualizó: vuelve a elegirlo.'); msg.hidden = true; return; }
      const datos = await datosDeAlumno(alumno.id);
      if (!confirmarPendientes([{ alumno, datos }])) { msg.hidden = true; return; }
      await reporteAlumno({ nombreGrupo: nombreDelGrupo(), alumno, datos });
    } else {
      const alumnos = [];
      for (const alumno of alumnosCache) { alumnos.push({ alumno, datos: await datosDeAlumno(alumno.id) }); }
      if (!confirmarPendientes(alumnos)) { msg.hidden = true; return; }
      await reporteGrupo({ nombreGrupo: nombreDelGrupo(), grupoId: grupoActivo, alumnos, parciales: parcialesReporte });
    }
    msg.textContent = '✓ Reporte abierto en una ventana nueva.';
    setTimeout(() => { msg.hidden = true; }, 4000);
  } catch (err) { console.error(err); msg.textContent = 'No se pudo generar el reporte: ' + (err.message || err); }
}

// ---------- REDONDEOS POR DECIDIR ----------
// Lista de calificaciones en la zona .51-.59 (como 9.52). El docente decide
// si sube o se queda; la decisión se guarda en el documento del alumno.
async function cargarRedondeos() {
  const cont = document.getElementById('hist-redondeos');
  if (!cont) return;
  if (!grupoActivo || alumnosCache.length === 0) { cont.innerHTML = '<p class="empty-inline">Sin alumnos.</p>'; return; }
  cont.innerHTML = '<p class="empty-inline">Revisando calificaciones…</p>';
  const items = [];
  for (const alumno of alumnosCache) {
    let datos;
    try { datos = await datosDeAlumno(alumno.id); } catch { continue; }
    const res = {};
    PARCIALES.forEach(p => { res[p] = calcularParcial(p, datos); });
    zonaDeDecision(res, datos.redondeos).forEach(x => items.push({ alumno, ...x }));
  }
  if (items.length === 0) {
    cont.innerHTML = '<p class="empty-inline">✓ No hay calificaciones entre .51 y .59. Todo se redondea solo.</p>';
    return;
  }
  const pend = items.filter(x => x.calif.pendiente).length;
  cont.innerHTML = `
    <p class="field-hint" style="margin-top:0;">${pend > 0 ? `<strong>${pend} por decidir.</strong> ` : '✓ Todas decididas. '}Puedes cambiar una decisión cuando quieras.</p>
    ${items.map((x, i) => `
      <div class="redondeo-row${x.calif.pendiente ? ' redondeo-pend' : ''}">
        <div class="redondeo-info">
          <span class="student-name">${escaparHTML(x.alumno.nombre)}</span>
          <span class="redondeo-detalle">${NOMBRES_REDONDEO[x.clave]}: <strong>${x.calif.cruda.toFixed(2)}</strong>${x.calif.pendiente ? ' · por decidir' : ` · quedó en ${x.calif.oficial}`}</span>
        </div>
        <div class="redondeo-botones">
          <button type="button" class="mz-btn${x.calif.decidido && x.calif.oficial === x.calif.arriba ? ' mz-btn-fuerte' : ''}" data-r="${i}" data-valor="${x.calif.arriba}">Subir a ${x.calif.arriba}</button>
          <button type="button" class="mz-btn${x.calif.decidido && x.calif.oficial === x.calif.abajo ? ' mz-btn-fuerte' : ''}" data-r="${i}" data-valor="${x.calif.abajo}">Dejar en ${x.calif.abajo}</button>
        </div>
      </div>`).join('')}`;
  cont.querySelectorAll('[data-r]').forEach(btn => btn.addEventListener('click', async () => {
    const x = items[Number(btn.dataset.r)];
    const valor = Number(btn.dataset.valor);
    cont.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      await setDoc(doc(db, 'grupos', grupoActivo, 'alumnos', x.alumno.id),
        { redondeos: { [x.clave]: { centesimas: x.calif.centesimas, valor, decidido: serverTimestamp() } } }, { merge: true });
    } catch (err) {
      alert('No se pudo guardar la decisión: ' + (err.message || err));
    }
    await cargarRedondeos();
    vistaRapida('historial', { db, grupoActivo, alumnos: alumnosCache, datosDeAlumno });
  }));
}

function cargarHistorial() {
  const cont = document.getElementById('hist-lista-alumnos');
  const empty = document.getElementById('historial-empty');
  const resumen = document.getElementById('hist-resumen');
  if (!cont) return;
  cont.innerHTML = ''; resumen.hidden = true;
  { const rc = document.getElementById('rs-cont'); if (rc && rc.dataset.g !== String(grupoActivo)) { rc.innerHTML = ''; rc.dataset.g = String(grupoActivo); } }
  renderParcialesReporte(); renderSelectHistAlumno(); cargarRedondeos();
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  if (alumnosCache.length === 0) { empty.hidden = false; empty.textContent = 'Este grupo aún no tiene alumnos.'; return; }
  empty.hidden = true;
  alumnosCache.forEach(a => {
    const row = document.createElement('button');
    row.type = 'button'; row.className = 'asis-row';
    row.innerHTML = `<span class="student-name">${escaparHTML(a.nombre)}</span><span class="asis-estado-label">Ver resumen →</span>`;
    row.addEventListener('click', () => mostrarResumenAlumno(a));
    cont.appendChild(row);
  });
}

async function mostrarResumenAlumno(alumno) {
  const resumen = document.getElementById('hist-resumen');
  resumen.hidden = false;
  resumen.innerHTML = `<p class="eval-alumno-activo">Resumen de: ${escaparHTML(alumno.nombre)}</p><p class="empty-inline">Cargando…</p>`;
  resumen.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const datos = await datosDeAlumno(alumno.id);
  const resultados = {};
  PARCIALES.forEach(p => { resultados[p] = calcularParcial(p, datos); });
  const cuatri = calcularCuatrimestreRedondeado(resultados, datos.redondeos);

  const filaRubro = (nombre, pts, tope) => `<div class="res-row"><span>${nombre}</span><strong>${pts.toFixed(1)} / ${tope}</strong></div>`;
  const listaDetalleHTML = (lista, vacio, conCalificacion) => {
    if (!lista || lista.length === 0) return `<p class="empty-inline">${vacio}</p>`;
    const filas = lista.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
      .map(x => `<li>${escaparHTML(x.fecha || 'sin fecha')} — ${escaparHTML(x.nombre || '')}${conCalificacion ? `: <strong>${(Number(x.calificacion) || 0).toFixed(1)}/10</strong>` : ''}</li>`).join('');
    return `<ul style="margin:6px 0 0; padding-left:18px; font-size:.85em;">${filas}</ul>`;
  };
  // Lista de tareas que marca explícitamente las no entregadas.
  const listaTareasHTML = (entregadas, faltantes) => {
    const items = [
      ...(entregadas || []).map(x => ({ ...x, entregada: true })),
      ...(faltantes || []).map(x => ({ ...x, entregada: false })),
    ];
    if (items.length === 0) return `<p class="empty-inline">Sin tareas registradas.</p>`;
    const filas = items.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
      .map(x => x.entregada
        ? `<li>${escaparHTML(x.fecha || 'sin fecha')} — ${escaparHTML(x.nombre || '')}: <strong>${(Number(x.calificacion) || 0).toFixed(1)}/10</strong></li>`
        : `<li>${escaparHTML(x.fecha || 'sin fecha')} — ${escaparHTML(x.nombre || '')}: <strong>no entregada (0/10)</strong></li>`)
      .join('');
    return `<ul style="margin:6px 0 0; padding-left:18px; font-size:.85em;">${filas}</ul>`;
  };
  const etiquetaTareas = (r) => `Tareas (${r.esperadas ? `${r.entregadas} de ${r.esperadas} entregadas` : 'sin tareas registradas'})`;

  resumen.innerHTML = `
    <p class="eval-alumno-activo">Resumen de: ${escaparHTML(alumno.nombre)}</p>
    ${PARCIALES.map(p => {
      const r = resultados[p];
      const esFinal = p === 'final';
      const esP2 = p === 'p2';
      let cuerpo;
      if (esFinal) {
        cuerpo = filaRubro('Examen', r.examen.pts, r.examen.tope) +
          filaRubro('Proyecto — Entrega 1', r.proyecto.detalle.entrega1.pts, r.proyecto.detalle.entrega1.tope) +
          filaRubro('Proyecto — Entrega 2', r.proyecto.detalle.entrega2.pts, r.proyecto.detalle.entrega2.tope) +
          filaRubro('Proyecto — Entrega final', r.proyecto.detalle.entregaFinal.pts, r.proyecto.detalle.entregaFinal.tope) +
          (r.tareasParticipacion.desglose ? filaRubro('Tareas (bloque final)', r.tareasParticipacion.desglose.tareas.pts, 10) + filaRubro(`Participación (juegos ${r.tareasParticipacion.juegos.hechos} de ${r.tareasParticipacion.juegos.total} · repaso ${r.tareasParticipacion.repaso.completados.length} de 4 temas)`, r.tareasParticipacion.desglose.participacion.pts, 5) : filaRubro('Tareas y Participación', r.tareasParticipacion.pts, r.tareasParticipacion.tope)) +
          filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope) +
          `<details class="prog-detalle-bloque" style="margin-top:8px;"><summary>Ver fechas — Tareas y Participación</summary>${listaDetalleHTML([...r.tareasParticipacion.lista], 'Sin capturas.', true)}</details>`;
      } else if (esP2) {
        cuerpo = filaRubro('Examen escrito', r.examenEscrito.pts, r.examenEscrito.tope) +
          filaRubro('Examen práctico', r.practico.pts, r.practico.tope) +
          filaRubro(etiquetaTareas(r.tareas), r.tareas.pts, r.tareas.tope) +
          filaRubro(`Participación (${r.participacion.texto})`, r.participacion.pts, r.participacion.tope) +
          filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope) +
          filaRubro('Uniformes', r.uniformes.pts, r.uniformes.tope) +
          `<details class="prog-detalle-bloque" style="margin-top:8px;"><summary>Ver fechas — Tareas y Participación</summary><p class="field-hint" style="margin:8px 0 2px;">Tareas:</p>${listaTareasHTML(r.tareas.lista, r.tareas.faltantes)}<p class="field-hint" style="margin:10px 0 2px;">Participación:</p>${listaDetalleHTML(r.participacion.lista, 'Sin participación capturada.', false)}</details>`;
      } else {
        cuerpo = filaRubro('Examen', r.examen.pts, r.examen.tope) +
          filaRubro(etiquetaTareas(r.tareas), r.tareas.pts, r.tareas.tope) +
          filaRubro(`Participación (${r.participacion.texto})`, r.participacion.pts, r.participacion.tope) +
          filaRubro('Asistencia', r.asistencia.pts, r.asistencia.tope) +
          filaRubro('Uniformes', r.uniformes.pts, r.uniformes.tope) +
          `<details class="prog-detalle-bloque" style="margin-top:8px;"><summary>Ver fechas — Tareas y Participación</summary><p class="field-hint" style="margin:8px 0 2px;">Tareas:</p>${listaTareasHTML(r.tareas.lista, r.tareas.faltantes)}<p class="field-hint" style="margin:10px 0 2px;">Participación:</p>${listaDetalleHTML(r.participacion.lista, 'Sin participación capturada.', false)}</details>`;
      }
      return `<div class="res-card"><h4>${NOMBRES_PARCIAL[p]}</h4>${cuerpo}<div class="res-row res-total"><span>Total</span><strong>${r.total.toFixed(1)} / 100 pts</strong></div><div class="res-row res-total"><span>Calificación (redondeada)</span><strong>${textoCalificacion(r.calif)}</strong></div></div>`;
    }).join('')}
    <div class="score-display">Calificación del cuatrimestre: ${textoCalificacion(cuatri.calif)} / 10</div>
    <p class="field-hint">Promedio de Parcial 1 y Parcial 2 (ya redondeados), promediado con el Examen Final (redondeado): ${cuatri.promedio.toFixed(2)}.${cuatri.bloquesPendientes.length ? ' Hay bloques por decidir en "Redondeos por decidir".' : ''}</p>
  `;
}

on('btn-exportar', 'click', exportarCalificaciones);

async function exportarCalificaciones() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  if (alumnosCache.length === 0) { alert('Este grupo no tiene alumnos.'); return; }
  const msg = document.getElementById('export-msg');
  msg.textContent = 'Preparando archivo…'; msg.hidden = false;

  try { await refrescarAlumnos(); } catch { /* se usa la lista que ya está */ }
  const filas = [['Alumno', 'Parcial', 'Examen escrito', 'Examen práctico', 'Proyecto', 'Tareas', 'Tareas entregadas', 'Participación', 'Asistencia', 'Uniformes', 'TOTAL (100)', 'Calificación sin redondear', 'Calificación redondeada']];
  for (const alumno of alumnosCache) {
    const datos = await datosDeAlumno(alumno.id);
    const resultados = {};
    PARCIALES.forEach(p => {
      const r = calcularParcial(p, datos);
      resultados[p] = r;
      const califs = [r.calif.cruda.toFixed(2), r.calif.pendiente ? 'POR DECIDIR' : String(r.calif.oficial)];
      if (p === 'final') {
        filas.push([alumno.nombre, NOMBRES_PARCIAL[p], r.examen.pts.toFixed(1), '—', r.proyecto.pts.toFixed(1), r.tareasParticipacion.pts.toFixed(1), '—', '—', r.asistencia.pts.toFixed(1), '—', r.total.toFixed(1), ...califs]);
      } else if (p === 'p2') {
        filas.push([alumno.nombre, NOMBRES_PARCIAL[p], r.examenEscrito.pts.toFixed(1), r.practico.pts.toFixed(1), '—', r.tareas.pts.toFixed(1), `${r.tareas.entregadas ?? 0} de ${r.tareas.esperadas ?? 0}`, r.participacion.pts.toFixed(1), r.asistencia.pts.toFixed(1), r.uniformes.pts.toFixed(1), r.total.toFixed(1), ...califs]);
      } else {
        filas.push([alumno.nombre, NOMBRES_PARCIAL[p], r.examen.pts.toFixed(1), '—', '—', r.tareas.pts.toFixed(1), `${r.tareas.entregadas ?? 0} de ${r.tareas.esperadas ?? 0}`, r.participacion.pts.toFixed(1), r.asistencia.pts.toFixed(1), r.uniformes.pts.toFixed(1), r.total.toFixed(1), ...califs]);
      }
    });
    const cuatri = calcularCuatrimestreRedondeado(resultados, datos.redondeos);
    filas.push([alumno.nombre, 'CUATRIMESTRE', '', '', '', '', '', '', '', '', '', cuatri.promedio.toFixed(2), cuatri.calif.pendiente ? 'POR DECIDIR' : String(cuatri.calif.oficial)]);
  }

  const csv = (arr) => arr.map(f => f.map(v => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
  const contenido = '\uFEFF' + `CALIFICACIONES — ${nombreDelGrupo()}\nGenerado: ${new Date().toLocaleString('es-MX')}\n\n` + csv(filas);
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `calificaciones-grupo-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  msg.textContent = '✓ Archivo descargado. Ábrelo con Excel.';
  setTimeout(() => { msg.hidden = true; }, 4000);
}

// ---------- AVISOS ----------
on('btn-publicar-aviso', 'click', publicarAviso);

async function cargarAvisos() {
  const cont = document.getElementById('avisos-lista');
  const empty = document.getElementById('avisos-empty');
  { const h = document.getElementById('aviso-hasta'); if (h && !h.value) h.value = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA'); }
  cont.innerHTML = '';
  if (!grupoActivo) { empty.hidden = false; empty.textContent = 'Elige un grupo primero.'; return; }
  const snap = await getDocs(query(collection(db, 'grupos', grupoActivo, 'avisos'), orderBy('creado', 'desc')));
  empty.hidden = !snap.empty;
  if (snap.empty) { empty.textContent = 'Aún no has publicado avisos en este grupo.'; return; }
  let dest = null; try { const g = await getDoc(doc(db, 'grupos', grupoActivo)); dest = g.exists() ? g.data().avisoDestacado || null : null; } catch { /* */ }
  const hoyISO = new Date().toLocaleDateString('en-CA');
  snap.forEach(d => {
    const a = d.data(), esDest = dest && a.aid && dest.id === a.aid, vigente = esDest && (!dest.hasta || dest.hasta >= hoyISO);
    const div = document.createElement('div');
    div.className = 'aviso-card' + (vigente ? ' aviso-card-dest' : '');
    div.innerHTML = `<div class="aviso-card-top"><span class="aviso-card-titulo">${vigente ? '📣 ' : ''}${escaparHTML(a.titulo || 'Sin título')}</span><span>${esDest ? `<button type="button" class="btn btn-small btn-ghost-dark" data-quitar>Quitar franja</button> ` : ''}<button type="button" class="btn-delete-student" data-id="${d.id}">Eliminar</button></span></div><div class="aviso-card-texto">${escaparHTML(a.texto || '')}</div>${esDest ? `<p class="field-hint aviso-vistos">${vigente ? `Destacado hasta el ${dest.hasta ? new Date(dest.hasta + 'T12:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) : '—'}` : 'La franja ya venció'} · <span>contando quién le dio «Enterado»…</span></p>` : ''}`;
    div.querySelector('.btn-delete-student').addEventListener('click', async () => {
      if (!confirm('¿Eliminar este aviso?')) return;
      await deleteDoc(doc(db, 'grupos', grupoActivo, 'avisos', d.id));
      if (esDest) await setDoc(doc(db, 'grupos', grupoActivo), { avisoDestacado: deleteField() }, { merge: true }).catch(() => {});
      cargarAvisos();
    });
    const q = div.querySelector('[data-quitar]');
    if (q) q.addEventListener('click', async () => { await setDoc(doc(db, 'grupos', grupoActivo), { avisoDestacado: deleteField() }, { merge: true }); cargarAvisos(); });
    if (esDest) (async () => {
      const vis = await Promise.all(alumnosCache.map(async al => { try { const s = await getDoc(doc(db, 'grupos', grupoActivo, 'alumnos', al.id, 'atlas', 'tarea-aviso-' + a.aid)); return s.exists() ? al : null; } catch { return null; } }));
      const si = vis.filter(Boolean), no = alumnosCache.filter(al => !si.includes(al));
      const sp = div.querySelector('.aviso-vistos span'); if (sp) sp.innerHTML = `<b>${si.length} de ${alumnosCache.length}</b> dieron «Enterado» con su sesión iniciada${no.length ? `<details><summary>Ver quién falta</summary>${no.map(al => escaparHTML(al.nombre)).join(', ')}</details>` : ''}`;
    })();
    cont.appendChild(div);
  });
}

async function publicarAviso() {
  if (!grupoActivo) { alert('Elige un grupo primero.'); return; }
  const titulo = document.getElementById('aviso-titulo').value.trim();
  const texto = document.getElementById('aviso-texto').value.trim();
  if (!titulo && !texto) { alert('Escribe al menos un título o contenido.'); return; }
  const destacar = document.getElementById('aviso-destacar').checked, hasta = document.getElementById('aviso-hasta').value;
  if (destacar && !hasta) { alert('Elige hasta qué fecha se muestra la franja.'); return; }
  const aid = Date.now().toString(36);
  try {
    await addDoc(collection(db, 'grupos', grupoActivo, 'avisos'), { titulo, texto, aid, creado: serverTimestamp() });
    if (destacar) await setDoc(doc(db, 'grupos', grupoActivo), { avisoDestacado: { id: aid, titulo, texto, hasta } }, { merge: true });
  }
  catch (err) { marcarResultado('btn-publicar-aviso', 'aviso-msg', false, '', 'No se pudo publicar: ' + (err.message || err)); return; }
  document.getElementById('aviso-titulo').value = ''; document.getElementById('aviso-texto').value = '';
  marcarResultado('btn-publicar-aviso', 'aviso-msg', true, '✓ Aviso publicado.', '');
  cargarAvisos();
}

// ---- Juegos de práctica en vivo: quién entró, en qué pregunta va y cómo terminó (no califica)
// Cada alumno escribe grupos/{g}/alumnos/{a}/atlas/tarea-juego-{id} al entrar, al responder y al terminar.
const JV = { on: false, modo: 'juegos', juego: null, tarea: null, datos: {}, subs: [], reloj: null, t: null };
const jvJuegos = () => TEMAS_TAREAS.flatMap(t => t.acts.filter(a => a.tipo === 'practica').map(a => ({ ...a, tema: t.tema, fecha: t.fecha })));
function jvDeHoy() { const L = jvJuegos(), hoy = new Date().toLocaleDateString('en-CA'); return ([...L].reverse().find(a => a.fecha && a.fecha <= hoy) || L[0]).id; }
const jvEsHoy = ms => ms && new Date(ms).toDateString() === new Date().toDateString();
const jvHace = ms => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? `hace ${s} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : new Date(ms).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); };
function jvEstado(d) {
  if (!d || !jvEsHoy(d.ultimoMs)) return 'sin';
  if (d.estado === 'jugando' && Date.now() - d.ultimoMs > 180000) return 'quieto';
  return { jugando: 'jugando', termino: 'termino', estudiando: 'estudiando' }[d.estado] || 'menu';
}
const JV_EST = { jugando: ['🟢', 'Jugando'], termino: ['✅', 'Terminó'], estudiando: ['📚', 'Estudiando'], menu: ['🕹️', 'Entró, eligiendo nivel'], quieto: ['⏸️', 'Sin actividad'], sin: ['⚪', 'No ha entrado hoy'] };
const JV_ORDEN = ['jugando', 'termino', 'estudiando', 'menu', 'quieto', 'sin'];
function jvEntrar(modo) {
  JV.on = true; JV.modo = modo === 'tareas' ? 'tareas' : 'juegos';
  if (!JV.juego) JV.juego = jvDeHoy(); if (!JV.tarea) JV.tarea = tiDeHoy();
  document.querySelectorAll('#mon-act [data-a]').forEach(x => x.setAttribute('aria-pressed', 'false'));
  document.getElementById('mon-juegos').setAttribute('aria-pressed', String(JV.modo === 'juegos'));
  document.getElementById('mon-tareas').setAttribute('aria-pressed', String(JV.modo === 'tareas'));
  ['mon-clave', 'mon-votar', 'mon-resultados', 'mon-expo', 'mon-r1', 'mon-r2', 'mon-qr'].forEach(id => { const e = document.getElementById(id); if (e) e.hidden = true; });
  document.querySelector('#tab-monitor .mon-filtros').hidden = true;
  ['mon-resumen', 'mon-grid', 'mon-sin'].forEach(id => { document.getElementById(id).hidden = true; });
  document.getElementById('jv').hidden = false;
  jvSuscribir();
}
function jvSalir() {
  if (!JV.on) return; JV.on = false; jvDetener();
  document.getElementById('mon-juegos').setAttribute('aria-pressed', 'false'); document.getElementById('mon-tareas').setAttribute('aria-pressed', 'false');
  document.getElementById('mon-qr').hidden = false;
  document.querySelector('#tab-monitor .mon-filtros').hidden = false;
  ['mon-resumen', 'mon-grid', 'mon-sin'].forEach(id => { document.getElementById(id).hidden = false; });
  document.getElementById('jv').hidden = true;
}
function jvDetener() { JV.proy = false; const ov = document.getElementById('jv-proy'); if (ov && !ov.classList.contains('jv-leer')) ov.hidden = true; JV.subs.forEach(u => u()); JV.subs = []; clearInterval(JV.reloj); JV.reloj = null; }
function jvSuscribir() {
  jvDetener(); JV.datos = {};
  if (!grupoActivo) { document.getElementById('jv').innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  const g = grupoActivo, docId = JV.modo === 'tareas' ? tiInfo(JV.tarea).ind : 'tarea-juego-' + JV.juego, pintar = JV.modo === 'tareas' ? tiPintar : jvPintar;
  document.getElementById('jv').innerHTML = '';
  alumnosCache.forEach(a => JV.subs.push(onSnapshot(doc(db, 'grupos', g, 'alumnos', a.id, 'atlas', docId), sn => {
    JV.datos[a.id] = sn.exists() ? sn.data() : null; clearTimeout(JV.t); JV.t = setTimeout(pintar, 150);
  }, () => {})));
  JV.reloj = setInterval(pintar, 15000);
  pintar();
}
function jvFilas() {
  return alumnosCache.map(a => { const d = JV.datos[a.id]; return { a, d, e: jvEstado(d) }; })
    .sort((x, y) => JV_ORDEN.indexOf(x.e) - JV_ORDEN.indexOf(y.e) || ((y.d && y.e !== 'sin' ? (y.d.bien || 0) : 0) - (x.d && x.e !== 'sin' ? (x.d.bien || 0) : 0)) || (x.a.nombre || '').localeCompare(y.a.nombre || '', 'es'));
}
// Las preguntas más falladas hoy en el juego elegido: cuántos alumnos fallaron cada una (y cuántas veces en total).
function jvFallos() {
  const hoy = new Date().toLocaleDateString('en-CA'), M = new Map();
  Object.values(JV.datos).forEach(d => {
    const f = d && d.fallosHoy; if (!f || f.fecha !== hoy || !Array.isArray(f.l)) return;
    f.l.forEach(({ t, n }) => { if (!t) return; const e = M.get(t) || { t, al: 0, n: 0 }; e.al++; e.n += n || 1; M.set(t, e); });
  });
  const top = jvFallosDatos().slice(0, 5);
  if (!top.length) return '';
  return `<div class="jv-fallos"><h4>❌ Las más falladas hoy</h4><ol>${top.map(e => `<li><span>${escaparHTML(e.t)}</span> <small>· ${e.al === 1 ? 'la falló' : 'la fallaron'} ${e.al} alumno${e.al === 1 ? '' : 's'}${e.n > e.al ? ` (${e.n} veces)` : ''}</small>${e.r ? `<br><small class="jv-ok">✅ ${escaparHTML(e.r)}</small>` : ''}</li>`).join('')}</ol><p class="field-hint">Detente en estas al explicar las diapositivas.</p></div>`;
}
function jvPintar() {
  if (!JV.on || JV.modo !== 'juegos') return;
  const caja = document.getElementById('jv'), J = jvJuegos(), act = J.find(x => x.id === JV.juego) || J[0];
  const filas = jvFilas(), cuenta = k => filas.filter(f => f.e === k).length;
  const sel = document.activeElement && document.activeElement.id === 'jv-sel';
  if (!caja.querySelector('#jv-grid') || !sel) caja.innerHTML = `
    <div class="jv-cab"><label class="field-label" for="jv-sel">Juego</label>
      <select id="jv-sel" class="jv-sel">${J.map(a => `<option value="${a.id}" ${a.id === JV.juego ? 'selected' : ''}>${escaparHTML(a.tema)} · ${a.icono} ${escaparHTML(a.nombre)}</option>`).join('')}</select>
      <button type="button" class="chip-mon" id="jv-podio">🏆 Proyectar ranking en vivo</button>
      <button type="button" class="chip-mon" id="jv-resumen">📊 Resumen del juego</button>
      <button type="button" class="chip-mon" id="jv-repaso">🔁 Repasar las falladas</button></div>
    <p class="mon-resumen" id="jv-res"></p><div id="jv-fallos"></div><div id="jv-apoyo"></div><div class="jv-grid" id="jv-grid"></div>
    <p class="field-hint">Se actualiza solo. No cuenta para calificación: sirve para ver quién está participando. «Sin actividad» = lleva más de 3 minutos sin responder. Solo cuenta lo de hoy.</p>`;
  document.getElementById('jv-res').innerHTML = `<b>${escaparHTML(act.nombre)}</b> · ${JV_ORDEN.filter(k => cuenta(k)).map(k => `${JV_EST[k][0]} ${cuenta(k)} ${JV_EST[k][1].toLowerCase()}`).join(' · ')}`;
  document.getElementById('jv-grid').innerHTML = filas.map(({ a, d, e }) => {
    const n = d && d.n, i = d ? d.i || 0 : 0, pct = n ? Math.round(100 * Math.min(i, n) / n) : 0;
    let det = '';
    if (e === 'jugando' || e === 'quieto') det = `${escaparHTML(d.nivel || '')} · pregunta ${Math.min(i + 1, n || i + 1)}${n ? ` de ${n}` : ''}<div class="jv-barra"><i style="width:${pct}%"></i></div>✅ ${d.bien || 0} · ❌ ${d.malos || 0}${d.reto ? ` · ⭐ ${d.pts || 0} pts` : ''}`;
    else if (e === 'termino') det = `${escaparHTML(d.nivel || '')}: <b>${d.bien || 0} de ${d.n || 0}</b>${d.reto ? ` · ⭐ ${d.pts || 0} pts` : ''}<br><small>${typeof d.rondas === 'number' ? d.rondas : 1} ronda${(typeof d.rondas === 'number' ? d.rondas : 1) === 1 ? '' : 's'}${d['mejor_' + d.nivelId] ? ` · su mejor: ${escaparHTML(d['mejor_' + d.nivelId])}` : ''}</small>`;
    else if (e === 'sin' && d && d.ultimoMs) det = `<small>Última vez: ${new Date(d.ultimoMs).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</small>`;
    return `<div class="jv-card jv-${e}" data-al="${a.id}" role="button" tabindex="0" title="Toca para ver qué falló"><div class="jv-nom">${escaparHTML(a.nombre)}</div><div class="jv-est">${JV_EST[e][0]} ${JV_EST[e][1]}${e !== 'sin' && d ? ` <small>· ${jvHace(d.ultimoMs)}</small>` : ''}</div>${det ? `<div class="jv-det">${det}</div>` : ''}</div>`;
  }).join('') || '<p class="empty-inline">Este grupo no tiene alumnos.</p>';
  document.getElementById('jv-fallos').innerHTML = jvFallos();
  document.getElementById('jv-apoyo').innerHTML = jvApoyo();
  const gr = document.getElementById('jv-grid'); if (!gr.dataset.ok) { gr.dataset.ok = '1'; gr.addEventListener('click', ev => { const c = ev.target.closest('[data-al]'); if (c) jvDetalle(c.dataset.al); }); }
  const rs = document.getElementById('jv-resumen'); if (!rs.dataset.ok) { rs.dataset.ok = '1'; rs.addEventListener('click', jvResumen); }
  const rp = document.getElementById('jv-repaso'); if (!rp.dataset.ok) { rp.dataset.ok = '1'; rp.addEventListener('click', () => jvRepaso(0)); }
  const s = document.getElementById('jv-sel'); if (!s.dataset.ok) { s.dataset.ok = '1'; s.addEventListener('change', () => { JV.juego = s.value; jvSuscribir(); }); }
  const p = document.getElementById('jv-podio'); if (!p.dataset.ok) { p.dataset.ok = '1'; p.addEventListener('click', jvPodio); }
  if (JV.proy) jvPintarProy();
}
// Ranking en vivo para proyectar: la mejor ronda de hoy de cada alumno, o la ronda que juega ahora si va mejor.
// 100 puntos por acierto (en modo reto, más los segundos que le sobraron). Solo se muestran los 10 primeros.
function jvMarca(d) {
  if (!d || !jvEsHoy(d.ultimoMs)) return null;
  const hoy = new Date().toLocaleDateString('en-CA'), h = d.hoy && d.hoy.fecha === hoy ? d.hoy : null;
  const vivo = d.estado === 'jugando' ? (d.reto ? d.pts || 0 : (d.bien || 0) * 100) : null;
  if (vivo != null && (!h || vivo > h.marca)) return { marca: vivo, bien: d.bien || 0, n: d.n || 0, nivel: d.nivel || '', jugando: true };
  if (h) return { ...h, jugando: d.estado === 'jugando' };
  if (d.estado === 'termino' && d.n) return { marca: d.reto ? d.pts || 0 : (d.bien || 0) * 100, bien: d.bien || 0, n: d.n, nivel: d.nivel || '', jugando: false };
  return null;
}
function jvPodio() { JV.vista = null; JV.proy = true; jvPintarProy(); }
function jvPintarProy() {
  const ov = document.getElementById('jv-proy'); if (!JV.proy || !ov) return;
  const J = jvJuegos(), act = J.find(x => x.id === JV.juego) || J[0];
  const filas = jvFilas(), con = filas.map(f => ({ ...f, m: jvMarca(f.d) })).filter(f => f.m && f.m.marca > 0)
    .sort((x, y) => y.m.marca - x.m.marca || (x.a.nombre || '').localeCompare(y.a.nombre || '', 'es'));
  const top = con.slice(0, 10), jugando = filas.filter(f => f.e === 'jugando').length, entraron = filas.filter(f => f.e !== 'sin').length;
  ov.classList.remove('jv-leer');
  ov.innerHTML = `<button type="button" class="btn" id="jv-cerrar" style="position:absolute;top:18px;right:18px">Cerrar ✕</button>
    <p class="jv-p-kicker">${escaparHTML(act.tema)} · Ranking en vivo</p><h2 class="jv-p-tit">${act.icono} ${escaparHTML(act.nombre)}</h2>
    ${top.length ? `<ol class="jv-podio">${top.map((f, k) => `<li class="${f.m.jugando ? 'jv-vivo' : ''}"><span class="jv-med">${['🥇', '🥈', '🥉'][k] || (k + 1) + '.º'}</span><b>${escaparHTML(f.a.nombre)}${f.m.jugando ? ' <small>🟢 jugando</small>' : ''}</b><em>${f.m.marca} pts<small>${escaparHTML(f.m.nivel || '')} · ${f.m.bien} de ${f.m.n}</small></em></li>`).join('')}</ol>`
      : '<p class="jv-p-vacio">Todavía nadie tiene aciertos. ¡A jugar!</p>'}
    <p class="jv-p-pie">🎮 ${entraron} ${entraron === 1 ? 'alumno ha entrado' : 'alumnos han entrado'} hoy · 🟢 ${jugando} jugando ahora · 100 puntos por acierto, más el bono de rapidez en modo reto ⏱</p>`;
  ov.hidden = false;
  document.getElementById('jv-cerrar').addEventListener('click', () => { JV.proy = false; ov.hidden = true; });
}
document.addEventListener('keydown', e => { const ov = document.getElementById('jv-proy'); if (e.key === 'Escape' && ov && !ov.hidden) { ov.hidden = true; JV.proy = false; JV.vista = null; } });
// ---- Resumen del juego, repaso de las falladas y detalle por alumno (4 de diciembre)
// Usa lo que cada alumno ya manda: su mejor ronda de hoy (hoy), su última ronda y sus fallos de hoy
// (fallosHoy: pregunta, veces, respuesta correcta, lo que eligió y explicación).
function jvFallosDatos() {
  const hoy = new Date().toLocaleDateString('en-CA'), M = new Map();
  Object.values(JV.datos).forEach(d => {
    const f = d && d.fallosHoy; if (!f || f.fecha !== hoy || !Array.isArray(f.l)) return;
    f.l.forEach(({ t, n, r, e, x }) => {
      if (!t) return; const o = M.get(t) || { t, al: 0, n: 0, r: '', x: '', el: new Map() };
      o.al++; o.n += n || 1; if (r && !o.r) o.r = r; if (x && !o.x) o.x = x; if (e) o.el.set(e, (o.el.get(e) || 0) + 1); M.set(t, o);
    });
  });
  return [...M.values()].sort((a, b) => b.al - a.al || b.n - a.n);
}
// Rendimiento de hoy de un alumno: su mejor ronda terminada (aciertos de cuántas).
function jvRend(d) {
  if (!d || !jvEsHoy(d.ultimoMs)) return null;
  const hoy = new Date().toLocaleDateString('en-CA'), h = d.hoy && d.hoy.fecha === hoy && d.hoy.n ? d.hoy : null;
  if (h) return { bien: h.bien || 0, n: h.n, pct: Math.round(100 * (h.bien || 0) / h.n) };
  if (d.estado === 'termino' && d.n) return { bien: d.bien || 0, n: d.n, pct: Math.round(100 * (d.bien || 0) / d.n) };
  return null;
}
function jvApoyo() {
  const L = jvFilas().map(f => ({ ...f, r: jvRend(f.d) })).filter(f => f.r && f.r.pct < 60).sort((a, b) => a.r.pct - b.r.pct);
  if (!L.length) return '';
  return `<details class="jv-apoyo"><summary>🤝 Para acercarte (solo tú lo ves): ${L.length} alumno${L.length === 1 ? '' : 's'} con menos de 6 de 10</summary>
    <ul>${L.map(f => `<li><b>${escaparHTML(f.a.nombre)}</b> · ${f.r.bien} de ${f.r.n} (${f.r.pct} %)</li>`).join('')}</ul></details>`;
}
function jvAbrir(html, leer = true) {
  const ov = document.getElementById('jv-proy'); if (!ov) return;
  JV.proy = false; ov.classList.toggle('jv-leer', leer);
  ov.innerHTML = `<button type="button" class="btn" id="jv-cerrar" style="position:absolute;top:18px;right:18px">Cerrar ✕</button>${html}`;
  ov.hidden = false;
  document.getElementById('jv-cerrar').addEventListener('click', () => { JV.vista = null; ov.hidden = true; });
}
function jvResumen() {
  JV.vista = 'resumen';
  const J = jvJuegos(), act = J.find(x => x.id === JV.juego) || J[0], filas = jvFilas();
  const entraron = filas.filter(f => f.e !== 'sin').length, rend = filas.map(f => jvRend(f.d)).filter(Boolean);
  const prom = rend.length ? Math.round(rend.reduce((s, r) => s + r.pct, 0) / rend.length) : null;
  const top = filas.map(f => ({ ...f, m: jvMarca(f.d) })).filter(f => f.m && f.m.marca > 0).sort((x, y) => y.m.marca - x.m.marca).slice(0, 3);
  const fal = jvFallosDatos().slice(0, 5);
  jvAbrir(`<div class="jv-res">
    <p class="jv-p-kicker">${escaparHTML(act.tema)} · Resumen del juego</p><h2 class="jv-p-tit">${act.icono} ${escaparHTML(act.nombre)}</h2>
    <div class="jv-res-num"><div><b>${entraron}</b><span>jugaron</span></div><div><b>${rend.length}</b><span>terminaron una ronda</span></div><div><b>${prom === null ? '—' : prom + ' %'}</b><span>de aciertos en promedio</span></div></div>
    ${top.length ? `<h3>🏆 El podio</h3><ol class="jv-podio jv-podio-c">${top.map((f, k) => `<li><span class="jv-med">${['🥇', '🥈', '🥉'][k]}</span><b>${escaparHTML(f.a.nombre)}</b><em>${f.m.marca} pts<small>${f.m.bien} de ${f.m.n}</small></em></li>`).join('')}</ol>` : ''}
    ${fal.length ? `<h3>❌ Las que más fallaron</h3><ol class="jv-res-fal">${fal.map(o => `<li><p class="jv-rf-q">${escaparHTML(o.t)} <small>· ${o.al} alumno${o.al === 1 ? '' : 's'}</small></p>${o.r ? `<p class="jv-rf-r">✅ ${escaparHTML(o.r)}</p>` : ''}${o.x ? `<p class="jv-rf-x">${escaparHTML(o.x)}</p>` : ''}</li>`).join('')}</ol>
      <p><button type="button" class="btn btn-primary" id="jv-ir-repaso">🔁 Repasar las falladas una por una</button></p>` : '<p class="jv-p-vacio">Nadie ha fallado todavía. ¡Excelente!</p>'}
  </div>`);
  const b = document.getElementById('jv-ir-repaso'); if (b) b.addEventListener('click', () => jvRepaso(0));
}
function jvRepaso(k, ver = false) {
  JV.vista = 'repaso';
  const L = jvFallosDatos(); if (!L.length) { jvAbrir('<p class="jv-p-vacio">Nadie ha fallado todavía.</p>', false); return; }
  k = Math.max(0, Math.min(k, L.length - 1)); const o = L[k];
  const comun = [...o.el.entries()].sort((a, b) => b[1] - a[1])[0];
  jvAbrir(`<div class="jv-rep">
    <p class="jv-p-kicker">Repaso de las falladas · ${k + 1} de ${L.length}</p>
    <p class="jv-rep-q">${escaparHTML(o.t)}</p>
    <p class="jv-rep-m">${o.al === 1 ? 'La falló 1 alumno' : `La fallaron ${o.al} alumnos`}${comun ? ` · lo que más eligieron: <b>${escaparHTML(comun[0])}</b>` : ''}</p>
    ${ver ? `<div class="jv-rep-r"><p>✅ ${escaparHTML(o.r || 'Revisa la respuesta en el juego')}</p>${o.x ? `<p class="jv-rf-x">${escaparHTML(o.x)}</p>` : ''}</div>` : '<p class="jv-rep-piensa">🤔 ¿Cuál es la respuesta correcta? Díganla en voz alta.</p>'}
    <div class="jv-rep-nav"><button type="button" class="btn" id="jv-r-ant" ${k === 0 ? 'disabled' : ''}>← Anterior</button>
      ${ver ? '' : '<button type="button" class="btn btn-primary" id="jv-r-ver">Mostrar respuesta</button>'}
      <button type="button" class="btn" id="jv-r-sig" ${k === L.length - 1 ? 'disabled' : ''}>Siguiente →</button></div>
  </div>`, false);
  document.getElementById('jv-r-ant').addEventListener('click', () => jvRepaso(k - 1));
  document.getElementById('jv-r-sig').addEventListener('click', () => jvRepaso(k + 1));
  const v = document.getElementById('jv-r-ver'); if (v) v.addEventListener('click', () => jvRepaso(k, true));
}
function jvDetalle(id) {
  JV.vista = 'detalle';
  const a = alumnosCache.find(x => x.id === id), d = JV.datos[id], hoy = new Date().toLocaleDateString('en-CA');
  const J = jvJuegos(), act = J.find(x => x.id === JV.juego) || J[0], r = jvRend(d);
  const L = d && d.fallosHoy && d.fallosHoy.fecha === hoy && Array.isArray(d.fallosHoy.l) ? [...d.fallosHoy.l].sort((x, y) => (y.n || 1) - (x.n || 1)) : [];
  const rondas = d && jvEsHoy(d.ultimoMs) ? (typeof d.rondas === 'number' ? d.rondas : d.estado === 'termino' ? 1 : 0) : 0;
  jvAbrir(`<div class="jv-det-al">
    <p class="jv-p-kicker">${escaparHTML(act.nombre)} · Detalle del alumno</p><h2 class="jv-p-tit" style="font-size:2rem">${escaparHTML(a ? a.nombre : '')}</h2>
    <p>${JV_EST[jvEstado(d)][0]} ${JV_EST[jvEstado(d)][1]} · ${rondas} ronda${rondas === 1 ? '' : 's'} hoy${r ? ` · su mejor ronda: <b>${r.bien} de ${r.n}</b> (${r.pct} %)` : ''}</p>
    ${L.length ? `<h3>Las que falló hoy</h3><ol class="jv-res-fal">${L.map(o => `<li><p class="jv-rf-q">${escaparHTML(o.t)}${(o.n || 1) > 1 ? ` <small>· ${o.n} veces</small>` : ''}</p>${o.e ? `<p class="jv-rf-e">❌ Eligió: ${escaparHTML(o.e)}</p>` : ''}${o.r ? `<p class="jv-rf-r">✅ ${escaparHTML(o.r)}</p>` : ''}</li>`).join('')}</ol>` : '<p class="jv-p-vacio">Hoy no ha fallado ninguna en este juego.</p>'}
  </div>`);
}


// ---- Tareas individuales en vivo (fichas y fusión): quién está escribiendo, cuánto lleva y quién ya entregó
const tiTareas = () => TEMAS_TAREAS.flatMap(t => t.acts.filter(a => a.tipo === 'ficha' || a.tipo === 'fusion').map(a => ({ ...a, tema: t.tema, fecha: t.fecha })));
function tiDeHoy() { const L = tiTareas(), hoy = new Date().toLocaleDateString('en-CA'); return ([...L].reverse().find(a => a.fecha && a.fecha <= hoy) || L[0]).id; }
function tiInfo(id) { const a = TAREAS_DIG[id] || tiTareas().find(x => x.id === id), F = a.tipo === 'fusion' ? FUSION : FICHAS[id]; return { a, F, ind: F.ind }; }
const tiPal = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
const tiMs = v => v && v.toMillis ? v.toMillis() : typeof v === 'number' ? v : 0;
function tiEstado(d, F) {
  if (!d || !Object.values(d.campos || {}).some(x => String(x || '').trim())) return 'sin';
  if (d.entregado) return 'entregada';
  return Date.now() - tiMs(d.actualizado) < 180000 ? 'escribiendo' : 'pausa';
}
const TI_EST = { escribiendo: ['🟢', 'Escribiendo'], pausa: ['⏸️', 'Empezó, sin entregar'], entregada: ['✅', 'Entregada'], sin: ['⚪', 'Sin empezar'] };
const TI_ORDEN = ['escribiendo', 'pausa', 'entregada', 'sin'];
function tiPintar() {
  if (!JV.on || JV.modo !== 'tareas') return;
  const caja = document.getElementById('jv'), L = tiTareas(), { a: act, F } = tiInfo(JV.tarea);
  const filas = alumnosCache.map(a => { const d = JV.datos[a.id], c = (d && d.campos) || {}; const listos = F.campos.filter(([k, , , min]) => k === 'fuentes' ? String(c[k] || '').trim() : tiPal(c[k]) >= min).length; return { a, d, e: tiEstado(d, F), listos, pal: F.campos.reduce((s, [k]) => s + (k === 'fuentes' ? 0 : tiPal(c[k])), 0) }; })
    .sort((x, y) => TI_ORDEN.indexOf(x.e) - TI_ORDEN.indexOf(y.e) || y.listos - x.listos || (x.a.nombre || '').localeCompare(y.a.nombre || '', 'es'));
  const cuenta = k => filas.filter(f => f.e === k).length, n = F.campos.length;
  const sel = document.activeElement && document.activeElement.id === 'ti-sel';
  if (!caja.querySelector('#ti-grid') || !sel) caja.innerHTML = `
    <div class="jv-cab"><label class="field-label" for="ti-sel">Tarea</label>
      <select id="ti-sel" class="jv-sel">${L.map(a => `<option value="${a.id}" ${a.id === JV.tarea ? 'selected' : ''}>${escaparHTML(a.tema)} · ${a.icono} ${escaparHTML(a.nombre)}</option>`).join('')}</select></div>
    <p class="mon-resumen" id="ti-res"></p><div class="jv-grid" id="ti-grid"></div>
    <p class="field-hint">Se actualiza solo mientras escriben. «Espacios listos» = los que ya llegan al mínimo de palabras. Toca una tarjeta para leer lo que lleva.</p>`;
  document.getElementById('ti-res').innerHTML = `<b>${escaparHTML(act.nombre)}</b> · ${TI_ORDEN.filter(k => cuenta(k)).map(k => `${TI_EST[k][0]} ${cuenta(k)} ${TI_EST[k][1].toLowerCase()}`).join(' · ')}`;
  document.getElementById('ti-grid').innerHTML = filas.map(({ a, d, e, listos, pal }) => `<button type="button" class="jv-card jv-${{ escribiendo: 'jugando', pausa: 'quieto', entregada: 'termino', sin: 'sin' }[e]}" data-ti="${a.id}" style="text-align:left;font:inherit;color:inherit;cursor:pointer">
      <div class="jv-nom">${escaparHTML(a.nombre)}</div><div class="jv-est">${TI_EST[e][0]} ${TI_EST[e][1]}${e !== 'sin' && d && tiMs(d.actualizado) ? ` <small>· ${jvHace(tiMs(d.actualizado))}</small>` : ''}</div>
      ${e !== 'sin' ? `<div class="jv-det">Espacios listos: <b>${listos} de ${n}</b><div class="jv-barra"><i style="width:${Math.round(100 * listos / n)}%"></i></div><small>${pal} palabras</small></div>` : ''}</button>`).join('') || '<p class="empty-inline">Este grupo no tiene alumnos.</p>';
  document.querySelectorAll('#ti-grid [data-ti]').forEach(b => b.addEventListener('click', () => tiLeer(b.dataset.ti)));
  const s = document.getElementById('ti-sel'); if (!s.dataset.ok) { s.dataset.ok = '1'; s.addEventListener('change', () => { JV.tarea = s.value; jvSuscribir(); }); }
}
function tiLeer(id) {
  const a = alumnosCache.find(x => x.id === id), d = JV.datos[id] || {}, c = d.campos || {}, { a: act, F } = tiInfo(JV.tarea);
  const ov = document.getElementById('jv-proy');
  ov.innerHTML = `<div style="max-width:820px;width:100%;text-align:left;margin:auto"><button type="button" class="btn" id="jv-cerrar" style="float:right">Cerrar ✕</button>
    <p class="jv-p-kicker">${escaparHTML(act.nombre)}</p><h2 style="font-family:Fraunces,Georgia,serif;margin:.2rem 0 1rem">${escaparHTML(a ? a.nombre : '')}</h2>
    ${F.campos.map(([k, t, , min]) => { const v = String(c[k] || '').trim(), p = tiPal(v); return `<h3 style="margin:1rem 0 .3rem">${t} <small style="font-weight:400;color:#6B675F">· ${p} palabra${p === 1 ? '' : 's'}${k !== 'fuentes' ? ` de ${min} mínimo` : ''}</small></h3><p style="white-space:pre-wrap;margin:0;line-height:1.5">${v ? escaparHTML(v) : '<i style="color:#9A948A">(vacío)</i>'}</p>`; }).join('')}</div>`;
  JV.proy = false; ov.classList.add('jv-leer'); ov.hidden = false;
  document.getElementById('jv-cerrar').addEventListener('click', () => { ov.hidden = true; });
}

// ---------- RESUMEN DE LA SEMANA (Historial) ----------
on('btn-resumen-semana', 'click', () => { const p = parcialDeHoy(); resumenSemana(document.getElementById('rsem-cont'), {
  clase: 'Origen de las Cocinas', grupo: grupoActivo, alumnos: alumnosCache, parcial: p, nombresParcial: NOMBRES_PARCIAL,
  datosDeAlumno, calcularParcial, temasRepaso: ACTIVIDADES_PARCIAL[p] || [] }); });

// ---------- RESUMEN GENERAL (Historial) ----------
on('btn-resumen-general', 'click', () => resumenGeneral(document.getElementById('rs-cont'), {
  db, fs: { collection, getDocs }, grupo: grupoActivo, clase: 'Origen de las Cocinas', alumnos: alumnosCache,
  temas: TEMAS_TAREAS, califica, catalogoId, escaparHTML,
  entregasDig: async a => {
    const { filas } = await reunirTareaDig(a);
    return filas.map(x => ({ alId: x.al.id, ent: !!x.entregado, emp: !!x.word }));
  },
  proyecto: async () => {
    try { MP_DATA = MP_DATA || await fetch('data/mi-plato.json?v=2026120301').then(r => r.json()); } catch { /* */ }
    CT_MP = null;
    const out = [];
    for (const k of ENTREGAS_PROYECTO) {
      const { filas } = await ctReunirProyecto({ ent: k });
      const E = (MP_DATA && MP_DATA.entregas[k]) || {};
      out.push({ id: 'mp-' + k, nombre: 'Proyecto · ' + (E.nombre || k), fecha: '9999', filas: filas.map(x => ({ alId: x.al.id, ent: !!(x.es && x.es.entregada) || !!x.importado, emp: !!x.av, cal: x.cal === '' || x.cal == null ? null : Number(x.cal) })) });
    }
    return out;
  },
  irCalificar: a => { switchTab('tareas'); calificarTareaDig(TAREAS_DIG[a.id] || a, true); }
}));

// ---------- CURSO DE APA 7 (Historial) ----------
// Lee grupos/{g}/alumnos/{a}/atlas/tarea-curso-apa de cada alumno (lo escribe curso-apa.js).
const APA_N = 7;
async function apaLeer() {
  const g = grupoActivo;
  return Promise.all(alumnosCache.map(async al => { let d = null; try { const s = await getDoc(doc(db, 'grupos', g, 'alumnos', al.id, 'atlas', 'tarea-curso-apa')); d = s.exists() ? s.data() : null; } catch { /* */ } return { al, d }; }));
}
on('btn-apa-avance', 'click', async () => {
  const cont = document.getElementById('apa-cont');
  if (!grupoActivo) { cont.innerHTML = '<p class="empty-inline">Elige un grupo primero.</p>'; return; }
  cont.innerHTML = '<p class="empty-inline">Leyendo el avance de cada alumno…</p>';
  const filas = (await apaLeer()).sort((a, b) => ((b.d && b.d.aprobadas) || 0) - ((a.d && a.d.aprobadas) || 0) || a.al.nombre.localeCompare(b.al.nombre));
  const ini = filas.filter(f => f.d).length, todas = filas.filter(f => f.d && f.d.aprobadas >= APA_N).length, conReto = filas.filter(f => f.d && f.d.reto && f.d.reto.intentos).length, constancia = filas.filter(f => f.d && f.d.reto && f.d.reto.mejor >= 8).length;
  cont.innerHTML = `<div class="rs-kpis"><div class="rs-kpi rs-k-al"><b>${ini}</b><span>empezaron el curso</span></div><div class="rs-kpi rs-k-cal"><b>${todas}</b><span>aprobaron las ${APA_N} lecciones</span></div><div class="rs-kpi rs-k-por"><b>${conReto}</b><span>hicieron el Reto final</span></div><div class="rs-kpi rs-k-cal"><b>${constancia}</b><span>tienen constancia (8 o más)</span></div></div>
    <div class="taller-tabla-wrap"><table class="taller-tabla rs-tabla"><thead><tr><th>Alumno</th><th>Lecciones</th>${Array.from({ length: APA_N }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>Reto final</th><th>Intentos</th></tr></thead><tbody>
    ${filas.map(({ al, d }) => { const L = (d && d.lecciones) || {}, R = (d && d.reto) || {}; return `<tr><td><b>${escaparHTML(al.nombre)}</b></td><td>${d ? `${d.aprobadas || 0} / ${APA_N}` : '<small>Sin empezar</small>'}</td>
      ${Array.from({ length: APA_N }, (_, i) => { const e = L['l' + (i + 1)]; return `<td title="${e ? `Mejor: ${e.mejor} % · ${e.intentos} intento(s)` : 'Sin intentos'}">${e ? (e.aprobada ? '✓' : `${e.mejor}%`) : '—'}</td>`; }).join('')}
      <td class="${R.mejor >= 8 ? '' : R.intentos ? 'rs-rojo' : ''}">${R.intentos ? `<b>${R.mejor}</b>` : '—'}</td><td>${R.intentos || ''}</td></tr>`; }).join('')}
    </tbody></table></div>`;
});
on('btn-apa-cat', 'click', async () => {
  const msg = document.getElementById('apa-msg');
  if (!grupoActivo) { msg.textContent = 'Elige un grupo primero.'; return; }
  const hoy = new Date().toLocaleDateString('en-CA'), parcial = parcialDe(hoy);
  if (!confirm(`Se agregará «Curso de APA 7 · Reto final» a las tareas del ${parcial === 'final' ? 'Examen Final' : 'Parcial 2'} y se registrará como calificación la mejor nota del Reto de cada alumno que ya lo hizo. Quien no lo ha hecho queda sin entregar. Puedes volver a pasarlo después para actualizar las notas. ¿Continuar?`)) return;
  msg.textContent = 'Registrando…';
  try {
    const g = grupoActivo, filas = await apaLeer(), nombre = 'Curso de APA 7 · Reto final';
    await setDoc(doc(db, 'grupos', g, 'tareas_catalogo', 'curso-apa'), { nombre, fecha: hoy, parcial, auto: true, creado: serverTimestamp() }, { merge: true });
    const con = filas.filter(f => f.d && f.d.reto && f.d.reto.intentos);
    await Promise.all(con.map(f => setDoc(doc(db, 'grupos', g, 'alumnos', f.al.id, 'tareas', 'curso-apa'), { parcial, nombre, fecha: hoy, calificacion: Math.max(0, Math.min(10, Number(f.d.reto.mejor) || 0)), actualizado: serverTimestamp() })));
    msg.textContent = `✓ Listo: ${con.length} calificación(es) registradas en el catálogo.`;
  } catch (e) { msg.textContent = 'No se pudo registrar: ' + (e.message || e); }
});
