// calculo.js — fuente única de la fórmula de calificación de Origen de las
// Cocinas. Tanto mi-progreso.js (vista del alumno) como admin.js (panel
// docente) importan de aquí, para que nunca muestren números distintos.
//
// Esquema (segun la Concentradora de Calificaciones del docente):
//   Parcial 1: Examen 40% (SOLO examen escrito -- la Practica de cocina 1
//              se califica aparte, fuera de esta formula, por decision
//              explicita del docente) + Tareas 25% + Participacion 25%
//              + Asistencia 5% + Uniformes 5%
//   Parcial 2: Examen/Proyecto 40% = Examen practico 20% + Examen escrito 20%
//              + Tareas 25% + Participacion 25% + Asistencia 5% + Uniformes 5%
//   Examen Final: Examen 40% + Proyecto "Mi Plato, Mi Historia" 40%
//              + Tareas y Participacion 15% + Asistencia 5%
//     El Proyecto se acumula en tres entregas:
//       Entrega 1 (durante Parcial 1)        -> 15 de los 40 puntos
//       Entrega 2 (durante Parcial 2)        -> 15 de los 40 puntos
//       Entrega final (Trabajo final: ensayo completo, 9 dic; sin exposición) -> 10 de los 40 puntos
//   Cuatrimestre: Parcial 1 (25%) + Parcial 2 (25%) + Final (50%)
//
// IMPORTANTE -- como se califican las TAREAS:
//   Las tareas NO se promedian sobre lo que el alumno entrego, sino sobre
//   TODAS las tareas del catalogo de ese parcial. Una tarea no entregada
//   cuenta como CERO. Si hay 2 tareas en el catalogo y el alumno entrego
//   una con 10, su promedio es 5/10 => la mitad del tope (12.5 de 25).
//   Por eso una tarea solo debe agregarse al catalogo cuando ya cuenta
//   para la calificacion: en cuanto esta en el catalogo, le baja la
//   calificacion a quien no la entregue.
//
// Estructura de datos esperada en Firestore, por alumno
// (grupos/{grupoId}/alumnos/{alumnoId}/...):
//   - tareas          (coleccion): { parcial, nombre, fecha, calificacion (0-10) }
//   - participaciones (coleccion): { parcial, nombre, fecha, calificacion (0-10) }
//   - asistencias     (coleccion): { parcial, fecha, estado }
//   - uniformes       (documentos 'p1' y 'p2'): { faltas }
//   - examenes        (documentos 'p1', 'p2', 'final'): { calificacion } -- examen ESCRITO
//   - practico        (documento 'p2'): { calificacion } -- examen PRACTICO del Parcial 2
//   - proyecto        (documentos 'entrega1', 'entrega2', 'entregaFinal'): { calificacion }
// Y a nivel de grupo (grupos/{grupoId}/...):
//   - tareas_catalogo (coleccion): { parcial, nombre, fecha } -- define cuantas
//     tareas existen en cada parcial, o sea el denominador del promedio.

export const TOPES = {
  p1:    { examen: 40, tareas: 25, participacion: 25, asistencia: 5, uniformes: 5 },
  p2:    { examenEscrito: 20, practico: 20, tareas: 25, participacion: 25, asistencia: 5, uniformes: 5 },
  final: { examen: 40, proyecto: 40, tareasParticipacion: 15, asistencia: 5 },
};

export const TOPES_PROYECTO = { entrega1: 15, entrega2: 15, entregaFinal: 10 };

export const NOMBRES_ENTREGA_PROYECTO = {
  entrega1: 'Entrega 1 (Parcial 1)',
  entrega2: 'Entrega 2 (Parcial 2)',
  entregaFinal: 'Entrega final (Trabajo final: ensayo completo)',
};

