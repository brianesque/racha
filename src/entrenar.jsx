import { useEffect, useRef, useState } from 'preact/hooks';
import { Chips, Icono, Segmentado } from './ui.jsx';
import { SelectorEjercicio } from './pantallas.jsx';
import { formatoTiempo, hoyISO, parseTiempo, sumarDias, tipoProgramado } from './logic.js';
import { avanzar, fasesIntervalos, fasesRutina, gruposDeFecha, gruposRepetidos, planCircuito, planSonidos, precargaDeCircuito, precargaDeFases } from './timer.js';
import { agendar, cancelar, mantenerPantalla, prepararAudio, sonar } from './sonido.js';

const ir = (ruta) => { location.hash = `#/${ruta}`; };
export const NOTA_HOMBRO = 'Hombro: si duele, cortá ese ejercicio y seguí con el resto.';

// Opciones del timer guardadas en el teléfono: la próxima vez arranca con lo último que usaste.
const CLAVE_OPCIONES = 'racha-timer';
function leerOpciones() {
  const base = { modo: 'Tiempo', ejercicioId: 0, trabajo: 60, descanso: 30, rondas: 3, previa: 10, pitidos: true, mitad: true, circuito: [], minutos: 15, duracion: 300, libre: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(CLAVE_OPCIONES) ?? '{}') }; } catch { return base; }
}
function guardarOpciones(o) { try { localStorage.setItem(CLAVE_OPCIONES, JSON.stringify(o)); } catch { /* sin almacenamiento */ } }

// Lo que hiciste pasa a Registrar como "por guardar"; ahí se revisa y se guarda.
function irARegistrar(items, nivel) {
  try { sessionStorage.setItem('racha-precarga', JSON.stringify({ items, tipo: 'Entrenamiento', nivel: nivel ?? 'Completa' })); } catch { /* nada */ }
  ir('registrar');
}

const nombreEj = (d, id) => d.ejercicios.find((e) => e.id === id)?.nombre ?? '';
const textoPaso = (d, p) => {
  const e = d.ejercicios.find((x) => x.id === p.ejercicio_id);
  const valor = p.tiempo_seg ? formatoTiempo(p.tiempo_seg) : `${p.repeticiones} rep`;
  return `${e?.nombre ?? '?'} · ${p.series > 1 ? `${p.series} × ` : ''}${valor}`;
};
const valorItem = (x) => (x.tiempo_seg ? formatoTiempo(x.tiempo_seg) : `${x.repeticiones}`);

// Número con − y + que también se puede escribir a mano. vacio: texto cuando vale 0 (p. ej. "sin límite").
function NumeroEditable({ etiqueta, valor, min, max, onCambio, unidad = '', vacio = '' }) {
  const [texto, setTexto] = useState(valor || !vacio ? String(valor) : '');
  useEffect(() => setTexto(valor || !vacio ? String(valor) : ''), [valor]);
  const fijar = (v) => onCambio(Math.min(max, Math.max(min, v)));
  return (
    <div class="numero-editable">
      <span class="mini">{etiqueta}</span>
      <div class="caja-numero">
        <button type="button" aria-label={`Menos ${etiqueta.toLowerCase()}`} disabled={valor <= min} onClick={() => fijar(valor - 1)}><Icono nombre="menos" /></button>
        <input aria-label={etiqueta} inputMode="numeric" placeholder={vacio} value={texto}
          onInput={(e) => setTexto(e.currentTarget.value.replace(/\D/g, ''))}
          onBlur={() => { const n = texto === '' ? min : Number(texto); if (Number.isFinite(n)) fijar(n); setTexto(valor || !vacio ? String(valor) : ''); }} />
        <span class="unidad">{unidad}</span>
        <button type="button" aria-label={`Más ${etiqueta.toLowerCase()}`} disabled={valor >= max} onClick={() => fijar(valor + 1)}><Icono nombre="mas" /></button>
      </div>
    </div>
  );
}

// ───────────── Pantalla Entrenar ─────────────
export function Entrenar({ d, params }) {
  const rutina = params?.rutina ? d.rutinas.find((r) => String(r.id) === params.rutina) : null;
  const [op, setOp] = useState(leerOpciones);
  const cambiar = (c) => setOp((o) => { const n = { ...o, ...c }; guardarOpciones(n); return n; });

  if (params?.rutina && !rutina) return <p class="sub">No encontré esa rutina. <a href="#/rutinas">Ver rutinas</a></p>;
  if (rutina?.tipo === 'circuito') return <Circuito d={d} op={op} cambiar={cambiar} rutina={rutina} />;
  if (rutina) return <RutinaSeries d={d} op={op} cambiar={cambiar} rutina={rutina} />;

  return (
    <>
      <div class="segmentado" role="group" aria-label="Modo">
        {['Tiempo', 'Rondas', 'Cronómetro'].map((m) => (
          <button type="button" key={m} class={op.modo === m ? 'activo' : ''} aria-pressed={op.modo === m} onClick={() => cambiar({ modo: m })}>{m}</button>
        ))}
      </div>
      {op.modo === 'Rondas' ? <Circuito d={d} op={op} cambiar={cambiar} />
        : op.modo === 'Cronómetro' ? <Cronometro op={op} cambiar={cambiar} />
        : <Intervalos d={d} op={op} cambiar={cambiar} />}
    </>
  );
}

