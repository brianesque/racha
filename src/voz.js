// Intérprete de lo que se dicta o escribe ("3 series de 7 dominadas y 1 minuto de plancha").
// Sin red ni IA: reglas propias sobre el catálogo (nombre + sinónimos). Puro, para poder probarlo aparte.
import { MINIMA, calcularRacha, detalleDia, formatoTiempo, inicioSemana, progresoMinima, sumarDias } from './logic.js';

export const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ───── Números en palabras ─────
const UNIDADES = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
};
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const OTROS = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300 };

function numerosEnPalabras(t) {
  const decenas = Object.keys(DECENAS).join('|');
  const unidades = Object.keys(UNIDADES).filter((k) => UNIDADES[k] > 0 && UNIDADES[k] < 10).join('|');
  // "treinta y cinco" → 35 (antes de separar por "y")
  t = t.replace(new RegExp(`\\b(${decenas}) y (${unidades})\\b`, 'g'), (_, d, u) => String(DECENAS[d] + UNIDADES[u]));
  t = t.replace(new RegExp(`\\b(${decenas})\\b`, 'g'), (_, d) => String(DECENAS[d]));
  t = t.replace(/\b(cien|ciento|doscientos|trescientos)\b/g, (_, w) => String(OTROS[w]));
  // "un", "una", "uno" solo cuentan como número delante de algo medible o solos.
  t = t.replace(/\b(un|una|uno)\b(?= (minuto|segundo|hora|serie|kilo|repeticion|vez|y medio))/g, '1');
  t = t.replace(/\b(cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinti\w+)\b/g,
    (w) => (UNIDADES[w] != null ? String(UNIDADES[w]) : w));
  return t;
}

// ───── Normalización ─────
const VACIAS = new Set(['bueno', 'entonces', 'primero', 'aproximadamente', 'casi', 'menos', 'o', 'ok', 'listo', 'eh', 'este', 'esta', 'eso', 'fue', 'fueron', 'termine', 'empece', 'arranque', 'sin', 'por', 'lado', 'total', 'de', 'del', 'con', 'en', 'la', 'el', 'las', 'los', 'al', 'a', 'y', 'e', 'hice', 'hize', 'hoy', 'tambien', 'mas', 'unas', 'unos', 'otra', 'otras', 'otro', 'otros', 'mi', 'me', 'que', 'algo', 'despues', 'luego', 'cada', 'una', 'un', 'uno', 'ayer', 'anteayer', 'antes']);

// "flexiones" → "flexion", "dominadas" → "dominada", "abdominales" → "abdominal"; igual a ambos lados.
function raiz(p) {
  if (p.length > 4 && /[lnrdz]es$/.test(p)) return p.slice(0, -2);
  if (p.length > 3 && p.endsWith('s') && !p.endsWith('ss')) return p.slice(0, -1);
  return p;
}
const palabras = (t) => sinTildes(t).replace(/[^a-z0-9ñ]+/g, ' ').trim().split(' ').filter(Boolean);
const raices = (t) => palabras(t).filter((p) => !VACIAS.has(p)).map(raiz);

// Prepara el catálogo una vez: cada ejercicio con sus términos en raíces.
export function prepararCatalogo(ejercicios) {
  return ejercicios.map((e) => ({
    ej: e,
    terminos: [e.nombre, ...(e.sinonimos ?? [])].map(raices).filter((r) => r.length),
    nombre: raices(e.nombre),
  }));
}

// Busca el ejercicio más largo que aparece seguido en el texto. Devuelve { opciones, desde, hasta } o null.
function buscarEjercicio(tokens, catalogo) {
  let mejor = 0;
  let encontrados = [];
  let pos = null;
  for (const c of catalogo) {
    for (const t of c.terminos) {
      for (let i = 0; i + t.length <= tokens.length; i++) {
        if (t.every((x, j) => tokens[i + j] === x)) {
          if (t.length > mejor) { mejor = t.length; encontrados = [c]; pos = [i, i + t.length]; }
          else if (t.length === mejor && !encontrados.includes(c)) encontrados.push(c);
        }
      }
    }
  }
  if (!encontrados.length) return null;
  // Variantes: si dijo "dominadas" a secas, también valen las que empiezan igual ("Dominadas agarre ancho").
  const opciones = new Set(encontrados);
  for (const e of encontrados) {
    if (e.nombre.length !== mejor) continue;
    for (const c of catalogo) {
      if (c.nombre.length > mejor && e.nombre.every((x, j) => c.nombre[j] === x)) opciones.add(c);
    }
  }
  // Los de la mínima (flexiones, plancha) se cargan a diario: dichos a secas son esos, sin preguntar.
  const base = encontrados.find((c) => c.nombre.length === mejor && MINIMA.some((m) => m.id === c.ej.id));
  if (base && encontrados.length === 1) return { opciones: [base.ej], desde: pos[0], hasta: pos[1] };
  return { opciones: [...opciones].map((c) => c.ej), desde: pos[0], hasta: pos[1] };
}

