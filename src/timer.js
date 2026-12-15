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
export function precargaDeFases(fases, completadas) {
  const grupos = new Map();
  fases.forEach((f, i) => {
    if (!completadas.has(i) || !f.ejercicio || (f.tipo !== 'trabajo' && f.tipo !== 'reps')) return;
    if (!grupos.has(f.ejercicio.id)) grupos.set(f.ejercicio.id, []);
    grupos.get(f.ejercicio.id).push(f.tipo === 'trabajo' ? { tiempo_seg: f.seg, repeticiones: null } : { repeticiones: f.reps, tiempo_seg: null });
  });
  return [...grupos.entries()].map(([ejercicio_id, filas]) => ({
    ejercicio_id,
    // La base acepta serie 1 a 4: con una sola carga o más de 4 queda sin número.
    filas: filas.map((f, i) => ({ ...f, serie: filas.length > 1 && filas.length <= 4 ? i + 1 : null, peso_extra_kg: 0 })),
  }));
}

// Circuito por rondas (ej. 5-10-15): cada ejercicio suma repeticiones × rondas completas.
export function precargaDeCircuito(items, rondas) {
  if (rondas <= 0) return [];
  return items.filter((x) => x.ejercicio_id && x.repeticiones > 0).map((x) => ({
    ejercicio_id: x.ejercicio_id,
    filas: [{ repeticiones: x.repeticiones * rondas, tiempo_seg: null, serie: null, peso_extra_kg: 0 }],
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

// Cuándo pitar dentro de una fase con tiempo (en segundos restantes, enteros).
export function pitidosDeFase(fase, { mitad = true } = {}) {
  if (!fase.seg) return [];
  const marcas = [3, 2, 1].filter((s) => s < fase.seg);
  if (mitad && fase.tipo === 'trabajo' && fase.seg >= 20) marcas.push(Math.floor(fase.seg / 2));
  return [...new Set(marcas)];
}