// Interruptores: pitidos, aviso a mitad y cuenta previa.
function Opciones({ op, cambiar, conPrevia = true, textoPitidos = 'Pitidos', nota = '3-2-1 antes de cada cambio · pitido largo al empezar · tres toques ásperos a mitad del trabajo.' }) {
  const interruptor = (clave, texto) => (
    <button type="button" class={`chip ${op[clave] ? 'activo-verde' : ''}`} aria-pressed={!!op[clave]} onClick={() => cambiar({ [clave]: !op[clave] })}>
      {op[clave] && <Icono nombre="ok" size={16} />} {texto}
    </button>
  );
  return (
    <section class="tarjeta">
      <p class="rotulo">Avisos</p>
      <div class="chips">{interruptor('pitidos', textoPitidos)}{interruptor('mitad', 'Aviso a mitad')}</div>
      <p class="nota">{nota}</p>
      {conPrevia && (
        <>
          <p class="rotulo">Cuenta previa</p>
          <Chips etiqueta="Cuenta previa" opciones={[{ valor: 0, texto: 'Sin cuenta' }, { valor: 5, texto: '5 s' }, { valor: 10, texto: '10 s' }]} valor={op.previa} onCambio={(v) => cambiar({ previa: v })} />
        </>
      )}
    </section>
  );
}

// Campo m:ss que se guarda al salir del campo.
function CampoTiempo({ etiqueta, valor, onCambio }) {
  const [texto, setTexto] = useState(formatoTiempo(valor));
  useEffect(() => setTexto(formatoTiempo(valor)), [valor]);
  return (
    <label class="crece">{etiqueta}
      <input inputMode="numeric" value={texto} onInput={(e) => setTexto(e.currentTarget.value)}
        onBlur={() => { const s = parseTiempo(texto); if (s != null && s >= 0 && s <= 3600) onCambio(s); else setTexto(formatoTiempo(valor)); }} />
    </label>
  );
}

// ───────────── Modo Tiempo ─────────────
function Intervalos({ d, op, cambiar }) {
  const [sesion, setSesion] = useState(null);
  const [fin, setFin] = useState(null);
  const ejercicio = d.ejercicios.find((e) => e.id === op.ejercicioId) ?? null;

  if (fin) return <Final fases={fin.fases} completadas={fin.completadas} ejercicio={ejercicio} onOtra={() => setFin(null)} />;
  if (sesion) {
    return <Reproductor fases={sesion.fases} op={op} titulo={ejercicio?.nombre ?? 'Intervalos'}
      onTerminar={(completadas) => { setSesion(null); setFin({ fases: sesion.fases, completadas }); }} />;
  }

  function empezar() {
    if (op.trabajo <= 0) return;
    prepararAudio();
    setSesion({ fases: fasesIntervalos({ trabajo: op.trabajo, descanso: op.descanso, rondas: op.rondas, previa: op.previa, ejercicio }) });
  }

  return (
    <>
      <section class="tarjeta form">
        <SelectorEjercicio etiqueta="Ejercicio (opcional)" opcional ejercicios={d.ejercicios} valor={op.ejercicioId} onCambio={(id) => cambiar({ ejercicioId: id })} />
        <div class="fila">
          <CampoTiempo etiqueta="Trabajo (m:ss)" valor={op.trabajo} onCambio={(v) => cambiar({ trabajo: v })} />
          <CampoTiempo etiqueta="Descanso (m:ss)" valor={op.descanso} onCambio={(v) => cambiar({ descanso: v })} />
        </div>
        <NumeroEditable etiqueta="Rondas" valor={op.rondas} min={1} max={50} onCambio={(v) => cambiar({ rondas: v })} />
        <p class="sub">Total: {formatoTiempo(op.trabajo * op.rondas + op.descanso * (op.rondas - 1) + op.previa)}</p>
      </section>
      <Opciones op={op} cambiar={cambiar} />
      <button class="btn primario ancho grande-btn" onClick={empezar}>Empezar</button>
      <a class="enlace centro-self" href="#/registrar">Cargar sin cronómetro <Icono nombre="flecha" size={16} /></a>
    </>
  );
}

