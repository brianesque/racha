// Lógica pura del timer: arma la secuencia de fases y lo que se precarga en Registrar al terminar.
// Fase: { tipo: 'previa'|'trabajo'|'reps'|'descanso', seg?, reps?, ejercicio?, serie?, series?, ronda?, rondas? }

// Modo Tiempo: trabajo / descanso / rondas, con cuenta previa opcional.
export function fasesIntervalos({ trabajo, descanso, rondas, previa = 0, ejercicio = null }) {
  const fases = [];
  if (previa > 0) fases.push({ tipo: 'previa', seg: previa });
  for (let i = 1; i <= rondas; i++) {
    fases.push({ tipo: 'trabajo', seg: trabajo, ronda: i, rondas, ejercicio });
    if (i < rondas && descanso > 0) fases.push({ tipo: 'descanso', seg: descanso, ronda: i, rondas });
  }
  return fases;
}

// Rutina por series: cada serie es una fase (con tiempo, o de repeticiones que se cierra con "Listo").
export function fasesRutina(pasos, ejercicios, previa = 0) {
  const fases = [];
  if (previa > 0) fases.push({ tipo: 'previa', seg: previa });
  const total = pasos.reduce((n, p) => n + p.series, 0);
  let hechas = 0;
  for (const p of pasos) {
    const ejercicio = ejercicios.find((e) => e.id === p.ejercicio_id) ?? null;
    for (let s = 1; s <= p.series; s++) {
      hechas += 1;
      const base = { ejercicio, serie: s, series: p.series, nota: p.nota ?? null };
      fases.push(p.tiempo_seg ? { ...base, tipo: 'trabajo', seg: p.tiempo_seg } : { ...base, tipo: 'reps', reps: p.repeticiones });
      if (hechas < total && p.descanso_seg > 0) fases.push({ tipo: 'descanso', seg: p.descanso_seg });
    }
  }
  return fases;
}

// De las fases completadas (índices), arma la precarga de Registrar agrupada por ejercicio.
// repsPorRonda: para un ejercicio de repeticiones hecho por tiempo (modo Tiempo), cuántas hiciste en cada ronda.
export function precargaDeFases(fases, completadas, repsPorRonda = null) {
  const grupos = new Map();
  fases.forEach((f, i) => {
    if (!completadas.has(i) || !f.ejercicio || (f.tipo !== 'trabajo' && f.tipo !== 'reps')) return;
    let fila;
    if (f.tipo === 'reps') fila = { repeticiones: f.reps, tiempo_seg: null };
    else if (f.ejercicio.medida === 'Repeticiones') {
      if (!(repsPorRonda > 0)) return;
      fila = { repeticiones: repsPorRonda, tiempo_seg: null };
    } else fila = { tiempo_seg: f.seg, repeticiones: null };
    if (!grupos.has(f.ejercicio.id)) grupos.set(f.ejercicio.id, []);
    grupos.get(f.ejercicio.id).push(fila);
  });
  return [...grupos.entries()].map(([ejercicio_id, filas]) => ({
    ejercicio_id,
    // La base acepta serie 1 a 4: con una sola carga o más de 4 queda sin número.
    filas: filas.map((f, i) => ({ ...f, serie: filas.length > 1 && filas.length <= 4 ? i + 1 : null, peso_extra_kg: 0 })),
  }));
}

// Circuito por rondas (ej. 5-10-15): cada ejercicio suma su cantidad × rondas completas.
// item: { ejercicio_id, repeticiones } o { ejercicio_id, tiempo_seg }
export function precargaDeCircuito(items, rondas) {
  if (rondas <= 0) return [];
  return items.filter((x) => x.ejercicio_id && (x.repeticiones > 0 || x.tiempo_seg > 0)).map((x) => ({
    ejercicio_id: x.ejercicio_id,
    filas: [{
      repeticiones: x.repeticiones > 0 ? x.repeticiones * rondas : null,
      tiempo_seg: x.repeticiones > 0 ? null : x.tiempo_seg * rondas,
      serie: null, peso_extra_kg: 0,
    }],
  }));
}

// Grupos musculares trabajados en una fecha y los de una rutina, para avisar si se repite con ayer.
export function gruposDeFecha(registros, ejercicios, fecha) {
  const ids = new Set(registros.filter((r) => r.fecha === fecha).map((r) => r.ejercicio_id));
  return new Set(ejercicios.filter((e) => ids.has(e.id) && e.grupo_muscular).map((e) => e.grupo_muscular));
}
export function gruposRepetidos(rutina, ejercicios, gruposAyer) {
  const propios = new Set((rutina.pasos ?? []).map((p) => ejercicios.find((e) => e.id === p.ejercicio_id)?.grupo_muscular).filter(Boolean));
  return [...propios].filter((g) => gruposAyer.has(g));
}

// Avanza por reloj: si pasó el fin de la fase (por ejemplo, con la app en segundo plano),
// salta a las siguientes con tiempo hasta alcanzar el presente. Una fase de repeticiones frena el avance.
export function avanzar(fases, i, finEn, ahora) {
  const hechas = [];
  while (finEn != null && ahora >= finEn) {
    hechas.push(i);
    i += 1;
    if (i >= fases.length) return { i, finEn: null, hechas, terminado: true };
    finEn = fases[i].seg ? finEn + fases[i].seg * 1000 : null;
  }
  return { i, finEn, hechas, terminado: false };
}

// Sonidos a agendar desde la fase i (que termina en finEn) hasta la próxima fase de repeticiones o el final.
// cuenta: 3-2-1 antes de cada cambio · mitad: tres toques ásperos a mitad del trabajo (desde 10 s)
// trabajo/descanso: al empezar cada una · fin: al terminar todo.
export function planSonidos(fases, i, finEn, { pitidos = true, mitad = true } = {}, ahora = 0) {
  const out = [];
  if (!pitidos) return out;
  let k = i;
  let fin = finEn;
  while (k < fases.length && fases[k].seg && fin != null) {
    const f = fases[k];
    for (const s of [3, 2, 1]) if (s < f.seg) out.push({ en: fin - s * 1000, sonido: 'cuenta' });
    if (mitad && f.tipo === 'trabajo' && f.seg >= 10) out.push({ en: fin - (f.seg * 1000) / 2, sonido: 'mitad' });
    const sig = fases[k + 1];
    out.push({ en: fin, sonido: !sig ? 'fin' : sig.tipo === 'descanso' ? 'descanso' : 'trabajo' });
    k += 1;
    fin = sig?.seg ? fin + sig.seg * 1000 : null;
  }
  return out.filter((x) => x.en >= ahora - 50).sort((a, b) => a.en - b.en);
}

// Sonidos del circuito con tiempo límite: mitad, 3-2-1 y fin.
export function planCircuito(inicioEn, limiteMs, { pitidos = true, mitad = true } = {}, ahora = 0) {
  if (!pitidos || !limiteMs) return [];
  const fin = inicioEn + limiteMs;
  const out = [3, 2, 1].map((s) => ({ en: fin - s * 1000, sonido: 'cuenta' }));
  if (mitad) out.push({ en: inicioEn + limiteMs / 2, sonido: 'mitad' });
  out.push({ en: fin, sonido: 'fin' });
  return out.filter((x) => x.en >= ahora - 50).sort((a, b) => a.en - b.en);
}
