// reporte.js — reporte de calificaciones en PDF (grupo o por alumno) y examen
// resuelto, para Origen de las Cocinas.

import { calcularParcial, calcularCuatrimestreRedondeado, NOMBRES_PARCIAL, NOMBRES_ENTREGA_PROYECTO, parcialAsistencia } from "./calculo.js";

export const ESCUELA = {
  nombre: 'Instituto Tecnológico y de Estudios Superiores René Descartes',
  carrera: 'Licenciatura en Artes Culinarias y Negocios Gastronómicos',
  asignatura: 'Origen de las Cocinas · Clave 0102 · Primer cuatrimestre',
  docente: 'Jesús Rodríguez García',
  logo: 'https://jesusrodriguezgarcia749-cloud.github.io/assets/escudo.png',
};

const ETIQUETA_TIPO_REACTIVO = { opcion_multiple: 'Opción múltiple', verdadero_falso: 'Verdadero o falso', relacionar: 'Relaciona columnas' };

function esc(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
function hoy() { return new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
function badge(calif) { const c = Number(calif); const clase = c >= 8 ? 'b-ok' : (c >= 6 ? 'b-riesgo' : 'b-repro'); return `<span class="badge ${clase}">${c.toFixed(1)}</span>`; }
// Calificación redondeada (entera). Si está en la zona .51-.59 sin decidir,
// se muestra la cruda marcada como "por decidir".
function badgeRedondeada(calif) {
  if (calif.pendiente) return `<span class="badge b-pend" title="Entre .51 y .59: falta la decisión del docente">${calif.cruda.toFixed(2)} ?</span>`;
  const c = calif.oficial; const clase = c >= 8 ? 'b-ok' : (c >= 6 ? 'b-riesgo' : 'b-repro');
  return `<span class="badge ${clase}" title="Sin redondear: ${calif.cruda.toFixed(2)}">${c}</span>`;
}

function barajarConSemilla(arr, semilla) {
  const copia = [...arr]; let s = semilla;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = copia.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [copia[i], copia[j]] = [copia[j], copia[i]]; }
  return copia;
}
function semillaDe(texto) { let h = 0; for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) % 233280; return h || 1; }