// ───────────── Cronómetro simple ─────────────
// Una sola cuenta regresiva, sin rondas. Pitidos opcionales al terminar (con 3-2-1) y a mitad.
function Cronometro({ op, cambiar }) {
  const [fases, setFases] = useState(null);
  const [fin, setFin] = useState(null);
  const [libre, setLibre] = useState(null); // en marcha el cronómetro libre

  if (fin?.libre) {
    return (
      <section class="tarjeta final">
        <h2>¡Listo!</h2>
        <p class="sub">Tiempo: {formatoTiempo(fin.seg)}.</p>
        <button class="btn primario ancho" onClick={() => ir('registrar')}>Cargar lo que hice</button>
        <button class="btn ancho" onClick={() => setFin(null)}>Otra vez</button>
      </section>
    );
  }
  if (libre) return <CronometroLibre previa={op.previa} onTerminar={(seg) => { setLibre(null); setFin({ libre: true, seg }); }} />;

  if (fin) {
    return (
      <section class="tarjeta final">
        <h2>{fin.completo ? '¡Listo!' : 'Cortaste antes'}</h2>
        <p class="sub">{fin.completo ? `Cumpliste ${formatoTiempo(fin.seg)}.` : `Era de ${formatoTiempo(fin.seg)}.`}</p>
        <button class="btn primario ancho" onClick={() => ir('registrar')}>Cargar lo que hice</button>
        <button class="btn ancho" onClick={() => setFin(null)}>Otra vez</button>
      </section>
    );
  }
  if (fases) {
    return <Reproductor fases={fases} op={op} titulo="Cronómetro"
      onTerminar={(hechas) => { setFases(null); setFin({ completo: hechas.has(fases.length - 1), seg: op.duracion }); }} />;
  }

  function empezar() {
    if (!(op.duracion > 0)) return;
    prepararAudio();
    const previa = op.previa > 0 ? [{ tipo: 'previa', seg: op.previa }] : [];
    setFases([...previa, { tipo: 'trabajo', seg: op.duracion, nombre: 'Cronómetro', rotulo: 'EN MARCHA' }]);
  }

  return (
    <>
      <section class="tarjeta form">
        <Segmentado etiqueta="Tipo de cronómetro" opciones={[{ valor: false, texto: 'Con tiempo' }, { valor: true, texto: 'Libre' }]} valor={!!op.libre} onCambio={(v) => cambiar({ libre: v })} />
        {op.libre
          ? <p class="sub">Cuenta hacia arriba hasta que toques Terminar.</p>
          : <CampoTiempo etiqueta="Duración (m:ss)" valor={op.duracion} onCambio={(v) => cambiar({ duracion: v })} />}
      </section>
      {op.libre ? (
        <section class="tarjeta">
          <p class="rotulo">Cuenta previa</p>
          <Chips etiqueta="Cuenta previa" opciones={[{ valor: 0, texto: 'Sin cuenta' }, { valor: 5, texto: '5 s' }, { valor: 10, texto: '10 s' }]} valor={op.previa} onCambio={(v) => cambiar({ previa: v })} />
        </section>
      ) : <Opciones op={op} cambiar={cambiar} textoPitidos="Pitido al terminar" nota="Al terminar: 3-2-1 y pitido final · a mitad: tres toques ásperos." />}
      {op.libre
        ? <button class="btn primario ancho grande-btn" onClick={() => { prepararAudio(); setLibre(true); }}>Empezar</button>
        : <button class="btn primario ancho grande-btn" disabled={!(op.duracion > 0)} onClick={empezar}>Empezar</button>}
    </>
  );
}

// Cronómetro libre: cuenta hacia arriba por reloj (sigue si salís de la app), con pausa y Terminar.
function CronometroLibre({ previa, onTerminar }) {
  const [, setTick] = useState(0);
  const est = useRef(null);
  if (!est.current) est.current = { arranca: Date.now() + previa * 1000, acumulado: 0, pausa: null, sono: false };
  const e = est.current;
  useEffect(() => {
    mantenerPantalla(true);
    const t = setInterval(() => {
      if (!e.sono && e.pausa == null && Date.now() >= e.arranca) { e.sono = true; sonar('trabajo'); }
      setTick((x) => x + 1);
    }, 200);
    return () => { clearInterval(t); cancelar(); mantenerPantalla(false); };
  }, []);
  const ahora = Date.now();
  const enPrevia = e.pausa == null && ahora < e.arranca;
  const ms = e.pausa != null ? e.acumulado : e.acumulado + Math.max(0, ahora - e.arranca);
  const pausar = () => { e.acumulado = ms; e.pausa = ahora; setTick((x) => x + 1); };
  const seguir = () => { e.arranca = Date.now(); e.pausa = null; setTick((x) => x + 1); };
  const reiniciar = () => { e.acumulado = 0; e.arranca = Date.now(); e.pausa = e.pausa != null ? Date.now() : null; setTick((x) => x + 1); };
  return (
    <div class="reproductor">
      <p class="sub centro">Cronómetro libre</p>
      <span class={`pastilla ${enPrevia ? 'previa' : 'trabajo'}`}>{enPrevia ? 'PREPARATE' : e.pausa != null ? 'EN PAUSA' : 'EN MARCHA'}</span>
      <div class="anillo">
        <svg width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
          <circle cx="120" cy="120" r={RADIO} fill="none" stroke="#E0DACB" stroke-width="14" />
          {!enPrevia && <circle cx="120" cy="120" r={RADIO} fill="none" class="arco trabajo" stroke-width="14" stroke-linecap="round"
            stroke-dasharray={CIRC} stroke-dashoffset={CIRC * (1 - (ms / 60000) % 1)} transform="rotate(-90 120 120)" />}
        </svg>
        <div class="anillo-centro">
          <span class="numero-fase" aria-live="off">{enPrevia ? Math.ceil((e.arranca - ahora) / 1000) : formatoTiempo(Math.floor(ms / 1000))}</span>
          <span class="sub">{enPrevia ? 'arrancamos' : 'la vuelta marca cada minuto'}</span>
        </div>
      </div>
      <div class="controles">
        <button class="redondo" aria-label="Volver a cero" onClick={reiniciar}><Icono nombre="actualizar" /></button>
        {e.pausa != null
          ? <button class="redondo principal" aria-label="Seguir" onClick={seguir}><Icono nombre="play" size={30} /></button>
          : <button class="redondo principal" aria-label="Pausar" disabled={enPrevia} onClick={pausar}><Icono nombre="pausa" size={30} /></button>}
      </div>
      <button class="btn secundario" onClick={() => onTerminar(Math.floor(ms / 1000))}>Terminar</button>
    </div>
  );
}