// ───── Cantidades ─────
// Devuelve { series, valores (rep o seg), unidad: 'tiempo'|'rep'|null, peso, sinUnidad } del texto de un tramo.
function leerCantidades(t) {
  const out = { series: null, valores: [], unidad: null, peso: null, sinUnidad: false };
  t = t.replace(/(\d+(?:\.\d+)?) ?(?:kilos?|kgs?|kilogramos?)\b/, (_, n) => { out.peso = Number(n); return ' '; });
  // Tiempo
  const tiempos = [];
  t = t.replace(/\b(\d+):(\d{2})(?::(\d{2}))?\b/g, (_, a, b, c) => { tiempos.push(c != null ? (+a * 3600 + +b * 60 + +c) : (+a * 60 + +b)); return ' '; });
  t = t.replace(/\bmedio minuto\b/g, () => { tiempos.push(30); return ' '; });
  t = t.replace(/\b(\d+) ?(?:horas?|h)\b(?: (\d+) ?(?:minutos?|min)\b)?/g, (_, h, m) => { tiempos.push(+h * 3600 + (m ? +m * 60 : 0)); return ' '; });
  t = t.replace(/\b(\d+) ?(?:minutos?|mins?|m)\b(?: y medio| (\d+)(?: ?(?:segundos?|segs?|s)\b)?)?/g, (all, m, s) => {
    tiempos.push(+m * 60 + (/y medio/.test(all) ? 30 : s ? +s : 0)); return ' ';
  });
  t = t.replace(/\b(\d+) ?(?:segundos?|segs?|s)\b/g, (_, s) => { tiempos.push(+s); return ' '; });
  if (tiempos.length) { out.unidad = 'tiempo'; out.valores.push(...tiempos); }
  // Series: "3 series de 7", "3x10", "3 por 10", "3 series"
  t = t.replace(/\b(\d+) ?(?:series?\b|veces\b|por\b|x)(?: ?(?:de|por|x)? ?(\d+)\b)?/, (_, n, v) => {
    out.series = +n; if (v != null) out.valores.push(+v); return ' ';
  });
  // Repeticiones explícitas o números sueltos
  t = t.replace(/\b(\d+) ?(?:repeticiones|repeticion|reps?)\b/g, (_, n) => { out.valores.push(+n); out.unidad ??= 'rep'; return ' '; });
  const sueltos = [...t.matchAll(/\b(\d+)\b/g)].map((m) => +m[1]);
  if (sueltos.length) { out.valores.push(...sueltos); if (!out.unidad) out.sinUnidad = true; }
  if (out.valores.length && !out.unidad && !out.sinUnidad) out.unidad = 'rep';
  return out;
}

const UNIDADES_TXT = new Set(['minuto', 'min', 'm', 'segundo', 'seg', 's', 'hora', 'h', 'medio', 'serie', 'sery', 'rep', 'repeticion', 'kilo', 'kg', 'kilogramo', 'x', 'por', 'vece', 'vez', 'mas']);