const ESTILOS = `
  @page { size: letter; margin: 12mm; }
  *{box-sizing:border-box;}
  body{font-family:'Public Sans',-apple-system,Arial,sans-serif; color:#231F1A; margin:0; padding:20px; background:#F4EFE4;}
  .hoja{background:#fff; max-width:840px; margin:0 auto 28px; padding:34px 38px; box-shadow:0 2px 14px rgba(0,0,0,.08);}
  .encabezado{display:flex; align-items:center; gap:18px; border-bottom:3px solid #A63D2F; padding-bottom:16px;}
  .encabezado img{width:70px; height:70px; object-fit:contain; flex-shrink:0;}
  .enc-texto{flex:1;}
  .escuela{font-family:'Fraunces',Georgia,serif; font-size:1rem; font-weight:700; line-height:1.25; margin:0 0 3px;}
  .carrera{font-size:.75rem; color:#5C544A; margin:0 0 2px;}
  .asignatura{font-size:.8rem; font-weight:600; color:#A63D2F; margin:0;}
  .enc-sello{text-align:right; font-size:.6rem; color:#8A8177; text-transform:uppercase; letter-spacing:.08em; line-height:1.6;}
  h1{font-family:'Fraunces',Georgia,serif; font-size:1.25rem; margin:20px 0 3px;}
  .subtitulo{font-size:.78rem; color:#5C544A; margin:0 0 20px;}
  .datos{display:grid; grid-template-columns:repeat(4,1fr); border:1px solid #E0D9CB; border-radius:6px; overflow:hidden; margin-bottom:24px;}
  .dato{padding:9px 11px; border-right:1px solid #E0D9CB;}
  .dato:last-child{border-right:0;}
  .dato-etq{font-size:.58rem; text-transform:uppercase; letter-spacing:.07em; color:#8A8177; margin-bottom:3px;}
  .dato-val{font-size:.82rem; font-weight:600;}
  h2{font-family:'Fraunces',Georgia,serif; font-size:.95rem; margin:24px 0 9px; padding-bottom:5px; border-bottom:1.5px solid #C98A2C;}
  table{width:100%; border-collapse:collapse; font-size:.68rem;}
  thead th{background:#231F1A; color:#F7F3EA; padding:7px; text-align:left; font-weight:600; font-size:.6rem; text-transform:uppercase; letter-spacing:.03em;}
  thead th.num{text-align:center;}
  tbody td{padding:6px 7px; border-bottom:1px solid #EDE7DA;}
  tbody td.num{text-align:center; font-variant-numeric:tabular-nums;}
  tbody tr:nth-child(even){background:#FBF8F1;}
  tbody td.alumno{font-weight:600;}
  .total-col{font-weight:700; color:#4A5D3C;}
  .tabla-acta{font-size:.62rem;} .tabla-acta td, .tabla-acta th{padding:5px 4px;}
  .tabla-acta td.letras{font-size:.58rem; font-weight:700; letter-spacing:.02em;}
  .tabla-acta tr.fila-sin td{background:#F7F3EA;}
  tr.fila-total td{background:#F0EADC; font-weight:700; border-top:2px solid #231F1A;}
  .badge{display:inline-block; padding:2px 7px; border-radius:99px; font-size:.64rem; font-weight:700;}
  .b-ok{background:rgba(74,93,60,.14); color:#4A5D3C;}
  .b-riesgo{background:rgba(201,138,44,.18); color:#8A5E12;}
  .b-repro{background:rgba(166,61,47,.14); color:#A63D2F;}
  .b-pend{background:#fff; color:#A63D2F; border:1.5px dashed #A63D2F;}
  .asis-grid{display:grid; grid-template-columns:repeat(auto-fill,minmax(60px,1fr)); gap:5px; margin-top:8px;}
  .asis-dia{border-radius:5px; padding:6px 3px; text-align:center; color:#fff; font-size:.62rem; font-weight:700;}
  .a-presente{background:#6B7A5E;} .a-justificado{background:#4A7FA5;}
  .a-retardo{background:#C9A22C;} .a-falta{background:#A63D2F;}
  .leyenda{display:flex; gap:14px; font-size:.64rem; color:#5C544A; margin:9px 0 4px; flex-wrap:wrap;}
  .leyenda span{display:flex; align-items:center; gap:5px;}
  .lg{width:9px; height:9px; border-radius:2px; display:inline-block;}
  .firmas{display:flex; gap:56px; margin-top:46px; justify-content:center;}
  .firma{text-align:center; flex:1; max-width:230px;}
  .firma-linea{border-top:1px solid #231F1A; margin-bottom:5px;}
  .firma-nombre{font-size:.75rem; font-weight:700;}
  .firma-cargo{font-size:.64rem; color:#5C544A;}
  .pie{margin-top:32px; padding-top:11px; border-top:1px solid #E0D9CB; display:flex; justify-content:space-between; font-size:.6rem; color:#8A8177;}
  .barra-imprimir{position:sticky; top:0; z-index:10; background:#231F1A; color:#F7F3EA; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; max-width:840px; margin:0 auto 16px; border-radius:8px; font-size:.85rem;}
  .barra-imprimir button{background:#C98A2C; color:#231F1A; border:0; padding:9px 20px; border-radius:99px; font-weight:700; font-size:.85rem; cursor:pointer;}
  .ex-reactivo{border:1.5px solid #E0D9CB; border-radius:8px; padding:14px 16px; margin-bottom:14px;}
  .ex-reactivo-ok{border-left:5px solid #4A5D3C;} .ex-reactivo-mal{border-left:5px solid #A63D2F;}
  .ex-reactivo-head{display:flex; align-items:center; gap:10px; margin-bottom:8px;}
  .ex-num{font-family:'Fraunces',Georgia,serif; font-weight:700; font-size:.85rem; color:#8A8177;}
  .ex-tipo{font-size:.62rem; text-transform:uppercase; letter-spacing:.05em; color:#8A8177; background:#F0EADC; padding:2px 8px; border-radius:99px;}
  .ex-resultado{margin-left:auto; font-size:.72rem; font-weight:700;}
  .ex-reactivo-ok .ex-resultado{color:#4A5D3C;} .ex-reactivo-mal .ex-resultado{color:#A63D2F;}
  .ex-pregunta{font-size:.85rem; font-weight:600; margin:0 0 8px;}
  .ex-opciones{list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:5px;}
  .ex-opciones li{font-size:.78rem; padding:6px 10px; border-radius:6px; border:1px solid #E0D9CB;}
  .ex-opcion-correcta{border-color:#4A5D3C !important; background:rgba(74,93,60,.10);}
  .ex-opcion-elegida-ok{border-color:#4A5D3C !important; background:rgba(74,93,60,.18); font-weight:700;}
  .ex-opcion-elegida-mal{border-color:#A63D2F !important; background:rgba(166,61,47,.10); font-weight:700;}
  .ex-explicacion{font-size:.74rem; color:#5C544A; margin:8px 0 0; padding-top:8px; border-top:1px dashed #E0D9CB;}
  .ex-tabla-relacionar{margin-top:4px;} .ex-tabla-relacionar th, .ex-tabla-relacionar td{font-size:.72rem;}
  .ex-ok{color:#4A5D3C; font-weight:700;} .ex-mal{color:#A63D2F; font-weight:700;}
  .ex-sin-entregar{padding:14px 16px; border:1.5px dashed #E0D9CB; border-radius:8px; color:#8A8177; font-size:.8rem; text-align:center; margin-bottom:14px;}
  @media print{ body{background:#fff; padding:0;} .hoja{box-shadow:none; margin:0; padding:0; max-width:none;} .barra-imprimir{display:none;} .salto{page-break-before:always;} }
`;

