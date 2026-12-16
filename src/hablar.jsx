// "Contá lo que hiciste": campo para dictar (micrófono del teclado o el botón propio si el iPhone lo deja)
// y una charla guiada: lo entendido va a la lista "Por guardar"; lo que falta se pregunta.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icono } from './ui.jsx';
import { filasDeCarga, formatoTiempo } from './logic.js';
import { comparar, esPregunta, interpretar, pregunta, prepararCatalogo, responder, responderPregunta, textoItem } from './voz.js';

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

// Ítem completo → elemento de la lista "Por guardar" (mismo formato que el formulario).
export function pendienteDeItem(item, fecha) {
  const filas = [];
  for (const v of item.valores) {
    const r = filasDeCarga({ fecha, ejercicio: item.ej, series: 1, valor: String(v), peso: item.peso ?? '' });
    if (r.error) return { error: `${item.ej.nombre}: ${r.error}` };
    filas.push(r.filas[0]);
  }
  filas.forEach((f, i) => { f.serie = filas.length > 1 && filas.length <= 4 ? i + 1 : null; });
  const v0 = item.valores[0];
  return {
    clave: Math.random(), ej: item.ej, series: filas.length,
    valor: item.ej.medida === 'Tiempo' ? formatoTiempo(v0) : String(v0), peso: item.peso ? String(item.peso) : '', filas,
  };
}