// ───── Separar en tramos ─────
function tramos(texto) {
  let t = ' ' + sinTildes(texto) + ' ';
  t = t.replace(/(\d+),(\d+) ?(kilo|kg)/g, '$1.$2 $3');
  t = t.replace(/[¿?¡!;]/g, ' ').replace(/:(?!\d)/g, ' ');
  t = numerosEnPalabras(t);
  t = t.replace(/\bmedia hora\b/g, '30 minutos');
  // "2 minutos y 30 segundos" → "2:30" (antes de separar por "y")
  t = t.replace(/(\d+) minutos? y (\d+) ?(?:segundos?|segs?|s)\b/g, (_, m, s) => `${m}:${String(s).padStart(2, '0')}`);
  t = t.replace(/(\d+) (minutos?|horas?) y medio/g, (_, n, u) => (u.startsWith('hora') ? `${+n * 60 + 30} minutos` : `${n} minutos y_medio`));
  return t.split(/,|\.(?!\d)|\by\b|\be\b|\bluego\b|\bdespues\b|\bmas\b|\btambien\b|\bademas\b/).map((s) => s.replace('y_medio', 'y medio').trim()).filter(Boolean);
}

// Un tramo sin pausas con varios ejercicios ("30 flexiones 15 sentadillas 2 minutos de plancha")
// se corta en uno por ejercicio. Si los números van antes del nombre, cada ejercicio se queda con los de antes;
// si van después ("flexiones 30 sentadillas 15"), con los de después.
function partirPorEjercicios(tramo, catalogo) {
  const words = tramo.split(/\s+/).filter(Boolean);
  const lista = [];
  words.forEach((w, wi) => palabras(w).forEach((p) => { if (!VACIAS.has(p)) lista.push({ r: raiz(p), wi }); }));
  const hallados = [];
  for (const c of catalogo) for (const t of c.terminos) {
    for (let i = 0; i + t.length <= lista.length; i++) {
      if (t.every((x, j) => lista[i + j].r === x)) hallados.push({ desde: lista[i].wi, hasta: lista[i + t.length - 1].wi, largo: t.length });
    }
  }
  hallados.sort((a, b) => b.largo - a.largo || a.desde - b.desde);
  const menciones = [];
  for (const h of hallados) if (!menciones.some((m) => h.desde <= m.hasta && m.desde <= h.hasta)) menciones.push(h);
  // Palabras que no son ejercicio, número ni unidad ("estocadas" si no está en el catálogo) también cortan,
  // para que sus números no se peguen al ejercicio de al lado.
  const desconocida = (w, wi) => !menciones.some((m) => wi >= m.desde && wi <= m.hasta)
    && !/\d/.test(w) && palabras(w).some((p) => !VACIAS.has(p) && !UNIDADES_TXT.has(raiz(p)));
  for (let wi = 0; wi < words.length; wi++) {
    if (!desconocida(words[wi], wi)) continue;
    let fin = wi;
    while (fin + 1 < words.length && desconocida(words[fin + 1], fin + 1)) fin++;
    menciones.push({ desde: wi, hasta: fin, desconocida: true });
    wi = fin;
  }
  if (menciones.length < 2) return [tramo];
  menciones.sort((a, b) => a.desde - b.desde);
  const numeroAntes = words.slice(0, menciones[0].desde).some((w) => /\d/.test(w));
  const partes = menciones.map((m, i) => {
    const ini = numeroAntes ? (i === 0 ? 0 : menciones[i - 1].hasta + 1) : (i === 0 ? 0 : m.desde);
    const fin = numeroAntes ? (i === menciones.length - 1 ? words.length - 1 : m.hasta) : (i === menciones.length - 1 ? words.length - 1 : menciones[i + 1].desde - 1);
    const texto = words.slice(ini, fin + 1).join(' ');
    // Una palabra suelta sin números ("bueno") no es una carga: se descarta.
    return m.desconocida && !/\d/.test(texto) ? '' : texto;
  });
  return partes.filter(Boolean);
}

// Valor listo para el formulario: rep como número, tiempo en segundos.
const segundosAValor = (s) => String(s);