function encabezado(logoDataUrl) {
  return `<div class="encabezado"><img src="${logoDataUrl || ESCUELA.logo}" alt="Escudo institucional"><div class="enc-texto"><p class="escuela">${esc(ESCUELA.nombre)}</p><p class="carrera">${esc(ESCUELA.carrera)}</p><p class="asignatura">${esc(ESCUELA.asignatura)}</p></div><div class="enc-sello">Aula Virtual<br>LudoMente<br>Studio</div></div>`;
}
const FIRMAS = `<div class="firmas"><div class="firma"><div class="firma-linea"></div><div class="firma-nombre">${esc(ESCUELA.docente)}</div><div class="firma-cargo">Docente de la asignatura</div></div><div class="firma"><div class="firma-linea"></div><div class="firma-nombre">Coordinación Académica</div><div class="firma-cargo">Sello y firma</div></div></div>`;
function pie() { return `<div class="pie"><span>Aula Virtual · Origen de las Cocinas — LudoMente Studio</span><span>Emitido el ${hoy()}</span></div>`; }

function abrirVentana(titulo, cuerpo) {
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${esc(titulo)}</title><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Public+Sans:wght@400;600;700&display=swap" rel="stylesheet"><style>${ESTILOS}</style></head><body><div class="barra-imprimir"><span>Revisa el reporte y usa el botón para imprimirlo o guardarlo como PDF.</span><button onclick="window.print()">Imprimir / Guardar PDF</button></div>${cuerpo}</body></html>`;
  const w = window.open('', '_blank');
  if (!w) { alert('Tu navegador bloqueó la ventana emergente. Permite las ventanas emergentes para este sitio e intenta de nuevo.'); return; }
  w.document.write(html); w.document.close();
}

async function logoComoDataUrl() {
  try {
    const res = await fetch(ESCUELA.logo);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = () => r(null); fr.readAsDataURL(blob); });
  } catch { return null; }
}

function columnasParcial(parcial) {
  if (parcial === 'final') return ['Alumno', 'Examen<br>/40', 'Proyecto<br>/40', 'Tareas y<br>Particip. /15', 'Asist.<br>/5', 'Total<br>/100', 'Calif.'];
  if (parcial === 'p2') return ['Alumno', 'Ex. escrito<br>/20', 'Ex. práctico<br>/20', 'Tareas<br>/25', 'Particip.<br>/25', 'Asist.<br>/5', 'Unif.<br>/5', 'Total<br>/100', 'Calif.'];
  return ['Alumno', 'Examen<br>/40', 'Tareas<br>/25', 'Particip.<br>/25', 'Asist.<br>/5', 'Unif.<br>/5', 'Total<br>/100', 'Calif.'];
}