// ───────────── Rutina por series ─────────────
function RutinaSeries({ d, op, cambiar, rutina }) {
  const [sesion, setSesion] = useState(null);
  const [fin, setFin] = useState(null);
  const ayer = gruposDeFecha(d.registros, d.ejercicios, sumarDias(hoyISO(), -1));
  const repetidos = gruposRepetidos(rutina, d.ejercicios, ayer);

  if (fin) return <Final fases={fin.fases} completadas={fin.completadas} nivel={rutina.nivel} onOtra={() => setFin(null)} />;
  if (sesion) {
    return <Reproductor fases={sesion.fases} op={op} titulo={rutina.nombre} nota={NOTA_HOMBRO}
      onTerminar={(completadas) => { setSesion(null); setFin({ fases: sesion.fases, completadas }); }} />;
  }

  return (
    <>
      <section class="tarjeta">
        <div class="titulo-tarjeta"><h2>{rutina.nombre}</h2>{rutina.lugar && <span class="insignia">{rutina.lugar}</span>}</div>
        {rutina.descripcion && <p class="sub">{rutina.descripcion}</p>}
        {rutina.minutos && <p class="sub">Unos {rutina.minutos} minutos.</p>}
        <ol class="lista-armada">
          {rutina.pasos.map((p) => (
            <li key={p.id}>
              <span class="crece">{textoPaso(d, p)}
                {p.descanso_seg > 0 && <small class="series">descanso {formatoTiempo(p.descanso_seg)}</small>}
                {p.nota && <small class="series">{p.nota}</small>}
              </span>
            </li>
          ))}
        </ol>
        <p class="nota-hombro">{NOTA_HOMBRO}</p>
        {repetidos.length > 0 && <p class="aviso-suave">Ayer ya trabajaste {repetidos.join(', ').toLowerCase()}. Si podés, elegí otra.</p>}
      </section>
      <Opciones op={op} cambiar={cambiar} />
      <button class="btn primario ancho grande-btn" onClick={() => { prepararAudio(); setSesion({ fases: fasesRutina(rutina.pasos, d.ejercicios, op.previa) }); }}>Empezar</button>
      <a class="enlace centro-self" href="#/rutinas">Cambiar rutina <Icono nombre="flecha" size={16} /></a>
    </>
  );
}

// ───────────── Reproductor de fases ─────────────
// Corre por reloj: si salís de la app sigue avanzando y al volver se pone al día.
const RADIO = 104;
const CIRC = 2 * Math.PI * RADIO;
const ROTULOS = { previa: 'PREPARATE', trabajo: 'TRABAJO', reps: 'TRABAJO', descanso: 'DESCANSO' };

function describir(f) {
  if (!f) return 'terminás';
  if (f.tipo === 'descanso') return `descanso de ${formatoTiempo(f.seg)}`;
  const nombre = f.ejercicio?.nombre ?? 'trabajo';
  return f.tipo === 'reps' ? `${nombre}, ${f.reps} rep` : `${nombre}, ${formatoTiempo(f.seg)}`;
}

