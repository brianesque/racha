// Pitidos y pantalla encendida para el timer. Sin voz: en iPhone la voz cortaba el audio de la página.
// Sesión de audio "ambient": los pitidos se mezclan con la música en vez de cortarla.
// Contra: en iPhone, con el modo silencio activado, los pitidos no suenan.
// Los pitidos se agendan de antemano en el reloj del audio (no con temporizadores de JavaScript),
// así suenan a tiempo aunque la página se trabe y, si iOS lo permite, también en segundo plano.

let ctx = null;
let agendados = [];
let canal = null; // todo lo agendado pasa por acá: al cancelar se desconecta y no suena nada más

export function prepararAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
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

function tono(t, frecuencia, duracion, volumen = 0.8, forma = 'sine', destino = null) {
  if (!ctx) return null;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = forma;
  o.frequency.value = frecuencia;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(volumen, 0.0002), t + 0.01);
  g.gain.setValueAtTime(Math.max(volumen, 0.0002), t + duracion * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
  o.connect(g).connect(destino ?? ctx.destination);
  o.start(t);
  o.stop(t + duracion + 0.05);
  return o;
}

// Cada sonido es una lista de tonos [desfase, frecuencia, duración, forma].
const SONIDOS = {
  cuenta: [[0, 880, 0.13]],                                     // 3-2-1: corto y agudo
  trabajo: [[0, 1320, 0.5]],                                    // empieza el trabajo: largo y más agudo
  descanso: [[0, 660, 0.5]],                                    // empieza el descanso: largo y más grave
  // mitad: tres toques rápidos de timbre áspero (onda cuadrada), distinto a todo lo demás
  mitad: [[0, 1046, 0.09, 'square', 0.35], [0.14, 1046, 0.09, 'square', 0.35], [0.28, 1046, 0.09, 'square', 0.35]],
  fin: [[0, 1320, 0.25], [0.35, 1320, 0.25], [0.7, 1760, 0.6]], // terminaste
  ronda: [[0, 990, 0.1]],
};

function sonarEn(t, nombre, lista, destino = null) {
  for (const [d, f, dur, forma, vol = 0.8] of SONIDOS[nombre] ?? []) {
    const o = tono(t + d, f, dur, vol, forma, destino);
    if (o && lista) lista.push(o);
  }
}

// plan: [{ en: hora en ms (Date.now), sonido }]. Reemplaza lo agendado antes.
export function agendar(plan) {
  cancelar();
  if (!ctx) return;
  despertar();
  canal = ctx.createGain();
  canal.connect(ctx.destination);
  const ahora = Date.now();
  const base = ctx.currentTime + 0.02;
  for (const x of plan) {
    const t = base + (x.en - ahora) / 1000;
    if (t < base - 0.05) continue;
    sonarEn(Math.max(t, base), x.sonido, agendados, canal);
  }
}

export function cancelar() {
  if (canal) { try { canal.gain.value = 0; canal.disconnect(); } catch { /* ya estaba */ } canal = null; }
  for (const o of agendados) { try { o.stop(); o.disconnect(); } catch { /* ya sonó */ } }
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
