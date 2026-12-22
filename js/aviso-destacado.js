// aviso-destacado.js — franja de aviso en todas las páginas.
// El docente marca un aviso como «destacado» (campo avisoDestacado del documento del grupo, con fecha de fin).
// Mientras esté vigente se muestra arriba de cada página. «Enterado» lo oculta en ese navegador y, si el
// alumno inició sesión, queda registrado (alumnos/{id}/atlas/tarea-aviso-{id}) para que el docente lo vea.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, getDocs, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const SESSION_KEY = 'oc_sesion_alumno';
const db = getFirestore(initializeApp(firebaseConfig, 'avisos'));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Aviso fijo publicado desde el repositorio (no depende del panel). Se muestra primero mientras esté vigente.
const AVISO_FIJO = {
  id: 'saludo-david-navidad', hasta: '2026-12-22', vence: '2026-12-22T15:58:00-06:00', estilo: 'navidad',
  titulo: '¡Saludos, David Fernández!',
  texto: '¡Feliz Navidad! 🎄',
};

const SANTA = `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
  <path d="M22 52 Q60 -4 98 52 Z" fill="#C62828"/><circle cx="100" cy="30" r="9" fill="#fff"/>
  <path d="M60 10 Q88 8 100 30" stroke="#C62828" stroke-width="10" fill="none" stroke-linecap="round"/>
  <rect x="18" y="48" width="84" height="14" rx="7" fill="#fff"/>
  <circle cx="60" cy="74" r="24" fill="#F6C9A8"/>
  <circle cx="51" cy="70" r="3" fill="#3b2a20"/><circle cx="69" cy="70" r="3" fill="#3b2a20"/>
  <circle cx="60" cy="78" r="4.5" fill="#E57373"/>
  <path d="M34 78 Q36 112 60 114 Q84 112 86 78 Q74 92 60 90 Q46 92 34 78 Z" fill="#fff"/>
  <path d="M50 92 Q60 98 70 92" stroke="#C62828" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;

async function iniciar() {
  if (/admin\.html$/.test(location.pathname)) return;
  let sesion = null; try { sesion = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { /* */ }
  let grupos = [];
  try { const sn = await getDocs(collection(db, 'grupos')); grupos = sn.docs.map(d => ({ id: d.id, ...d.data() })); } catch { grupos = []; }
  if (sesion && sesion.grupoId) grupos = grupos.filter(g => g.id === sesion.grupoId);
  const vistos = new Set(), avisos = [];
  if (AVISO_FIJO.hasta >= hoy() && !(AVISO_FIJO.vence && Date.now() > Date.parse(AVISO_FIJO.vence)) && lsGet('aviso-visto-' + AVISO_FIJO.id) !== '1') { vistos.add(AVISO_FIJO.id); avisos.push({ ...AVISO_FIJO, fijo: true }); }
  grupos.forEach(g => { const a = g.avisoDestacado; if (a && a.id && !vistos.has(a.id) && (!a.hasta || a.hasta >= hoy()) && lsGet('aviso-visto-' + a.id) !== '1') { vistos.add(a.id); avisos.push({ ...a, grupo: g.id }); } });
  if (!avisos.length) return;
  const a = avisos[0];
  const el = document.createElement('div');
  el.className = 'aviso-dest'; el.setAttribute('role', 'status');
  const nav = a.estilo === 'navidad';
  el.innerHTML = `<div class="aviso-dest-in"${nav ? ' style="background:linear-gradient(135deg,#7a5a12,#d4a62a 45%,#f5d77a 60%,#b8860b);color:#2b1d00;border:3px solid #f5d77a;border-radius:16px;align-items:center;font-size:1.4rem"' : ''}><span class="aviso-dest-ico" aria-hidden="true">${nav ? SANTA : '📣'}</span><div class="aviso-dest-txt"><b>${esc(a.titulo || 'Aviso')}</b><div>${esc(a.texto || '').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>')}</div></div><button type="button" class="aviso-dest-ok">Enterado ✓</button></div>`;
  const h = document.querySelector('.site-header');
  if (h && h.parentNode) h.parentNode.insertBefore(el, h.nextSibling); else document.body.prepend(el);
  el.querySelector('.aviso-dest-ok').addEventListener('click', async () => {
    lsSet('aviso-visto-' + a.id, '1'); el.remove();
    if (!a.fijo && sesion && sesion.alumnoId && sesion.pin && sesion.grupoId === a.grupo) {
      try { await setDoc(doc(db, 'grupos', a.grupo, 'alumnos', sesion.alumnoId, 'atlas', 'tarea-aviso-' + a.id), { visto: true, nombre: sesion.nombre || '', pinVerificado: sesion.pin, t: serverTimestamp() }); } catch { /* */ }
    }
  });
}
iniciar();