function Reproductor({ fases, op, titulo, nota, onTerminar }) {
  const [, setTick] = useState(0);
  const est = useRef(null);
  if (!est.current) {
    est.current = { i: 0, finEn: fases[0].seg ? Date.now() + fases[0].seg * 1000 : null, pausa: null, hechas: new Set(), terminado: false };
  }
  const e = est.current;
  const refrescar = () => setTick((t) => t + 1);
  const programar = () => agendar(e.pausa != null ? [] : planSonidos(fases, e.i, e.finEn, op, Date.now()));

  // como: 'mano' (Terminar acá: corta todo), 'saltando' (se saltó el último paso: corta y suena el fin),
  // 'reloj' (terminó solo: el pitido de fin ya estaba agendado y se deja sonar).
  function cerrar(como) {
    e.terminado = true;
    if (como !== 'reloj') cancelar();
    if (como === 'saltando' && op.pitidos) sonar('fin');
    onTerminar(new Set(e.hechas));
  }
  function irA(k) {
    if (k >= fases.length) { cerrar('saltando'); return; }
    e.i = k;
    e.pausa = null;
    e.finEn = fases[k].seg ? Date.now() + fases[k].seg * 1000 : null;
    if (op.pitidos && fases[k].tipo !== 'previa') sonar(fases[k].tipo === 'descanso' ? 'descanso' : 'trabajo');
    programar();
    refrescar();
  }
  function ponerseAlDia() {
    if (e.pausa != null || e.terminado) return;
    const r = avanzar(fases, e.i, e.finEn, Date.now());
    r.hechas.forEach((h) => e.hechas.add(h));
    e.i = r.i;
    e.finEn = r.finEn;
    if (r.terminado) { e.finReloj = true; cerrar('reloj'); return; } // el pitido de fin ya estaba agendado
    refrescar();
  }

  useEffect(() => {
    mantenerPantalla(true);
    if (op.pitidos && fases[0].tipo !== 'previa') sonar('trabajo');
    programar();
    const t = setInterval(ponerseAlDia, 200);
    const vis = () => {
      if (document.visibilityState !== 'visible') return;
      ponerseAlDia();
      if (!e.terminado) { programar(); mantenerPantalla(true); }
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      // Salvo que haya terminado solo (y el fin esté sonando), al salir de la pantalla no queda nada agendado.
      if (!e.terminado || e.finReloj !== true) cancelar();
      mantenerPantalla(false);
    };
  }, []);

  function pausar() {
    if (e.pausa != null || e.finEn == null) return;
    e.pausa = Math.max(0, e.finEn - Date.now());
    cancelar();
    refrescar();
  }
  function seguir() {
    e.finEn = Date.now() + e.pausa;
    e.pausa = null;
    programar();
    refrescar();
  }

  const fase = fases[e.i];
  if (!fase) return null;
  const seg = fase.seg ?? 0;
  const restante = e.pausa ?? Math.max(0, (e.finEn ?? 0) - Date.now());
  const fraccion = seg ? Math.min(1, Math.max(0, restante / (seg * 1000))) : 1;
  const ronda = fase.ronda ? `Ronda ${fase.ronda} de ${fase.rondas}` : fase.series ? `Serie ${fase.serie} de ${fase.series}` : '';
  const pausado = e.pausa != null;

  return (
    <div class="reproductor">
      <p class="sub centro">{titulo}{fases.length > 1 ? ` · paso ${e.i + 1} de ${fases.length}` : ''}</p>
      <span class={`pastilla ${fase.tipo}`}>{fase.rotulo ?? ROTULOS[fase.tipo]}</span>
      <h2 class="nombre-fase">{fase.nombre ?? (fase.tipo === 'descanso' ? 'Descanso' : fase.tipo === 'previa' ? 'Arrancamos' : fase.ejercicio?.nombre ?? 'Trabajo')}</h2>

      {fase.tipo === 'reps' ? (
        <div class="reps-grande">
          <span class="numero-fase">{fase.reps}</span>
          <span class="sub">repeticiones</span>
          <button class="btn primario grande-btn ancho-medio" onClick={() => { e.hechas.add(e.i); irA(e.i + 1); }}><Icono nombre="ok" /> Listo</button>
        </div>
      ) : (
        <div class="anillo">
          <svg width="240" height="240" viewBox="0 0 240 240" role="img" aria-label={`Quedan ${Math.ceil(restante / 1000)} segundos de ${seg}`}>
            <circle cx="120" cy="120" r={RADIO} fill="none" stroke="#E0DACB" stroke-width="14" />
            <circle cx="120" cy="120" r={RADIO} fill="none" class={`arco ${fase.tipo}`} stroke-width="14" stroke-linecap="round"
              stroke-dasharray={CIRC} stroke-dashoffset={CIRC * fraccion} transform="rotate(-90 120 120)" />
          </svg>
          <div class="anillo-centro">
            <span class="numero-fase">{formatoTiempo(Math.ceil(restante / 1000))}</span>
            <span class="sub">{pausado ? 'en pausa' : `de ${formatoTiempo(seg)}`}</span>
          </div>
        </div>
      )}

      <p class="centro">{ronda}{ronda ? ' · ' : ''}Sigue: {describir(fases[e.i + 1])}</p>

      <div class="controles">
        <button class="redondo" aria-label="Reiniciar este paso" onClick={() => irA(e.i)}><Icono nombre="actualizar" /></button>
        {fase.tipo !== 'reps' && (pausado
          ? <button class="redondo principal" aria-label="Seguir" onClick={seguir}><Icono nombre="play" size={30} /></button>
          : <button class="redondo principal" aria-label="Pausar" onClick={pausar}><Icono nombre="pausa" size={30} /></button>)}
        <button class="redondo" aria-label="Saltar al siguiente" onClick={() => irA(e.i + 1)}><Icono nombre="saltar" /></button>
      </div>
      {nota && <p class="nota-hombro">{nota}</p>}
      <button class="btn secundario" onClick={() => cerrar('mano')}>Terminar acá</button>
    </div>
  );
}