// Meta de participaciones por parcial para llegar al tope de 25 pts.
// Meta de participaciones EN CLASE por parcial. En el Parcial 1 (ya cerrado)
// 6 participaciones daban los 25 pts. Desde el Parcial 2 la participación se
// reparte: 10 pts en clase (meta de 4) + 15 pts de actividades de repaso.
export const META_PARTICIPACION = { p1: 6, p2: 4, final: 2 };  // final: una participación por cada clase del bloque final

// Actividades de repaso con valor: temas que cuentan en cada bloque, según
// la planeación. Un tema cuenta cuando el alumno lo termina sin errores
// (documento alumnos/{id}/actividades/tema-N con completado: true).
export const ACTIVIDADES_PARCIAL = { p2: [3, 4] };
// Participación del Final (decisión del docente, 8 de diciembre): 5 puntos, mitad por los juegos en vivo de las
// clases del bloque final (terminados) y mitad por las actividades de repaso de los temas 1 a 4.
export const JUEGOS_FINAL = ['brigada', 'antes-despues', 'quien-lo-hizo', 'que-epoca', 'que-religion', 'que-corriente'];
// 9 de diciembre (decisión del docente): solo los temas que se les pidieron (3 y 4); el 1 y el 2 fueron repaso libre.
export const REPASO_FINAL = [3, 4];
export const PARTICIPACION_MIXTA = { clase: 10, actividades: 15 };

export const PESO_CUATRIMESTRE = { p1: 0.25, p2: 0.25, final: 0.50 };

export const NOMBRES_PARCIAL = { p1: 'Parcial 1', p2: 'Parcial 2', final: 'Examen Final' };

// Peso de cada estado sobre el rubro de asistencia.
// La regla del curso es TRES retardos equivalen a UNA falta: por eso cada
// retardo descuenta un tercio de clase (1 - 1/3 = 2/3). Con 0.5 serian dos
// retardos por falta, que era el valor anterior.
const PESO_ASISTENCIA = { presente: 1, justificado: 1, retardo: 2 / 3, falta: 0 };

function promedioCalificaciones(lista) {
  if (!lista || lista.length === 0) return null;
  const suma = lista.reduce((s, x) => s + (Number(x.calificacion) || 0), 0);
  return suma / lista.length;
}

// La lista cuenta para el bloque que le toca por su FECHA: las clases después del 27 de noviembre son del Final,
// aunque al tomar la lista el selector se haya quedado en otro parcial. Así la asistencia del Final es
// proporcional a sus clases (con tres clases: tres son 5 puntos, dos 3.33, una 1.67 y ninguna 0).
export const parcialAsistencia = a => (a?.fecha && a.fecha > '2026-11-27') ? 'final' : (a?.parcial === 'final' ? 'p2' : a?.parcial);
function calcularAsistencia(registros, tope) {
  if (!registros || registros.length === 0) return { pts: 0, tope, presentes: 0, total: 0 };
  const total = registros.length;
  const suma = registros.reduce((s, r) => s + (PESO_ASISTENCIA[r.estado] ?? 0), 0);
  return { pts: (suma / total) * tope, tope, presentes: suma, total };
}

function calcularUniformes(datoUniforme, tope) {
  const faltas = datoUniforme ? Number(datoUniforme.faltas) || 0 : 0;
  if (faltas >= 2) return { pts: 0, tope, faltas };
  if (faltas === 1) return { pts: tope / 2, tope, faltas };
  return { pts: tope, tope, faltas };
}

function calcularRubroPromedio(lista, tope) {
  const prom = promedioCalificaciones(lista);
  const pts = prom === null ? 0 : (prom / 10) * tope;
  return { pts, tope, lista: lista || [], promedio: prom };
}

