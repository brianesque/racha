// Reglas de negocio puras (sin red), para poder probarlas aparte.

export const EJ = { FLEXIONES: 2, PLANCHA: 3, SENTADILLA: 5, DOMINADAS: 7 };

// Rutina mínima: 1 min de plancha, 40 flexiones, 1 min de sentadilla isométrica.
export const MINIMA = [
  { id: EJ.PLANCHA, nombre: 'Plancha', campo: 'seg', meta: 60 },
  { id: EJ.FLEXIONES, nombre: 'Flexiones', campo: 'rep', meta: 40 },
  { id: EJ.SENTADILLA, nombre: 'Sentadilla isométrica', campo: 'seg', meta: 60 },
];

// Domingo, martes y jueves (0 = domingo; la semana empieza el domingo).
export const DIAS_FIJOS = [0, 2, 4];
export const LETRAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const pad = (n) => String(n).padStart(2, '0');

export function hoyISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function aFecha(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // mediodía: evita saltos por horario de verano
}

export function sumarDias(iso, n) {
  const d = aFecha(iso);
  d.setDate(d.getDate() + n);
  return hoyISO(d);
}

export const diaSemana = (iso) => aFecha(iso).getDay();
export const esDiaFijo = (iso) => DIAS_FIJOS.includes(diaSemana(iso));
export const tipoProgramado = (iso) => (esDiaFijo(iso) ? 'Entrenamiento' : 'Descanso');
export const inicioSemana = (iso) => sumarDias(iso, -diaSemana(iso));

