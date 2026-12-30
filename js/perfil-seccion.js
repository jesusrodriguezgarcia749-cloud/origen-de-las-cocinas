// perfil-seccion.js — sección «¿Para qué te sirve esta materia?» de la portada:
// misión y visión del ITES, objetivo de la carrera, capacidades del perfil de egreso
// que fortalece la materia y su lugar en el mapa curricular (antes, ahora y después).
import { PERFIL } from './perfil.js?v=2026123002';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = document.getElementById('para-que');
if (el) {
  const P = PERFIL;
  el.innerHTML = `<div class="wrap">
    <p class="eyebrow">Perfil de egreso</p>
    <h2>¿Para qué te sirve esta materia?</h2>
    <p class="pq-aporte">${esc(P.aporte)}</p>
    <div class="pq-grid">
      <article class="pq-card"><h3>Lo que tu carrera busca formar</h3><p class="pq-carrera">${esc(P.carrera)}</p><p>${esc(P.objetivo)}</p></article>
      <article class="pq-card"><h3>Capacidades del perfil que fortalece esta materia</h3><ul class="pq-caps">${P.capacidades.map(([, t]) => `<li>${esc(t)}</li>`).join('')}</ul></article>
    </div>
    <div class="pq-mapa" aria-label="Lugar de la materia en tu carrera">
      <div class="pq-col"><h4>Lo que ya llevaste</h4>${P.mapa.antes.length ? `<ul>${P.mapa.antes.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>Es tu primer cuatrimestre: aquí empieza tu carrera.</p>'}</div>
      <div class="pq-col ahora"><h4>Lo que llevas ahora</h4><ul>${P.mapa.ahora.map((m, i) => `<li${i === 0 ? ' class="esta"' : ''}>${esc(m)}</li>`).join('')}</ul></div>
      <div class="pq-col"><h4>Lo que sigue</h4><ul>${P.mapa.despues.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>
    </div>
    <p class="pq-mensaje">${esc(P.mensaje)}</p>
    <details class="pq-ites"><summary>Misión, visión y valores del ITES René Descartes</summary>
      <p><strong>Misión.</strong> ${esc(P.mision)}</p><p><strong>Visión.</strong> ${esc(P.vision)}</p><p><strong>Valores.</strong> ${esc(P.valores.join(', ').replace(/^./, c => c.toUpperCase()))}.</p></details>
  </div>`;
}