export function Dictado({ d, fecha, hoy, editar, onAgregar, onFecha, autofoco }) {
  const catalogo = useMemo(() => prepararCatalogo(d.ejercicios), [d.ejercicios]);
  const [texto, setTexto] = useState('');
  const [charla, setCharla] = useState([]); // { quien: 'vos'|'app', texto }
  const [cola, setCola] = useState([]); // ítems con algo por preguntar
  const [escuchando, setEscuchando] = useState(false);
  const vozPropia = !!SR;
  const campo = useRef(null);
  const rec = useRef(null);
  useEffect(() => { if (autofoco) campo.current?.focus(); }, []);
  useEffect(() => () => rec.current?.abort?.(), []);
  const caja = useRef(null);
  useEffect(() => { if (caja.current) caja.current.scrollTop = caja.current.scrollHeight; }, [charla]);

  const decir = (lineas) => setCharla((c) => [...c, ...lineas].slice(-8));

  // Agrega a la lista lo completo y devuelve las líneas de respuesta.
  function cargar(completos) {
    const pend = [];
    const ok = [];
    const errores = [];
    for (const it of completos) {
      const p = pendienteDeItem(it, fecha);
      if (p.error) errores.push(p.error); else { pend.push(p); ok.push(it); }
    }
    if (pend.length) onAgregar(pend);
    // Comparación con el día anterior y la semana, solo si hay algo con qué comparar.
    const comparaciones = ok.map((it) => comparar(it, d, fecha)).filter((l) => l.includes('('));
    return [...(ok.length ? [`Anoté ${ok.map(textoItem).join('; ')}.`] : []), ...comparaciones, ...errores];
  }

  function procesar(entrada, botonValor) {
    const t = (entrada ?? '').trim();
    if (!t && botonValor == null) return;
    const salida = [];
    let nuevaCola = [...cola];
    if (botonValor == null) decir([{ quien: 'vos', texto: t }]);

    // 1) Si hay una pregunta abierta, primero se toma como respuesta.
    if (nuevaCola.length) {
      const r = responder(nuevaCola[0], botonValor ?? t, catalogo);
      if (r) {
        nuevaCola = r.falta ? [r, ...nuevaCola.slice(1)] : nuevaCola.slice(1);
        if (!r.falta) salida.push(...cargar([r]));
        terminar(salida, nuevaCola);
        return;
      }
      if (botonValor != null) return;
    }
    // 2) Pregunta sobre los datos.
    if (esPregunta(t)) { terminar([responderPregunta(t, d, hoy, catalogo)], nuevaCola); return; }
    // 3) Carga nueva.
    const r = interpretar(t, d.ejercicios, catalogo);
    if (r.fecha && !editar && onFecha) salida.push(onFecha(r.fecha));
    const completos = r.items.filter((i) => !i.falta);
    salida.push(...cargar(completos));
    nuevaCola = [...nuevaCola, ...r.items.filter((i) => i.falta)];
    if (cola.length && !r.items.length) salida.push('No entendí la respuesta.');
    else if (r.noEntendido.length) salida.push(`No entendí: «${r.noEntendido.join('», «')}». Decilo con el nombre del ejercicio y el número.`);
    else if (!r.items.length) salida.push('No encontré ejercicios ni números. Probá: "3 series de 8 chin-ups y 1 minuto de plancha".');
    terminar(salida, nuevaCola);
  }

  function terminar(salida, nuevaCola) {
    const q = nuevaCola[0] ? pregunta(nuevaCola[0]) : null;
    decir([...salida.filter(Boolean), ...(q ? [q.texto] : [])].map((x) => ({ quien: 'app', texto: x })));
    setCola(nuevaCola);
    setTexto('');
  }

  function enviar(e) { e.preventDefault(); procesar(texto); }

  // Botón propio de voz: en apps de inicio de iPhone puede no estar permitido; si falla, se oculta.
  // Escucha seguido aunque hagas pausas; corta solo tras unos segundos de silencio o al tocar de nuevo.
  function escuchar() {
    if (escuchando) { rec.current?.stop(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* nada */ }
    const r = new SR();
    rec.current = r;
    r.lang = 'es-AR';
    r.interimResults = true;
    r.continuous = true;
    let final = '';
    let silencio = setTimeout(() => r.stop(), 8000);
    r.onresult = (ev) => {
      // iPhone a veces repite el tramo anterior dentro del siguiente: se queda el más largo.
      const partes = [];
      for (const x of ev.results) {
        const t = x[0].transcript.trim();
        if (!t) continue;
        if (partes.length && t.toLowerCase().startsWith(partes.at(-1).toLowerCase())) partes[partes.length - 1] = t;
        else partes.push(t);
      }
      final = partes.join(' ');
      setTexto(final);
      clearTimeout(silencio);
      silencio = setTimeout(() => r.stop(), 3500);
    };
    r.onerror = (ev) => {
      if (ev.error === 'aborted' || ev.error === 'no-speech') return;
      const motivo = ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
        ? 'No hay permiso para el micrófono. Revisalo en Ajustes del iPhone o usá el micrófono del teclado.'
        : `El micrófono falló (${ev.error}). Probá de nuevo o usá el del teclado.`;
      decir([{ quien: 'app', texto: motivo }]);
    };
    r.onend = () => { clearTimeout(silencio); setEscuchando(false); rec.current = null; if (final.trim()) procesar(final); };
    try { r.start(); setEscuchando(true); }
    catch (err) { clearTimeout(silencio); decir([{ quien: 'app', texto: `El micrófono no arrancó (${err.message}).` }]); }
  }

  const q = cola[0] ? pregunta(cola[0]) : null;

  return (
    <section class="tarjeta dictado" aria-label="Contá lo que hiciste">
      {charla.length > 0 && (
        <div class="charla" aria-live="polite" ref={caja}>
          {charla.map((m, i) => <p key={i} class={`burbuja de-${m.quien}`}>{m.texto}</p>)}
        </div>
      )}
      {q?.opciones.length > 0 && (
        <div class="chips" role="group" aria-label="Respuestas">
          {q.opciones.map((o) => <button type="button" key={o.valor} class="chip" onClick={() => { decir([{ quien: 'vos', texto: o.texto }]); procesar('', o.valor); }}>{o.texto}</button>)}
        </div>
      )}
      <form class="fila-dictado" onSubmit={enviar}>
        <textarea ref={campo} rows={2} value={texto} onInput={(e) => setTexto(e.currentTarget.value)}
          placeholder={q ? 'Respondé acá…' : 'Contá lo que hiciste'}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); procesar(texto); } }} />
        {vozPropia && (
          <button type="button" class={`icono mic ${escuchando ? 'activo' : ''}`} aria-label={escuchando ? 'Dejar de escuchar' : 'Hablar'} onClick={escuchar}>
            <Icono nombre="mic" size={22} />
          </button>
        )}
        <button class="btn primario" disabled={!texto.trim()}>Listo</button>
      </form>
      {!charla.length && <p class="nota">Ej.: “30 flexiones, 3 series de 8 dominadas, 2 minutos de plancha”</p>}
    </section>
  );
}