// ───────────── Al terminar ─────────────
function Final({ fases, completadas, nivel = null, ejercicio = null, onOtra }) {
  const [reps, setReps] = useState('');
  const pideReps = ejercicio?.medida === 'Repeticiones';
  const items = precargaDeFases(fases, completadas, pideReps ? Number(reps) : null);
  const hechas = fases.filter((f, i) => completadas.has(i) && (f.tipo === 'trabajo' || f.tipo === 'reps')).length;
  const total = fases.filter((f) => f.tipo === 'trabajo' || f.tipo === 'reps').length;
  return (
    <section class="tarjeta final">
      <h2>¡Listo!</h2>
      <p class="sub">Completaste {hechas} de {total} {total === 1 ? 'serie' : 'series'}.</p>
      {pideReps && hechas > 0 && (
        <label>¿Cuántas {ejercicio.nombre.toLowerCase()} hiciste por ronda?
          <input inputMode="numeric" placeholder="10" value={reps} onInput={(ev) => setReps(ev.currentTarget.value.replace(/\D/g, ''))} />
        </label>
      )}
      {items.length > 0
        ? <button class="btn primario ancho" onClick={() => irARegistrar(items, nivel)}>Pasar a Registrar</button>
        : <button class="btn primario ancho" disabled={pideReps && hechas > 0} onClick={() => ir('registrar')}>Cargar lo que hice</button>}
      <p class="nota">{items.length > 0 ? 'Queda listo para revisar. Se guarda recién cuando tocás Guardar.' : pideReps && hechas > 0 ? 'Poné las repeticiones para pasarlas a Registrar.' : 'No elegiste ejercicio, así que no hay nada para precargar.'}</p>
      <button class="btn ancho" onClick={onOtra}>Otra vez</button>
    </section>
  );
}