// Interpreta un texto: { items, preguntas, noEntendido, fecha }.
//   item: { ej, opciones (si hay que elegir), valores, peso, unidad, sinUnidad, texto }
export function interpretar(texto, ejercicios, catalogo = prepararCatalogo(ejercicios)) {
  const base = sinTildes(texto);
  const fecha = /\banteayer\b/.test(base) ? -2 : /\bayer\b/.test(base) ? -1 : 0;
  const items = [];
  const noEntendido = [];
  for (const tr of tramos(texto).flatMap((x) => partirPorEjercicios(x, catalogo))) {
    const tokens = raices(tr);
    const hallado = buscarEjercicio(tokens, catalogo);
    const cant = leerCantidades(tr);
    if (!hallado) {
      const previo = items.at(-1);
      // Solo números y unidades: si hay otra palabra (un ejercicio que no está), no se pega al anterior.
      const solos = tokens.every((x) => /^\d/.test(x) || UNIDADES_TXT.has(x));
      if (previo && solos && cant.valores.length && !cant.series) {
        // "dominadas 8, 7 y 6": los números sueltos son más series del ejercicio anterior.
        previo.valores.push(...cant.valores);
        if (cant.unidad === 'tiempo') { previo.unidad = 'tiempo'; previo.sinUnidad = false; }
        if (cant.peso != null) previo.peso = cant.peso;
        continue;
      }
      if (previo && solos && cant.peso != null && !cant.valores.length) { previo.peso = cant.peso; continue; }
      if (tokens.length || cant.valores.length) noEntendido.push(tr);
      continue;
    }
    let valores = cant.valores;
    if (cant.series && valores.length <= 1) valores = Array(cant.series).fill(valores[0] ?? null);
    let opciones = hallado.opciones;
    // Si la unidad lo aclara, quedan solo los que se miden así.
    const medida = cant.unidad === 'tiempo' ? 'Tiempo' : cant.unidad === 'rep' || cant.sinUnidad ? 'Repeticiones' : null;
    if (medida && opciones.length > 1) {
      const mismos = opciones.filter((e) => e.medida === medida);
      if (mismos.length) opciones = mismos;
    }
    items.push({ ej: opciones.length === 1 ? opciones[0] : null, opciones, valores: valores.filter((v) => v != null), series: cant.series, peso: cant.peso, unidad: cant.unidad, sinUnidad: cant.sinUnidad, texto: tr });
  }
  return { items: items.map(revisar), noEntendido, fecha };
}

// Qué le falta a un ítem para cargarse: 'variante', 'cantidad', 'unidad' o null.
export function revisar(item) {
  let falta = null;
  if (!item.ej) falta = 'variante';
  else if (!item.valores.length) falta = 'cantidad';
  else if (item.ej.medida === 'Tiempo' && item.unidad !== 'tiempo') falta = 'unidad';
  else if (item.ej.medida === 'Repeticiones' && item.unidad === 'tiempo') falta = 'medida';
  return { ...item, falta };
}

// Pregunta para mostrar según lo que falta.
export function pregunta(item) {
  const n = item.ej?.nombre;
  switch (item.falta) {
    case 'variante': return { texto: `¿Cuál fue? («${item.texto}»)`, opciones: item.opciones.map((e) => ({ valor: e.id, texto: e.nombre })) };
    case 'cantidad': return { texto: item.ej.medida === 'Tiempo' ? `¿Cuánto tiempo de ${n.toLowerCase()}?` : `¿Cuántas repeticiones de ${n.toLowerCase()}?`, opciones: [] };
    case 'unidad': {
      const v = item.valores[0];
      return { texto: `${n}: ¿${v} segundos o ${v} minutos?`, opciones: [{ valor: 'seg', texto: `${v} segundos` }, { valor: 'min', texto: `${v} minutos` }] };
    }
    case 'medida': return { texto: `${n} se carga en repeticiones. ¿Cuántas hiciste?`, opciones: [] };
    default: return null;
  }
}

// Elige entre variantes con lo dicho: "agarre ancho", "con banda", "la segunda", "normales".
function elegirVariante(opciones, respuesta) {
  const r = sinTildes(respuesta);
  const tokens = raices(r);
  const puntos = opciones.map((o) => raices(o.nombre).filter((x) => tokens.includes(x)).length);
  const max = Math.max(...puntos);
  if (max > 0) {
    const mejores = opciones.filter((_, i) => puntos[i] === max);
    if (mejores.length === 1) return mejores[0];
    const exacta = mejores.find((o) => raices(o.nombre).length === max);
    if (exacta) return exacta;
  }
  const ord = { primera: 1, primero: 1, segunda: 2, segundo: 2, tercera: 3, tercero: 3, cuarta: 4, cuarto: 4, quinta: 5, quinto: 5, ultima: opciones.length, ultimo: opciones.length };
  const n = palabras(r).map((x) => ord[x]).find(Boolean);
  if (n && opciones[n - 1]) return opciones[n - 1];
  if (/\b(normal|normales|comun|comunes|secas|clasica|clasicas|simple|simples)\b/.test(r)) return opciones[0];
  return null;
}