// Celdas de puntos por rubro (sin nombre ni calificación).
function celdasRubros(r) {
  if (r.parcial === 'final') return [r.examen.pts.toFixed(1), r.proyecto.pts.toFixed(1), r.tareasParticipacion.pts.toFixed(1), r.asistencia.pts.toFixed(2)];
  if (r.parcial === 'p2') return [r.examenEscrito.pts.toFixed(1), r.practico.pts.toFixed(1), r.tareas.pts.toFixed(1), r.participacion.pts.toFixed(1), r.asistencia.pts.toFixed(2), r.uniformes.pts.toFixed(1)];
  return [r.examen.pts.toFixed(1), r.tareas.pts.toFixed(1), r.participacion.pts.toFixed(1), r.asistencia.pts.toFixed(2), r.uniformes.pts.toFixed(1)];
}

function filaParcial(nombre, r) {
  return `<tr><td class="alumno">${esc(nombre)}</td>${celdasRubros(r).map(v => `<td class="num">${v}</td>`).join('')}<td class="num total-col">${r.total.toFixed(1)}</td><td class="num">${badgeRedondeada(r.calif)}</td></tr>`;
}

// ---------- Orden del acta oficial ----------
const LETRAS = ['CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ'];
function califEnLetras(calif) { return calif.pendiente ? 'POR DECIDIR' : (LETRAS[calif.oficial] ?? ''); }

function normalizar(t) { return (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' '); }