// ───────────── Rondas (circuito, ej. 5-10-15) ─────────────
function Circuito({ d, op, cambiar, rutina = null }) {
  const [items, setItems] = useState(() => rutina
    ? rutina.pasos.map((p) => ({ ejercicio_id: p.ejercicio_id, repeticiones: p.repeticiones ?? null, tiempo_seg: p.repeticiones ? null : p.tiempo_seg }))
    : op.circuito);
  const [minutos, setMinutos] = useState(rutina?.minutos ?? op.minutos);
  const [ejId, setEjId] = useState(EJ_INICIAL(d));
  const [valor, setValor] = useState('');
  const [editando, setEditando] = useState(null); // índice del ítem que se corrige
  const [error, setError] = useState('');
  const [estado, setEstado] = useState('config'); // config | corriendo | fin
  const [rondas, setRondas] = useState(0);
  const [, setTick] = useState(0);
  const reloj = useRef({ inicio: 0, acumulado: 0, corriendo: false });
  const limite = minutos * 60 * 1000;
  const ej = d.ejercicios.find((e) => e.id === ejId);
  const esTiempo = ej?.medida === 'Tiempo';

  const guardarItems = (n) => { setItems(n); if (!rutina) cambiar({ circuito: n }); };
  const cambiarMinutos = (m) => { setMinutos(m); if (!rutina) cambiar({ minutos: m }); };
  const transcurrido = () => reloj.current.acumulado + (reloj.current.corriendo ? Date.now() - reloj.current.inicio : 0);
  const programar = () => agendar(reloj.current.corriendo ? planCircuito(Date.now() - transcurrido(), limite, op, Date.now()) : []);

  useEffect(() => {
    if (estado !== 'corriendo') return;
    mantenerPantalla(true);
    const t = setInterval(() => setTick((x) => x + 1), 250);
    const vis = () => { if (document.visibilityState === 'visible') { programar(); mantenerPantalla(true); setTick((x) => x + 1); } };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); cancelar(); mantenerPantalla(false); };
  }, [estado]);

  function empezar() {
    if (!items.length) return;
    prepararAudio();
    reloj.current = { inicio: Date.now(), acumulado: 0, corriendo: true };
    setRondas(0);
    setEstado('corriendo');
    if (op.pitidos) sonar('trabajo');
    programar();
  }
  function pausar() {
    const r = reloj.current;
    if (!r.corriendo) return;
    r.acumulado += Date.now() - r.inicio; r.corriendo = false;
    cancelar(); setTick((x) => x + 1);
  }
  function seguir() {
    const r = reloj.current;
    r.inicio = Date.now(); r.corriendo = true;
    programar(); setTick((x) => x + 1);
  }
  function sumarRonda() { setRondas(rondas + 1); if (op.pitidos) sonar('ronda'); }
  function terminar() { pausar(); setEstado('fin'); }

  function guardarItem(e) {
    e.preventDefault();
    setError('');
    if (!ej) return;
    let item;
    if (esTiempo) {
      const s = parseTiempo(valor);
      if (!s || s <= 0) return setError('Tiempo inválido (ej. 0:30 o 30)');
      item = { ejercicio_id: ej.id, tiempo_seg: s, repeticiones: null };
    } else {
      const r = Number(valor);
      if (!Number.isInteger(r) || r <= 0) return setError('Repeticiones inválidas');
      item = { ejercicio_id: ej.id, repeticiones: r, tiempo_seg: null };
    }
    guardarItems(editando == null ? [...items, item] : items.map((x, k) => (k === editando ? item : x)));
    setValor(''); setEditando(null);
  }
  function editar(k) {
    const x = items[k];
    setEditando(k); setEjId(x.ejercicio_id); setValor(valorItem(x)); setError('');
  }
  function cancelarEdicion() { setEditando(null); setValor(''); setError(''); }

  if (estado === 'fin') {
    const ms = transcurrido();
    const pre = precargaDeCircuito(items, rondas);
    return (
      <section class="tarjeta final">
        <h2>¡Listo!</h2>
        <p class="sub">{rondas} {rondas === 1 ? 'ronda' : 'rondas'} en {formatoTiempo(Math.round(ms / 1000))}.</p>
        <ul class="totales">
          {pre.map((x) => <li key={x.ejercicio_id}><span>{nombreEj(d, x.ejercicio_id)}</span><strong>{x.filas[0].repeticiones ? `${x.filas[0].repeticiones} rep` : formatoTiempo(x.filas[0].tiempo_seg)}</strong></li>)}
        </ul>
        {pre.length > 0
          ? <button class="btn primario ancho" onClick={() => irARegistrar(pre, rutina?.nivel)}>Pasar a Registrar</button>
          : <p class="nota">Sin rondas completas, no hay nada para precargar.</p>}
        <button class="btn ancho" onClick={() => setEstado('config')}>Otra vez</button>
      </section>
    );
  }

  if (estado === 'corriendo') {
    const ms = transcurrido();
    const mostrar = limite ? Math.max(0, limite - ms) : ms;
    const corriendo = reloj.current.corriendo;
    return (
      <div class="reproductor">
        <p class="sub centro">{rutina?.nombre ?? 'Circuito'} · {!corriendo ? 'en pausa' : limite ? 'quedan' : 'llevás'}</p>
        <span class="numero-fase reloj">{formatoTiempo(Math.ceil(mostrar / 1000))}</span>
        {limite > 0 && ms >= limite && <p class="aviso-suave centro">Se cumplió el tiempo. Terminá la ronda y cortá.</p>}
        <ul class="circuito">
          {items.map((x, k) => <li key={k}><strong>{valorItem(x)}</strong> {nombreEj(d, x.ejercicio_id)}</li>)}
        </ul>
        <div class="contador-rondas">
          <button class="redondo" aria-label="Restar una ronda" disabled={rondas === 0} onClick={() => setRondas(rondas - 1)}><Icono nombre="menos" /></button>
          <div class="centro"><span class="numero-fase">{rondas}</span><span class="sub">{rondas === 1 ? 'ronda' : 'rondas'}</span></div>
          <span class="espacio-redondo" />
        </div>
        <button class="btn primario ancho grande-btn" onClick={sumarRonda}><Icono nombre="mas" /> Terminé una ronda</button>
        <div class="controles">
          {corriendo
            ? <button class="redondo principal" aria-label="Pausar" onClick={pausar}><Icono nombre="pausa" size={30} /></button>
            : <button class="redondo principal" aria-label="Seguir" onClick={seguir}><Icono nombre="play" size={30} /></button>}
        </div>
        {rutina && <p class="nota-hombro">{NOTA_HOMBRO}</p>}
        <button class="btn secundario" onClick={terminar}>Terminar</button>
      </div>
    );
  }

  return (
    <>
      <section class="tarjeta form">
        {rutina ? <h2>{rutina.nombre}</h2> : <p class="rotulo">Circuito por rondas</p>}
        <p class="sub">Hacés la lista entera, tocás "Terminé una ronda" y volvés a empezar.</p>

        <div class="armado">
          <p class="rotulo">Tu circuito ({items.length})</p>
          {items.length === 0 ? <p class="sub">Todavía vacío. Agregá los ejercicios abajo, por ejemplo 5 dominadas, 10 flexiones, 15 sentadillas.</p> : (
            <ol class="lista-armada">
              {items.map((x, k) => (
                <li key={k} class={editando === k ? 'editando' : ''}>
                  <span class="crece"><strong>{valorItem(x)}</strong> {nombreEj(d, x.ejercicio_id)}</span>
                  <button type="button" class="icono" aria-label={`Corregir ${nombreEj(d, x.ejercicio_id)}`} onClick={() => editar(k)}><Icono nombre="lapiz" size={18} /></button>
                  <button type="button" class="icono" aria-label={`Quitar ${nombreEj(d, x.ejercicio_id)}`} onClick={() => { guardarItems(items.filter((_, j) => j !== k)); if (editando === k) cancelarEdicion(); }}><Icono nombre="borrar" size={18} /></button>
                </li>
              ))}
            </ol>
          )}
        </div>

        <form class="form" onSubmit={guardarItem}>
          <p class="rotulo">{editando == null ? 'Agregar al circuito' : `Corrigiendo el ${editando + 1}`}</p>
          <SelectorEjercicio ejercicios={d.ejercicios} valor={ejId} onCambio={(id) => { setEjId(id); setValor(''); }} />
          <label>{esTiempo ? 'Tiempo por ronda (m:ss)' : 'Repeticiones por ronda'}
            <input inputMode="numeric" placeholder={esTiempo ? '0:30' : '10'} value={valor} onInput={(e) => setValor(e.currentTarget.value)} />
          </label>
          {error && <p class="error" role="alert">{error}</p>}
          <div class="acciones">
            {editando != null && <button type="button" class="btn" onClick={cancelarEdicion}>Cancelar</button>}
            <button class="btn secundario" style={editando == null ? 'grid-column: 1 / -1' : ''}><Icono nombre={editando == null ? 'mas' : 'ok'} size={18} /> {editando == null ? 'Agregar' : 'Guardar cambio'}</button>
          </div>
        </form>

        <NumeroEditable etiqueta="Tiempo límite" unidad="min" vacio="Sin límite" valor={minutos} min={0} max={120} onCambio={cambiarMinutos} />
        <p class="nota">{minutos ? `Avisa a mitad y al cumplirse los ${minutos} minutos.` : 'Sin límite: el reloj cuenta hacia arriba.'}</p>
      </section>
      <Opciones op={op} cambiar={cambiar} conPrevia={false} />
      <button class="btn primario ancho grande-btn" disabled={!items.length} onClick={empezar}>Empezar</button>
      <a class="enlace centro-self" href="#/registrar">Cargar sin cronómetro <Icono nombre="flecha" size={16} /></a>
    </>
  );
}
const EJ_INICIAL = (d) => [...d.ejercicios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))[0]?.id ?? 0;