// Tareas: se promedia sobre TODAS las tareas del catalogo del parcial.
// Lo no entregado cuenta como cero. Si todavia no hay catalogo cargado
// (por ejemplo, en una vista que no lo consulto), se cae de regreso al
// promedio simple de lo entregado para no romper nada.
function calcularTareasSobreCatalogo(entregadas, catalogoDelParcial, tope) {
  const lista = entregadas || [];
  const esperadas = catalogoDelParcial || [];

  if (esperadas.length === 0) {
    const base = calcularRubroPromedio(lista, tope);
    return { ...base, esperadas: lista.length, entregadas: lista.length, faltantes: [] };
  }

  // Lo entregado se indexa por el id del documento, que es el mismo id del
  // catalogo (admin.js guarda cada calificacion en .../tareas/{idDeLaTarea}).
  const porId = new Map();
  lista.forEach(t => { if (t && t.id) porId.set(t.id, t); });

  let suma = 0;
  const faltantes = [];
  esperadas.forEach(tarea => {
    const entregada = porId.get(tarea.id);
    if (entregada && entregada.calificacion !== undefined && entregada.calificacion !== null) {
      suma += Number(entregada.calificacion) || 0;
    } else {
      faltantes.push(tarea);
    }
  });

  const promedio = suma / esperadas.length;
  return {
    pts: (promedio / 10) * tope,
    tope,
    lista,
    promedio,
    esperadas: esperadas.length,
    entregadas: esperadas.length - faltantes.length,
    faltantes,
  };
}

function calcularParticipacionConteo(lista, meta, tope) {
  const cantidad = (lista || []).length;
  const efectiva = Math.min(cantidad, meta);
  const pts = meta > 0 ? (efectiva / meta) * tope : 0;
  return { pts, tope, cantidad, meta, lista: lista || [] };
}

// Actividades de repaso: proporción de temas terminados sin errores.
export function calcularActividades(actividades, temas, tope) {
  const completados = (temas || []).filter(n => (actividades || []).some(a => Number(a.tema) === n && a.completado));
  const pts = temas && temas.length ? (completados.length / temas.length) * tope : 0;
  return { pts, tope, completados, temas: temas || [] };
}

// Participación mixta (desde el Parcial 2): 10 pts en clase + 15 pts de
// actividades de repaso.
function calcularParticipacionMixta(lista, meta, actividades, temas) {
  const clase = calcularParticipacionConteo(lista, meta, PARTICIPACION_MIXTA.clase);
  const act = calcularActividades(actividades, temas, PARTICIPACION_MIXTA.actividades);
  return {
    pts: clase.pts + act.pts,
    tope: PARTICIPACION_MIXTA.clase + PARTICIPACION_MIXTA.actividades,
    cantidad: clase.cantidad, meta: clase.meta, lista: clase.lista,
    clase, actividades: act,
    texto: `${clase.cantidad} de ${clase.meta} en clase · ${act.completados.length} de ${act.temas.length} temas de repaso`,
  };
}

function calcularExamen(dato, tope) {
  const calificacion = dato && dato.calificacion !== undefined && dato.calificacion !== null
    ? Number(dato.calificacion) : null;
  const pts = calificacion === null ? 0 : (calificacion / 10) * tope;
  return { pts, tope, calificacion };
}

function calcularProyecto(datosProyecto) {
  const detalle = {};
  let pts = 0;
  Object.entries(TOPES_PROYECTO).forEach(([entrega, tope]) => {
    const dato = (datosProyecto || {})[entrega];
    const r = calcularExamen(dato, tope);
    detalle[entrega] = r;
    pts += r.pts;
  });
  return { pts, tope: 40, detalle };
}

// ---------------------------------------------------------------------------
// REDONDEO DE CALIFICACIONES (regla de la escuela)
//   - Reprobatoria (menos de 6): siempre baja.        5.9  -> 5
//   - Punto .50 o menos: baja.                         8.5  -> 8
//   - Punto .60 o más: sube.                           8.6  -> 9
//   - Entre .51 y .59 (ej. 9.52): lo decide el DOCENTE, alumno por alumno.
//     Su decisión se guarda en el documento del alumno, campo
//     redondeos.{p1|p2|final|cuatrimestre} = { centesimas, valor }.
//     Si la calificación cambia después, la decisión ya no aplica
//     (no coinciden las centésimas) y vuelve a quedar pendiente.
// Todo se hace en centésimas enteras para evitar errores de decimales.
// ---------------------------------------------------------------------------
export const CLAVES_REDONDEO = ['p1', 'p2', 'final', 'cuatrimestre'];
export const NOMBRES_REDONDEO = { p1: 'Parcial 1', p2: 'Parcial 2', final: 'Examen Final', cuatrimestre: 'Cuatrimestre' };