// Aplica la respuesta (un botón o lo que se dictó) a un ítem con pregunta. Devuelve el ítem revisado o null si no se entendió.
export function responder(item, respuesta, catalogo) {
  if (item.falta === 'variante') {
    let ej = item.opciones.find((e) => e.id === respuesta);
    if (!ej && typeof respuesta === 'string') ej = elegirVariante(item.opciones, respuesta);
    if (!ej) return null;
    const r = revisar({ ...item, ej });
    // Si el texto de la respuesta trae números, también sirven.
    return typeof respuesta === 'string' && r.falta === 'cantidad' ? responder(r, respuesta, catalogo) ?? r : r;
  }
  if (item.falta === 'unidad') {
    const t = typeof respuesta === 'string' ? sinTildes(respuesta) : respuesta;
    const min = t === 'min' || /\bmin/.test(t);
    const seg = t === 'seg' || /\bseg/.test(t);
    if (!min && !seg) {
      const c = leerCantidades(numerosEnPalabras(String(t)));
      if (c.unidad === 'tiempo') return revisar({ ...item, valores: c.valores, unidad: 'tiempo' });
      return null;
    }
    return revisar({ ...item, valores: item.valores.map((v) => (min ? v * 60 : v)), unidad: 'tiempo' });
  }
  if (item.falta === 'cantidad' || item.falta === 'medida') {
    const c = leerCantidades(numerosEnPalabras(sinTildes(respuesta)));
    if (!c.valores.length) return null;
    let valores = c.series && c.valores.length <= 1 ? Array(c.series).fill(c.valores[0]) : c.valores;
    return revisar({ ...item, valores, unidad: c.unidad ?? (c.sinUnidad ? 'rep' : null), sinUnidad: c.sinUnidad, peso: c.peso ?? item.peso });
  }
  return item;
}

// Ítem completo → valores para el formulario/lista.
export function textoItem(item) {
  const v = item.valores;
  const f = (x) => (item.ej.medida === 'Tiempo' ? formatoTiempo(x) : `${x}`);
  const iguales = v.every((x) => x === v[0]);
  const cuerpo = v.length === 1 ? f(v[0]) : iguales ? `${v.length} × ${f(v[0])}` : v.map(f).join(' + ');
  return `${item.ej.nombre}: ${cuerpo}${item.ej.medida === 'Repeticiones' ? ' rep' : ''}${item.peso ? ` con ${item.peso} kg` : ''}`;
}
export { segundosAValor };

// ───── Preguntas sobre los datos ─────
const total = (t, ej) => (ej.medida === 'Tiempo' ? t?.seg ?? 0 : t?.rep ?? 0);
const fmt = (ej, n) => (ej.medida === 'Tiempo' ? formatoTiempo(n) : `${n}`);
function sumaRango(totales, ej, desde, hasta) {
  let s = 0;
  for (const [f, porEj] of Object.entries(totales)) if (f >= desde && f <= hasta) s += total(porEj[ej.id], ej);
  return s;
}

export function esPregunta(texto) {
  const t = sinTildes(texto).trim();
  return /\?/.test(texto) || /^(cuant|cuanto|como voy|como va|que hice|que entrene|mi racha|racha|cual|resumen)/.test(t);
}