export function fechaLarga(iso) {
  const d = aFecha(iso);
  return `${NOMBRES_DIA[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function fechaCorta(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// "1:30" → 90, "90" → 90, "2:30" → 150, "1:00:00" → 3600. Devuelve null si no se entiende.
export function parseTiempo(texto) {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  const partes = t.split(':');
  if (partes.length > 3 || partes.some((p) => !/^\d+$/.test(p))) return null;
  return partes.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function formatoTiempo(seg) {
  const s = Math.max(0, Math.round(seg || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

// Suma lo cargado por fecha y ejercicio: { fecha: { ejercicioId: { rep, seg, cargas, mejorSerie } } }
export function totalesPorFecha(registros) {
  const out = {};
  for (const r of registros) {
    const dia = (out[r.fecha] ??= {});
    const t = (dia[r.ejercicio_id] ??= { rep: 0, seg: 0, cargas: 0, mejorSerie: 0 });
    t.rep += r.repeticiones || 0;
    t.seg += r.tiempo_seg || 0;
    t.cargas += 1;
    t.mejorSerie = Math.max(t.mejorSerie, r.repeticiones || 0);
  }
  return out;
}

// Progreso de la mínima con el total del día.
export function progresoMinima(totDia = {}) {
  const items = MINIMA.map((m) => {
    const hecho = totDia[m.id]?.[m.campo] ?? 0;
    return { ...m, hecho, ok: hecho >= m.meta };
  });
  return { items, cumple: items.every((i) => i.ok) };
}

export const cumpleMinima = (totales, fecha) => progresoMinima(totales[fecha]).cumple;

// Racha: días seguidos que cumplen la mínima. Si hoy todavía no se cumplió, la racha sigue viva desde ayer.
export function calcularRacha(totales, hoy) {
  let d = cumpleMinima(totales, hoy) ? hoy : sumarDias(hoy, -1);
  let n = 0;
  let desde = null;
  while (cumpleMinima(totales, d)) {
    n += 1;
    desde = d;
    d = sumarDias(d, -1);
  }
  return { dias: n, desde, hoyCumple: cumpleMinima(totales, hoy) };
}

// Días anteriores a hoy sin fila en Días: se completan. Sin cargas → "sin actividad".
export function diasACompletar({ primeraFecha, hoy, fechasDias, fechasRegistros }) {
  if (!primeraFecha || primeraFecha >= hoy) return [];
  const filas = [];
  for (let d = primeraFecha; d < hoy; d = sumarDias(d, 1)) {
    if (fechasDias.has(d)) continue;
    const conCargas = fechasRegistros.has(d);
    filas.push({ fecha: d, tipo_dia: tipoProgramado(d), entrene: conCargas, sin_actividad: !conCargas });
    if (filas.length > 400) break; // tope de seguridad
  }
  return filas;
}

// Semana de domingo a sábado con el estado de cada día.
export function semana(hoy, totales, diasPorFecha, deportesPorFecha = {}) {
  const inicio = inicioSemana(hoy);
  return LETRAS.map((letra, i) => {
    const fecha = sumarDias(inicio, i);
    const dia = diasPorFecha[fecha];
    return {
      letra,
      fecha,
      fijo: DIAS_FIJOS.includes(i),
      hoy: fecha === hoy,
      futuro: fecha > hoy,
      cumple: cumpleMinima(totales, fecha),
      otroDeporte: dia?.tipo_dia === 'Otro deporte' || (deportesPorFecha[fecha]?.length ?? 0) > 0,
      noPude: dia?.tipo_dia === 'No pude entrenar',
    };
  });
}

// Días fijos de la semana en los que se cumplió al menos la mínima.
export function fijosCumplidos(sem) {
  return sem.filter((d) => d.fijo && d.cumple).length;
}

// Totales de la semana (desde el domingo) por ejercicio.
export function totalesSemana(totales, hoy) {
  const inicio = inicioSemana(hoy);
  const acc = {};
  for (const [fecha, porEj] of Object.entries(totales)) {
    if (fecha < inicio || fecha > hoy) continue;
    for (const [id, t] of Object.entries(porEj)) {
      const a = (acc[id] ??= { rep: 0, seg: 0 });
      a.rep += t.rep;
      a.seg += t.seg;
    }
  }
  return acc;
}

// Arma las filas de una carga: N series → N filas con serie 1..N.
export function filasDeCarga({ fecha, ejercicio, series, valor, peso }) {
  const n = Math.min(Math.max(Number(series) || 1, 1), 4);
  const esTiempo = ejercicio.medida === 'Tiempo';
  const cantidad = esTiempo ? parseTiempo(valor) : Number(String(valor).trim());
  if (cantidad == null || !Number.isFinite(cantidad) || cantidad <= 0) return { error: esTiempo ? 'Tiempo inválido (ej. 1:30 o 90)' : 'Repeticiones inválidas' };
  const kg = peso === '' || peso == null ? 0 : Number(String(peso).replace(',', '.'));
  if (!Number.isFinite(kg) || kg < 0) return { error: 'Peso inválido' };
  const filas = [];
  for (let s = 1; s <= n; s++) {
    filas.push({
      fecha,
      ejercicio_id: ejercicio.id,
      serie: n > 1 ? s : null,
      repeticiones: esTiempo ? null : Math.round(cantidad),
      tiempo_seg: esTiempo ? cantidad : null,
      peso_extra_kg: kg,
    });
  }
  return { filas };
}

// Premios de la racha: hitos en días seguidos.
export const HITOS = [3, 7, 14, 21, 30, 60, 100, 200, 365];
export function premioRacha(dias) {
  const logrado = [...HITOS].reverse().find((h) => dias >= h) ?? null;
  const proximo = HITOS.find((h) => dias < h) ?? null;
  return { logrado, proximo, faltan: proximo ? proximo - dias : 0 };
}

// Cargas de un día agrupadas por ejercicio (orden alfabético); dentro de cada uno, en el orden en que se cargaron.
export function detalleDia(registros, ejercicios) {
  const grupos = new Map();
  for (const r of registros) {
    if (!grupos.has(r.ejercicio_id)) {
      grupos.set(r.ejercicio_id, { ejercicio: ejercicios.find((e) => e.id === r.ejercicio_id), cargas: [], rep: 0, seg: 0 });
    }
    const g = grupos.get(r.ejercicio_id);
    g.cargas.push(r);
    g.rep += r.repeticiones || 0;
    g.seg += r.tiempo_seg || 0;
  }
  return [...grupos.values()].sort((a, b) => (a.ejercicio?.nombre ?? '').localeCompare(b.ejercicio?.nombre ?? '', 'es'));
}