async function cargarListaOficial(grupoId) {
  try {
    const res = await fetch('data/lista_oficial.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return (data.grupos || {})[grupoId] || null;
  } catch { return null; }
}

// Empata cada renglón del acta con su alumno: primero por identificador y,
// si no coincide (por ejemplo, porque se corrigió el nombre), por las
// palabras del nombre sin importar el orden ni los acentos.
function ordenarSegunActa(lista, alumnos) {
  const usados = new Set();
  const renglones = lista.map((oficial, i) => {
    let item = alumnos.find(x => x.alumno.id === oficial.alumnoId && !usados.has(x));
    if (!item) item = alumnos.find(x => !usados.has(x) && normalizar(x.alumno.nombre) === normalizar(oficial.nombre));
    if (item) usados.add(item);
    return { no: i + 1, matricula: oficial.matricula, nombre: oficial.nombre, item };
  });
  const sobrantes = alumnos.filter(x => !usados.has(x));
  return { renglones, sobrantes };
}

function hojaActa({ logo, p, nombreGrupo, renglones, sobrantes, conSalto }) {
  const nRubros = columnasParcial(p).length - 3; // sin Alumno, Total, Calif.
  const encab = ['No.', 'Matrícula', 'Nombre del alumno', ...columnasParcial(p).slice(1, -1), 'Número', 'Letras'];
  const conDatos = renglones.filter(r => r.item);
  const filas = renglones.map(r => {
    if (!r.item) return `<tr class="fila-sin"><td class="num">${r.no}</td><td>${esc(r.matricula)}</td><td class="alumno">${esc(r.nombre)}</td><td class="num" colspan="${nRubros + 1}" style="color:#8A8177;">Sin registro en la plataforma</td><td class="num">—</td><td>—</td></tr>`;
    const res = calcularParcial(p, r.item.datos);
    return `<tr><td class="num">${r.no}</td><td>${esc(r.matricula)}</td><td class="alumno">${esc(r.nombre)}</td>${celdasRubros(res).map(v => `<td class="num">${v}</td>`).join('')}<td class="num total-col">${res.total.toFixed(1)}</td><td class="num">${badgeRedondeada(res.calif)}</td><td class="letras">${califEnLetras(res.calif)}</td></tr>`;
  }).join('');
  const extra = sobrantes.map(x => {
    const res = calcularParcial(p, x.datos);
    return `<tr><td class="num">—</td><td>—</td><td class="alumno">${esc(x.alumno.nombre)} <small style="color:#A63D2F;">(no está en el acta)</small></td>${celdasRubros(res).map(v => `<td class="num">${v}</td>`).join('')}<td class="num total-col">${res.total.toFixed(1)}</td><td class="num">${badgeRedondeada(res.calif)}</td><td class="letras">${califEnLetras(res.calif)}</td></tr>`;
  }).join('');
  const prom = conDatos.length ? conDatos.reduce((s, r) => s + calcularParcial(p, r.item.datos).total, 0) / conDatos.length : 0;
  return `<div class="hoja${conSalto ? ' salto' : ''}">${encabezado(logo)}
    <h1>Calificaciones — orden del acta</h1>
    <p class="subtitulo">${esc(NOMBRES_PARCIAL[p])} · mismo orden, matrícula y nombre que el acta oficial, para pasar renglón por renglón</p>
    <div class="datos"><div class="dato"><div class="dato-etq">Grupo</div><div class="dato-val">${esc(nombreGrupo)}</div></div><div class="dato"><div class="dato-etq">Docente</div><div class="dato-val">${esc(ESCUELA.docente)}</div></div><div class="dato"><div class="dato-etq">En el acta</div><div class="dato-val">${renglones.length} (${conDatos.length} con registro)</div></div><div class="dato"><div class="dato-etq">Emitido</div><div class="dato-val">${hoy()}</div></div></div>
    <table class="tabla-acta"><thead><tr>${encab.map((c, ci) => `<th class="${ci > 2 ? 'num' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${filas}${extra}
      <tr class="fila-total"><td colspan="${nRubros + 3}">Promedio del grupo (${conDatos.length} con registro)</td><td class="num">${prom.toFixed(1)}</td><td class="num">${(prom / 10).toFixed(1)}</td><td></td></tr>
    </tbody></table>
    <p style="font-size:.64rem;color:#5C544A;margin:8px 0 0;">Número = calificación redondeada: reprobatoria baja; .50 o menos baja; .60 o más sube; entre .51 y .59 lo decide el docente (aparece "POR DECIDIR").</p>
    ${FIRMAS}${pie()}</div>`;
}

export async function reporteGrupo({ nombreGrupo, grupoId, alumnos, parciales }) {
  const logo = await logoComoDataUrl();
  const listaOficial = grupoId ? await cargarListaOficial(grupoId) : null;
  if (listaOficial) {
    const { renglones, sobrantes } = ordenarSegunActa(listaOficial, alumnos);
    const secciones = parciales.map((p, i) => hojaActa({ logo, p, nombreGrupo, renglones, sobrantes, conSalto: i > 0 })).join('');
    abrirVentana(`Reporte de grupo — ${nombreGrupo}`, secciones);
    return;
  }
  let secciones = '';
  parciales.forEach((p, i) => {
    let filas = '';
    let acumTotal = 0;
    alumnos.forEach(({ alumno, datos }) => { const r = calcularParcial(p, datos); filas += filaParcial(alumno.nombre, r); acumTotal += r.total; });
    const k = Math.max(1, alumnos.length);
    const cols = columnasParcial(p).length;
    filas += `<tr class="fila-total"><td colspan="${cols - 2}">Promedio del grupo (${alumnos.length} alumno${alumnos.length !== 1 ? 's' : ''})</td><td class="num">${(acumTotal / k).toFixed(1)}</td><td class="num">${(acumTotal / k / 10).toFixed(1)}</td></tr>`;

    secciones += `<div class="hoja${i > 0 ? ' salto' : ''}">${encabezado(logo)}
      <h1>Concentrado de calificaciones por grupo</h1>
      <p class="subtitulo">${esc(NOMBRES_PARCIAL[p])}</p>
      <div class="datos"><div class="dato"><div class="dato-etq">Grupo</div><div class="dato-val">${esc(nombreGrupo)}</div></div><div class="dato"><div class="dato-etq">Docente</div><div class="dato-val">${esc(ESCUELA.docente)}</div></div><div class="dato"><div class="dato-etq">Alumnos</div><div class="dato-val">${alumnos.length}</div></div><div class="dato"><div class="dato-etq">Emitido</div><div class="dato-val">${hoy()}</div></div></div>
      <h2>Desglose por rubro</h2>
      <table><thead><tr>${columnasParcial(p).map((c, ci) => `<th class="${ci > 0 ? 'num' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>
      ${p === 'final' ? `<p style="font-size:.68rem;color:#5C544A;margin-top:10px;">Proyecto = Entrega 1 (15) + Entrega 2 (15) + Entrega final (10) de "Mi Plato, Mi Historia".</p>` : ''}
      ${p === 'p2' ? `<p style="font-size:.68rem;color:#5C544A;margin-top:10px;">Examen práctico = Práctica de cocina 3, capturada por el docente.</p>` : ''}
      <div class="leyenda" style="margin-top:14px;"><span><i class="lg" style="background:#4A5D3C"></i> 8.0 o más</span><span><i class="lg" style="background:#C9A22C"></i> Entre 6.0 y 7.9 — en riesgo</span><span><i class="lg" style="background:#A63D2F"></i> Menor a 6.0 — reprobado</span></div>
      <p style="font-size:.64rem;color:#5C544A;margin:4px 0 0;">Calif. = calificación redondeada: reprobatoria baja; .50 o menos baja; .60 o más sube; entre .51 y .59 lo decide el docente.</p>
      ${FIRMAS}${pie()}</div>`;
  });
  abrirVentana(`Reporte de grupo — ${nombreGrupo}`, secciones);
}

export async function reporteAlumno({ nombreGrupo, alumno, datos }) {
  const logo = await logoComoDataUrl();
  const PARCIALES = ['p1', 'p2', 'final'];
  const resultados = {};
  PARCIALES.forEach(p => { resultados[p] = calcularParcial(p, datos); });
  const cuatri = calcularCuatrimestreRedondeado(resultados, datos.redondeos);
  const califTexto = (c) => c.pendiente ? `${c.cruda.toFixed(2)} (por decidir)` : `${c.oficial}`;

  const tablasParciales = PARCIALES.map(p => {
    const r = resultados[p];
    let extra = '';
    if (p === 'final') {
      extra = `<table style="margin-top:8px;"><thead><tr><th>Entrega del Proyecto</th><th class="num">Calificación</th><th class="num">Puntos</th></tr></thead><tbody>
        ${Object.entries(r.proyecto.detalle).map(([key, d]) => `<tr><td>${esc(NOMBRES_ENTREGA_PROYECTO[key])}</td><td class="num">${d.calificacion !== null ? d.calificacion.toFixed(1) : '—'}</td><td class="num">${d.pts.toFixed(1)} / ${d.tope}</td></tr>`).join('')}
      </tbody></table>`;
    }
    return `<h2>${esc(NOMBRES_PARCIAL[p])}</h2><table><thead><tr>${columnasParcial(p).map((c, ci) => `<th class="${ci > 0 ? 'num' : ''}">${c}</th>`).join('')}</tr></thead><tbody>${filaParcial(alumno.nombre, r)}</tbody></table>${extra}`;
  }).join('');

  const ETIQ = { presente: 'Presente', justificado: 'Justificado', retardo: 'Retardo', falta: 'Falta' };
  let asistenciaHTML = '';
  PARCIALES.forEach(p => {
    const dias = (datos.asistencias || []).filter(a => parcialAsistencia(a) === p).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    if (dias.length === 0) return;
    const r = resultados[p];
    asistenciaHTML += `<p style="font-size:.74rem; margin:14px 0 2px;"><strong>${esc(NOMBRES_PARCIAL[p])}: ${dias.length} clases registradas</strong> — ${r.asistencia.pts.toFixed(2)} / ${r.asistencia.tope} pts</p>
      <div class="asis-grid">${dias.map(a => { const estado = a.estado || 'presente'; const f = (a.fecha || '').split('-'); const dia = f.length === 3 ? `${f[2]}/${f[1]}` : (a.fecha || '?'); return `<div class="asis-dia a-${estado}" title="${esc(a.fecha)} — ${ETIQ[estado] || estado}">${dia}</div>`; }).join('')}</div>`;
  });

  const cursados = PARCIALES.filter(p => resultados[p].total > 0).length;
  const cuerpo = `<div class="hoja">${encabezado(logo)}
    <h1>Reporte individual de evaluación</h1><p class="subtitulo">${esc(alumno.nombre)}</p>
    <div class="datos"><div class="dato"><div class="dato-etq">Grupo</div><div class="dato-val">${esc(nombreGrupo)}</div></div><div class="dato"><div class="dato-etq">Docente</div><div class="dato-val">${esc(ESCUELA.docente)}</div></div><div class="dato"><div class="dato-etq">Periodos con registro</div><div class="dato-val">${cursados} de 3</div></div><div class="dato"><div class="dato-etq">Emitido</div><div class="dato-val">${hoy()}</div></div></div>
    ${tablasParciales}
    ${asistenciaHTML ? `<h2>Detalle de asistencia</h2><div class="leyenda"><span><i class="lg a-presente"></i> Presente</span><span><i class="lg a-justificado"></i> Justificado</span><span><i class="lg a-retardo"></i> Retardo (3 retardos = 1 falta)</span><span><i class="lg a-falta"></i> Falta (0)</span></div>${asistenciaHTML}` : ''}
    <h2>Calificación final del cuatrimestre</h2>
    <table><thead><tr><th>Concepto</th><th class="num">Sin redondear</th><th class="num">Calificación</th></tr></thead><tbody>
      <tr><td>Parcial 1</td><td class="num">${resultados.p1.calif.cruda.toFixed(2)}</td><td class="num">${califTexto(resultados.p1.calif)}</td></tr>
      <tr><td>Parcial 2</td><td class="num">${resultados.p2.calif.cruda.toFixed(2)}</td><td class="num">${califTexto(resultados.p2.calif)}</td></tr>
      <tr><td>Examen Final</td><td class="num">${resultados.final.calif.cruda.toFixed(2)}</td><td class="num">${califTexto(resultados.final.calif)}</td></tr>
      <tr class="fila-total"><td>Calificación del cuatrimestre</td><td class="num">${cuatri.promedio.toFixed(2)}</td><td class="num">${califTexto(cuatri.calif)}</td></tr>
    </tbody></table>
    <p style="font-size:.66rem;color:#5C544A;margin-top:8px;">Se promedian Parcial 1 y Parcial 2 ya redondeados; ese resultado se promedia con el Examen Final redondeado, y se redondea con la misma regla: reprobatoria baja, .50 o menos baja, .60 o más sube, entre .51 y .59 lo decide el docente.</p>
    ${FIRMAS}${pie()}</div>`;
  abrirVentana(`Reporte — ${alumno.nombre}`, cuerpo);
}

function detalleReactivoHTML(r, numero, intento) {
  const g = intento.respuestas ? intento.respuestas[r.id] : undefined;
  const semilla = semillaDe(r.id + intento.semilla);
  let cuerpo = ''; let correcto;
  if (r.tipo === 'relacionar') {
    correcto = r.pares.every((p, i) => g && g[i] !== undefined && r.pares[g[i]] && r.pares[g[i]].derecha === p.derecha);
    const derechas = barajarConSemilla(r.pares.map((p, i) => ({ t: p.derecha, i })), semilla);
    cuerpo = `<table class="ex-tabla-relacionar"><thead><tr><th>Columna</th><th>Respuesta del alumno</th><th>Respuesta correcta</th></tr></thead><tbody>${r.pares.map((p, i) => {
      const elegidoIdx = g ? g[i] : undefined;
      const elegido = elegidoIdx !== undefined ? (derechas.find(d => d.i === elegidoIdx)?.t ?? '—') : '— sin responder —';
      const ok = elegidoIdx !== undefined && r.pares[elegidoIdx] && r.pares[elegidoIdx].derecha === p.derecha;
      return `<tr><td>${esc(p.izquierda)}</td><td class="${ok ? 'ex-ok' : 'ex-mal'}">${esc(elegido)}</td><td>${esc(p.derecha)}</td></tr>`;
    }).join('')}</tbody></table>`;
  } else {
    correcto = g === r.correcta;
    const ops = barajarConSemilla(r.opciones.map((o, i) => ({ t: o, i })), semilla);
    cuerpo = `<ul class="ex-opciones">${ops.map(o => {
      const esElegida = g === o.i, esCorrecta = o.i === r.correcta;
      let clase = ''; if (esCorrecta) clase = 'ex-opcion-correcta'; if (esElegida && !esCorrecta) clase = 'ex-opcion-elegida-mal'; if (esElegida && esCorrecta) clase = 'ex-opcion-elegida-ok';
      return `<li class="${clase}">${esc(o.t)}${esElegida ? ' <strong>(elegida por el alumno)</strong>' : ''}${esCorrecta ? ' ✓ correcta' : ''}</li>`;
    }).join('')}</ul>`;
    if (g === undefined || g === null) cuerpo = `<p class="ex-mal" style="font-size:.78rem;">— El alumno no contestó esta pregunta —</p>` + cuerpo;
  }
  return `<div class="ex-reactivo ${correcto ? 'ex-reactivo-ok' : 'ex-reactivo-mal'}"><div class="ex-reactivo-head"><span class="ex-num">${numero}</span><span class="ex-tipo">${ETIQUETA_TIPO_REACTIVO[r.tipo] || ''}</span><span class="ex-resultado">${correcto ? '✓ Correcta' : '✗ Incorrecta'}</span></div><p class="ex-pregunta">${esc(r.pregunta)}</p>${cuerpo}${r.explicacion ? `<p class="ex-explicacion"><strong>Explicación:</strong> ${esc(r.explicacion)}</p>` : ''}</div>`;
}

function hojaExamenAlumno({ logo, nombreGrupo, alumno, parcial, intento, banco, conSalto }) {
  if (!intento || intento.estado !== 'entregado') {
    return `<div class="hoja${conSalto ? ' salto' : ''}">${encabezado(logo)}<h1>Examen resuelto — ${esc(NOMBRES_PARCIAL[parcial] || parcial)}</h1><p class="subtitulo">${esc(alumno.nombre)}</p><div class="ex-sin-entregar">Este alumno todavía no ha entregado este examen.</div>${pie()}</div>`;
  }
  const reactivos = (intento.ids || []).map(id => (banco.reactivos || []).find(r => r.id === id)).filter(Boolean);
  const detalleHTML = reactivos.map((r, i) => detalleReactivoHTML(r, i + 1, intento)).join('');
  return `<div class="hoja${conSalto ? ' salto' : ''}">${encabezado(logo)}<h1>Examen resuelto — ${esc(NOMBRES_PARCIAL[parcial] || parcial)}</h1><p class="subtitulo">${esc(alumno.nombre)}</p>
    <div class="datos"><div class="dato"><div class="dato-etq">Grupo</div><div class="dato-val">${esc(nombreGrupo)}</div></div><div class="dato"><div class="dato-etq">Calificación</div><div class="dato-val">${Number(intento.calificacion ?? 0).toFixed(1)} / 10</div></div><div class="dato"><div class="dato-etq">Aciertos</div><div class="dato-val">${intento.aciertos ?? 0} / ${intento.total ?? reactivos.length}</div></div><div class="dato"><div class="dato-etq">Emitido</div><div class="dato-val">${hoy()}</div></div></div>
    <h2>Detalle de respuestas</h2>${detalleHTML || '<p class="empty-inline">No se encontraron los reactivos de este intento en el banco actual.</p>'}
    ${FIRMAS}${pie()}</div>`;
}

export async function reporteExamenAlumno({ nombreGrupo, alumno, parcial, intento, banco }) {
  const logo = await logoComoDataUrl();
  abrirVentana(`Examen — ${alumno.nombre} — ${NOMBRES_PARCIAL[parcial] || parcial}`, hojaExamenAlumno({ logo, nombreGrupo, alumno, parcial, intento, banco, conSalto: false }));
}

export async function reporteExamenGrupo({ nombreGrupo, parcial, entregas, banco }) {
  const logo = await logoComoDataUrl();
  const secciones = entregas.map(({ alumno, intento }, i) => hojaExamenAlumno({ logo, nombreGrupo, alumno, parcial, intento, banco, conSalto: i > 0 })).join('');
  abrirVentana(`Exámenes — ${NOMBRES_PARCIAL[parcial] || parcial} — ${nombreGrupo}`, secciones);
}
