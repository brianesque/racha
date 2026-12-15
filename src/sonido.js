// Pitidos, voz y pantalla encendida para el timer. Todo con detección: si el navegador no lo tiene, no hace nada.
// En iPhone el audio y la voz solo arrancan después de un toque: por eso prepararAudio() se llama desde "Empezar".

let ctx = null;

export function prepararAudio() {
  try {
    // Safari 17+: "playback" pide que suene aunque el iPhone esté en silencio. A verificar en el teléfono.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch { /* no disponible */ }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !ctx) ctx = new AC();
    if (ctx?.state === 'suspended') ctx.resume();
    pitar({ volumen: 0.0001, duracion: 0.01 }); // desbloquea el audio dentro del toque
  } catch { ctx = null; }
  try {
    if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  } catch { /* sin voz */ }
}

export function pitar({ frecuencia = 880, duracion = 0.15, volumen = 0.5 } = {}) {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = frecuencia;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(volumen, 0.0002), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + duracion + 0.05);
  } catch { /* nada */ }
}

export const pitidoCorto = () => pitar({ frecuencia: 880, duracion: 0.12 });
export const pitidoLargo = () => pitar({ frecuencia: 1320, duracion: 0.45 });

let vozEs = null;
function buscarVoz() {
  const voces = speechSynthesis.getVoices();
  vozEs = voces.find((v) => v.lang === 'es-AR') ?? voces.find((v) => v.lang?.startsWith('es')) ?? null;
}

export function decir(texto) {
  if (!('speechSynthesis' in window) || !texto) return;
  try {
    if (!vozEs) buscarVoz();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = vozEs?.lang ?? 'es-ES';
    if (vozEs) u.voice = vozEs;
    u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* sin voz */ }
}

export function callar() {
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* nada */ }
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
export const hayBloqueoPantalla = () => 'wakeLock' in navigator;