export function redondearCalificacion(calif, decision) {
  const centesimas = Math.round(Math.max(0, Math.min(10, Number(calif) || 0)) * 100);
  const entero = Math.floor(centesimas / 100);
  const fraccion = centesimas % 100;
  const base = { cruda: centesimas / 100, centesimas, abajo: entero, arriba: Math.min(10, entero + 1), pendiente: false, decidido: false };

  if (centesimas >= 1000) return { ...base, oficial: 10, regla: 'tope' };
  if (entero < 6) return { ...base, oficial: entero, regla: 'reprobatoria' };
  if (fraccion <= 50) return { ...base, oficial: entero, regla: 'baja' };
  if (fraccion >= 60) return { ...base, oficial: entero + 1, regla: 'sube' };

  // Zona de decisión del docente: .51 a .59
  const vale = decision && Number(decision.centesimas) === centesimas
    && (Number(decision.valor) === entero || Number(decision.valor) === entero + 1);
  if (vale) return { ...base, oficial: Number(decision.valor), regla: 'docente', decidido: true };
  return { ...base, oficial: null, regla: 'docente', pendiente: true };
}

// Calificación que se usa para promediar: la redondeada; si todavía está
// pendiente de decisión, la cruda (y se marca como pendiente).
export function valorParaPromediar(calif) {
  return calif.oficial !== null ? calif.oficial : calif.cruda;
}

// Texto corto para mostrar una calificación redondeada.
export function textoCalificacion(calif) {
  if (calif.pendiente) return `${calif.cruda.toFixed(2)} (por decidir)`;
  return String(calif.oficial);
}

// datos = { tareas, participaciones, asistencias, uniformes, examenes,
//           practico, proyecto, catalogoTareas, redondeos }
export function calcularParcial(parcial, datos) {
  const r = calcularParcialBase(parcial, datos);
  r.calif = redondearCalificacion(r.total / 10, (datos.redondeos || {})[parcial]);
  return r;
}

