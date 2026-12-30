// bitacora-dia.js — evaluación formativa: anota cada respuesta del alumno (buena o mala)
// en una bitácora del día, para el «Reporte del día» del panel docente.
// Se guarda en grupos/{g}/alumnos/{a}/atlas/tarea-dia-AAAA-MM-DD (lo permiten las reglas
// de las tareas del alumno: documento «tarea-…» con su PIN). Una entrada por actividad
// (origen) y, dentro, una por pregunta con cuántas veces la contestó bien y mal.
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const hoy = () => new Date().toLocaleDateString('en-CA');
const limpio = s => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
const clave = s => { let x = 5381; for (const c of s) x = ((x << 5) + x + c.charCodeAt(0)) | 0; return 'q' + (x >>> 0).toString(36); };
const claveOrigen = s => String(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 60);
const timers = {};

// origen: { id, nombre, tema? } · item: { t: pregunta, r?: respuesta correcta, e?: lo que eligió, x?: explicación }
export function anotar(db, sesion, origen, item, ok) {
  try {
    if (!db || !sesion || sesion.anon || !sesion.pin || !sesion.grupoId || !sesion.alumnoId) return;
    const t = limpio(item && item.t); if (!t) return;
    const f = hoy(), k = `bit_${sesion.grupoId}_${sesion.alumnoId}_${f}`;
    let L = {}; try { L = JSON.parse(localStorage.getItem(k) || '{}'); } catch { L = {}; }
    const oid = claveOrigen(origen.id);
    const o = L[oid] || (L[oid] = { n: limpio(origen.nombre) || oid, tema: origen.tema ?? null, f: {} });
    const q = o.f[clave(t)] || (o.f[clave(t)] = { t, ok: 0, mal: 0 });
    if (ok) q.ok++; else { q.mal++; if (item.e) q.e = limpio(item.e); }
    if (item.r) q.r = limpio(item.r);
    if (item.x) q.x = limpio(item.x);
    try { localStorage.setItem(k, JSON.stringify(L)); } catch { /* sin almacenamiento */ }
    clearTimeout(timers[k]);
    timers[k] = setTimeout(() => {
      setDoc(doc(db, 'grupos', sesion.grupoId, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-dia-' + f),
        { pinVerificado: sesion.pin, nombre: sesion.nombre || '', fecha: f, o: L, actualizado: serverTimestamp() }, { merge: true }).catch(() => {});
    }, 1500);
  } catch { /* la bitácora nunca debe interrumpir la actividad */ }
}