// ───────────── Rutinas (biblioteca) ─────────────
export function rutinasParaHoy(d, fecha = hoyISO()) {
  const tipo = d.diasPorFecha[fecha]?.tipo_dia ?? tipoProgramado(fecha);
  const para = tipo === 'Descanso' ? 'descanso' : 'entrenamiento';
  return d.rutinas.filter((r) => (r.para === para && (r.plan || para === 'descanso')));
}

export function FilaRutina({ d, r, desde, destacada = false }) {
  const ayer = gruposDeFecha(d.registros, d.ejercicios, sumarDias(hoyISO(), -1));
  const repetidos = gruposRepetidos(r, d.ejercicios, ayer);
  return (
    <a class={`fila-rutina ${destacada ? 'destacada' : ''}`} href={`#/entrenar?rutina=${r.id}&desde=${desde}`}>
      <span class="crece">
        <strong>{r.plan ? `Plan ${r.plan}: ` : ''}{r.nombre}</strong>
        <small class="series">{r.descripcion ?? r.pasos.map((p) => textoPaso(d, p)).join(', ')}</small>
        {repetidos.length > 0 && <small class="series alerta">Ayer ya trabajaste {repetidos.join(', ').toLowerCase()}</small>}
      </span>
      {r.lugar && <span class="insignia">{r.lugar}</span>}
    </a>
  );
}

export function Rutinas({ d }) {
  const [filtro, setFiltro] = useState('Todas');
  const hoy = rutinasParaHoy(d);
  const lista = d.rutinas.filter((r) => filtro === 'Todas' || r.lugar === filtro);
  return (
    <>
      <p class="sub">Elegí cuál hacer hoy. Vos decidís.</p>
      {hoy.length > 0 && (
        <section class="tarjeta">
          <p class="rotulo">Para hoy</p>
          {hoy.map((r) => <FilaRutina key={r.id} d={d} r={r} desde="rutinas" destacada />)}
        </section>
      )}
      <section class="tarjeta">
        <p class="rotulo">Biblioteca</p>
        <Chips etiqueta="Lugar" opciones={['Todas', 'Afuera', 'Casa']} valor={filtro} onCambio={setFiltro} />
        {lista.length === 0 ? <p class="sub">No hay rutinas {filtro === 'Afuera' ? 'para afuera' : 'en casa'} todavía.</p>
          : lista.map((r) => <FilaRutina key={r.id} d={d} r={r} desde="rutinas" />)}
        <p class="nota">Por ahora está la mínima. Tus rutinas se suman cuando las tengas listas.</p>
      </section>
    </>
  );
}