// Tarea marcada como «exento» (falta justificada): no cuenta en el promedio ni como no entregada.
// El documento queda en alumnos/{id}/tareas/{idDeLaTarea} con exento: true y sin calificación.
function quitarExentos(datos) {
  const ex = new Set((datos.tareas || []).filter(t => t && t.exento).map(t => t.id));
  if (!ex.size) return datos;
  return { ...datos, tareas: (datos.tareas || []).filter(t => !ex.has(t.id)), catalogoTareas: (datos.catalogoTareas || []).filter(t => !ex.has(t.id)), exentas: ex };
}
function calcularParcialBase(parcial, datos) {
  datos = quitarExentos(datos || {});
  const tareasDelParcial = (datos.tareas || []).filter(t => t.parcial === parcial);
  const participacionDelParcial = (datos.participaciones || []).filter(p => p.parcial === parcial);
  const asistenciaDelParcial = (datos.asistencias || []).filter(a => parcialAsistencia(a) === parcial);
  const catalogoDelParcial = (datos.catalogoTareas || []).filter(t => t.parcial === parcial);

  if (parcial === 'final') {
    const tope = TOPES.final;
    // En el Final, Tareas y Participacion comparten un solo rubro de 15 pts:
    // se promedia el resultado de tareas (sobre catalogo) con el de
    // participacion (sobre la meta), para que una tarea no entregada tambien
    // cuente como cero aqui.
    // Desde el 4 de diciembre (decisión del docente): estos 15 puntos salen SOLO de las clases del bloque final,
    // para no volver a castigar tareas o participaciones que ya se calificaron en los parciales.
    // Si el bloque final no tiene tareas en el catálogo, los 15 puntos son solo de participación.
    const todoElCatalogo = (datos.catalogoTareas || []).filter(t => t.parcial === 'final');
    const idsFinal = new Set(todoElCatalogo.map(t => t.id));
    const todasLasTareas = (datos.tareas || []).filter(t => t.parcial === 'final' || idsFinal.has(t.id));
    const rTareas = calcularTareasSobreCatalogo(todasLasTareas, todoElCatalogo, 10);
    const partFinal = (datos.participaciones || []).filter(p => p.parcial === 'final');
    const participacionTotal = partFinal.length;
    const metaTotal = META_PARTICIPACION.final || 1;
    const fraccionClase = Math.min(participacionTotal, metaTotal) / metaTotal;
    // Las actividades de repaso del bloque solo pueden SUBIR la participación, nunca bajarla.
    const actFinal = ACTIVIDADES_PARCIAL.final ? calcularActividades(datos.actividades, ACTIVIDADES_PARCIAL.final, 1) : null;
    const fraccionPart = actFinal
      ? Math.max(fraccionClase, (fraccionClase * PARTICIPACION_MIXTA.clase + actFinal.pts * PARTICIPACION_MIXTA.actividades) / (PARTICIPACION_MIXTA.clase + PARTICIPACION_MIXTA.actividades))
      : fraccionClase;
    // Desde el 8 de diciembre (decisión del docente, igual que Epistemología): Tareas 10 pts, solo las tareas del
    // catálogo del Final, y Participación 5 pts: 2.5 por los juegos del bloque final que terminó y 2.5 por las
    // actividades de repaso de los temas 1 a 4.
    // Un juego cuenta si el alumno terminó al menos una ronda. El «estado» se sobrescribe cuando vuelve al menú o juega
    // otra vez, por eso se revisan también «rondas» y las mejores marcas (mejor_…), que se quedan guardadas.
    const termino = j => j && (j.estado === 'termino' || (j.rondas || 0) > 0 || Object.keys(j).some(k => k.startsWith('mejor_')));
    const hechos = new Set((datos.juegos || []).filter(termino).map(j => j.juego));
    // 9 de diciembre (decisión del docente): los juegos del bloque final se dan completos a todos.
    const JUEGOS_COMPLETOS = true;
    const juegosOk = JUEGOS_COMPLETOS ? [...JUEGOS_FINAL] : JUEGOS_FINAL.filter(id => hechos.has(id));
    const repaso = calcularActividades(datos.actividades, REPASO_FINAL, 1);
    const fraccionNueva = (juegosOk.length / JUEGOS_FINAL.length + repaso.pts) / 2;
    const hayTareas = todoElCatalogo.length > 0;
    const fraccionTareas = (rTareas.promedio === null ? 0 : rTareas.promedio) / 10;
    const ptsTareas = (hayTareas ? fraccionTareas : fraccionNueva) * 10;
    const ptsPart = fraccionNueva * 5;
    void fraccionPart;
    const tareasParticipacion = {
      pts: ptsTareas + ptsPart,
      tope: tope.tareasParticipacion,
      lista: [...todasLasTareas, ...partFinal],
      tareas: rTareas,
      participacion: { cantidad: participacionTotal, meta: metaTotal },
      actividades: actFinal,
      juegos: { hechos: juegosOk.length, total: JUEGOS_FINAL.length }, repaso,
      desglose: { tareas: { pts: ptsTareas, tope: 10 }, participacion: { pts: ptsPart, tope: 5 } },
    };
    const examen = calcularExamen((datos.examenes || {}).final, tope.examen);
    const asistencia = calcularAsistencia(asistenciaDelParcial, tope.asistencia);
    const proyecto = calcularProyecto(datos.proyecto);
    const total = tareasParticipacion.pts + examen.pts + asistencia.pts + proyecto.pts;
    return { parcial, total, examen, tareasParticipacion, asistencia, proyecto };
  }

  const tope = TOPES[parcial];
  const tareas = calcularTareasSobreCatalogo(tareasDelParcial, catalogoDelParcial, tope.tareas);
  const temasAct = ACTIVIDADES_PARCIAL[parcial];
  const participacion = temasAct
    ? calcularParticipacionMixta(participacionDelParcial, META_PARTICIPACION[parcial], datos.actividades, temasAct)
    : { ...calcularParticipacionConteo(participacionDelParcial, META_PARTICIPACION[parcial], tope.participacion) };
  if (!participacion.texto) participacion.texto = `${participacion.cantidad} de ${participacion.meta} participaciones`;
  const asistencia = calcularAsistencia(asistenciaDelParcial, tope.asistencia);
  const uniformes = calcularUniformes((datos.uniformes || {})[parcial], tope.uniformes);

  if (parcial === 'p2') {
    const examenEscrito = calcularExamen((datos.examenes || {}).p2, tope.examenEscrito);
    const practico = calcularExamen((datos.practico || {}).p2, tope.practico);
    const total = tareas.pts + participacion.pts + asistencia.pts + uniformes.pts + examenEscrito.pts + practico.pts;
    return { parcial, total, examenEscrito, practico, tareas, participacion, asistencia, uniformes };
  }

  // p1
  const examen = calcularExamen((datos.examenes || {}).p1, tope.examen);
  const total = tareas.pts + participacion.pts + asistencia.pts + uniformes.pts + examen.pts;
  return { parcial, total, examen, tareas, participacion, asistencia, uniformes };
}

