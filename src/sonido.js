// Pitidos y pantalla encendida para el timer. Sin voz: en iPhone la voz cortaba el audio de la página.
// Los pitidos se agendan de antemano en el reloj del audio (no con temporizadores de JavaScript),
// así suenan a tiempo aunque la página se trabe y, si iOS lo permite, también en segundo plano.

let ctx = null;
let agendados = [];

export function prepararAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch { /* no disponible */ }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !ctx) ctx = new AC();
    despertar();
    // Un sonido mudo dentro del toque desbloquea el audio en iOS.
    tono(ctx.currentTime, 440, 0.02, 0.0001);
  } catch { ctx = null; }
}

function despertar() {
  try { if (ctx && ctx.state !== 'running') ctx.resume(); } catch { /* nada */ }
}

function tono(t, frecuencia, duracion, volumen = 0.6, forma = 'sine') {
  if (!ctx) return null;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = forma;
  o.frequency.value = frecuencia;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(volumen, 0.0002), t + 0.01);
  g.gain.setValueAtTime(Math.max(volumen, 0.0002), t + duracion * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duracion + 0.05);
  return o;
}

// Cada sonido es una lista de tonos [desfase, frecuencia, duración, forma].
const SONIDOS = {
  cuenta: [[0, 880, 0.13]],                                     // 3-2-1: corto y agudo
  trabajo: [[0, 1320, 0.5]],                                    // empieza el trabajo: largo y más agudo
  descanso: [[0, 660, 0.5]],                                    // empieza el descanso: largo y más grave
  mitad: [[0, 440, 0.12, 'triangle'], [0.18, 440, 0.12, 'triangle']], // mitad: doble, grave
  fin: [[0, 1320, 0.25], [0.35, 1320, 0.25], [0.7, 1760, 0.6]], // terminaste
  ronda: [[0, 990, 0.1]],
};

function sonarEn(t, nombre, lista) {
  for (const [d, f, dur, forma] of SONIDOS[nombre] ?? []) {
    const o = tono(t + d, f, dur, 0.6, forma);
    if (o && lista) lista.push(o);
  }
}

// plan: [{ en: hora en ms (Date.now), sonido }]. Reemplaza lo agendado antes.
export function agendar(plan) {
  cancelar();
  if (!ctx) return;
  despertar();
  const ahora = Date.now();
  const base = ctx.currentTime + 0.02;
  for (const x of plan) {
    const t = base + (x.en - ahora) / 1000;
    if (t < base - 0.05) continue;
    sonarEn(Math.max(t, base), x.sonido, agendados);
  }
}

export function cancelar() {
  for (const o of agendados) { try { o.stop(); } catch { /* ya sonó */ } }
  agendados = [];
}

export function sonar(nombre) {
  if (!ctx) return;
  despertar();
  sonarEn(ctx.currentTime + 0.02, nombre, null);
}

// Pantalla encendida mientras corre el timer (Wake Lock). Se pierde al salir de la app: se pide de nuevo al volver.
let bloqueo = null;
export async function mantenerPantalla(encendida) {
  try {
    if (encendida && 'wakeLock' in navigator) {
      if (!bloqueo || bloqueo.released) bloqueo = await navigator.wakeLock.request('screen');
    } else if (!encendida && bloqueo) {
      await bloqueo.release();
      bloqueo = null;
    }
  } catch { bloqueo = null; }
}