// Responde preguntas fijas con los datos cargados. d: { totales, registros, ejercicios }.
export function responderPregunta(texto, d, hoy, catalogo = prepararCatalogo(d.ejercicios)) {
  const t = numerosEnPalabras(sinTildes(texto));
  const ayer = sumarDias(hoy, -1);
  if (/racha|como voy|como va/.test(t)) {
    const r = calcularRacha(d.totales, hoy);
    const p = progresoMinima(d.totales[hoy]);
    const faltan = p.items.filter((i) => !i.ok).map((i) => `${i.nombre.toLowerCase()} ${i.campo === 'seg' ? formatoTiempo(i.hecho) : i.hecho}/${i.campo === 'seg' ? formatoTiempo(i.meta) : i.meta}`);
    return `Racha de ${r.dias} ${r.dias === 1 ? 'día' : 'días'}. ${p.cumple ? 'Hoy la mínima ya está.' : `Para la mínima de hoy: ${faltan.join(', ')}.`}`;
  }
  const dia = /anteayer/.test(t) ? sumarDias(hoy, -2) : /ayer/.test(t) ? ayer : hoy;
  const hallado = buscarEjercicio(raices(t), catalogo);
  if (/que hice|que entrene|resumen/.test(t) && !hallado) {
    const g = detalleDia(d.registros.filter((r) => r.fecha === dia), d.ejercicios);
    const cuando = dia === hoy ? 'Hoy' : dia === ayer ? 'Ayer' : 'Anteayer';
    if (!g.length) return `${cuando} no hay nada cargado.`;
    return `${cuando}: ${g.map((x) => `${x.ejercicio?.nombre} ${fmt(x.ejercicio, x.ejercicio?.medida === 'Tiempo' ? x.seg : x.rep)}`).join(', ')}.`;
  }
  if (hallado) {
    const ej = hallado.opciones[0];
    const nom = hallado.opciones.length > 1 ? `${ej.nombre} (solo esa variante)` : ej.nombre;
    if (/semana/.test(t)) {
      const ini = inicioSemana(hoy);
      const pasada = /pasada|anterior/.test(t);
      const desde = pasada ? sumarDias(ini, -7) : ini;
      const hasta = pasada ? sumarDias(ini, -1) : hoy;
      const n = sumaRango(d.totales, ej, desde, hasta);
      const antes = sumaRango(d.totales, ej, sumarDias(desde, -7), sumarDias(desde, -1));
      return `${nom}: ${fmt(ej, n)} ${pasada ? 'la semana pasada' : 'esta semana'} (la anterior: ${fmt(ej, antes)}).`;
    }
    if (/mejor/.test(t)) {
      const mejor = Math.max(0, ...Object.values(d.totales).map((x) => x[ej.id]?.mejorSerie ?? 0));
      return ej.medida === 'Tiempo' ? `${nom} se mide en tiempo.` : `${nom}: tu mejor serie es ${mejor}.`;
    }
    const n = total(d.totales[dia]?.[ej.id], ej);
    const previo = total(d.totales[sumarDias(dia, -1)]?.[ej.id], ej);
    const cuando = dia === hoy ? 'hoy' : dia === ayer ? 'ayer' : 'anteayer';
    return `${nom}: ${fmt(ej, n)} ${cuando} (el día anterior: ${fmt(ej, previo)}).`;
  }
  return 'Te puedo contestar: "¿cómo va la racha?", "¿qué hice ayer?", "¿cuántas flexiones esta semana?" o "¿mejor serie de dominadas?".';
}

// Comparación corta tras cargar: "Dominadas: 21 en el día (ayer 18 · semana 60)".
export function comparar(item, d, fecha) {
  const ej = item.ej;
  const nuevo = item.valores.reduce((a, b) => a + b, 0);
  const enDia = total(d.totales[fecha]?.[ej.id], ej) + nuevo;
  const ayer = total(d.totales[sumarDias(fecha, -1)]?.[ej.id], ej);
  return `${ej.nombre}: ${fmt(ej, enDia)} en el día${ayer ? ` (día anterior ${fmt(ej, ayer)})` : ''}`;
}

export { MINIMA };

export const normalizarFrase = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();

// Junta los tramos que devuelve el reconocimiento. En iPhone un tramo puede repetir el anterior
// (entero o con otra puntuación): se queda con el más completo y no duplica.
export function unirResultados(results) {
  const partes = [];
  for (const x of results) {
    const t = (x[0]?.transcript ?? '').trim();
    const n = normalizarFrase(t);
    if (!n) continue;
    const prev = partes.length ? normalizarFrase(partes.at(-1)) : '';
    if (prev && n.includes(prev)) partes[partes.length - 1] = t;
    else if (prev && prev.includes(n)) continue;
    else if (partes.some((p) => normalizarFrase(p) === n)) continue;
    else partes.push(t);
  }
  return partes.join(' ');
}