// Promedio SIN redondear, en escala de 100 (se conserva para la vista
// "Hasta hoy" y otros cálculos internos).
export function calcularCuatrimestre(resultadosPorParcial) {
  return ['p1', 'p2', 'final'].reduce(
    (s, p) => s + (resultadosPorParcial[p]?.total || 0) * PESO_CUATRIMESTRE[p],
    0
  );
}

// Calificación del cuatrimestre según la regla del docente: se promedian
// Parcial 1 y Parcial 2 YA REDONDEADOS, ese resultado se promedia con el
// Examen Final (también redondeado), y al final se redondea con la misma
// regla. Escala de 10.
export function calcularCuatrimestreRedondeado(resultadosPorParcial, redondeos) {
  const v = p => valorParaPromediar(resultadosPorParcial[p].calif);
  const promedio = ((v('p1') + v('p2')) / 2 + v('final')) / 2;
  const bloquesPendientes = ['p1', 'p2', 'final'].filter(p => resultadosPorParcial[p].calif.pendiente);
  const calif = redondearCalificacion(promedio, (redondeos || {}).cuatrimestre);
  return { promedio, calif, bloquesPendientes };
}

// Lista de calificaciones de un alumno que caen en la zona .51-.59, ya sea
// pendientes o ya decididas. Un bloque sin nada capturado no se pregunta, y
// el cuatrimestre solo se pregunta cuando el Examen Final ya tiene algo y
// los tres bloques ya están decididos.
export function zonaDeDecision(resultadosPorParcial, redondeos) {
  const items = [];
  ['p1', 'p2', 'final'].forEach(p => {
    const r = resultadosPorParcial[p];
    if (r.total > 0 && r.calif.regla === 'docente') items.push({ clave: p, calif: r.calif });
  });
  const cuatri = calcularCuatrimestreRedondeado(resultadosPorParcial, redondeos);
  if (resultadosPorParcial.final.total > 0 && cuatri.bloquesPendientes.length === 0 && cuatri.calif.regla === 'docente') {
    items.push({ clave: 'cuatrimestre', calif: cuatri.calif });
  }
  return items;
}
