import { useEffect, useRef, useState } from 'preact/hooks';
import { Chips, Icono, Stepper } from './ui.jsx';
import { SelectorEjercicio } from './pantallas.jsx';
import { formatoTiempo, hoyISO, parseTiempo, sumarDias, tipoProgramado } from './logic.js';
import { fasesIntervalos, fasesRutina, gruposDeFecha, gruposRepetidos, pitidosDeFase, precargaDeCircuito, precargaDeFases } from './timer.js';
import { callar, decir, mantenerPantalla, pitidoCorto, pitidoLargo, prepararAudio } from './sonido.js';

const ir = (ruta) => { location.hash = `#/${ruta}`; };
export const NOTA_HOMBRO = 'Hombro: si duele, cortá ese ejercicio y seguí con el resto.';

// Opciones del timer guardadas en el teléfono: la próxima vez arranca con lo último que usaste.
const CLAVE_OPCIONES = 'racha-timer';
function leerOpciones() {
  const base = { modo: 'Tiempo', ejercicioId: 0, trabajo: 60, descanso: 30, rondas: 3, previa: 10, pitidos: true, mitad: true, voz: true, circuito: [], minutos: 15 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(CLAVE_OPCIONES) ?? '{}') }; } catch { return base; }
}
function guardarOpciones(o) { try { localStorage.setItem(CLAVE_OPCIONES, JSON.stringify(o)); } catch { /* sin almacenamiento */ } }

// Lo que hiciste pasa a Registrar como "por guardar"; ahí se revisa y se guarda.
function irARegistrar(items, nivel = null) {
  try { sessionStorage.setItem('racha-precarga', JSON.stringify({ items, nivel })); } catch { /* nada */ }
  ir('registrar');
}

const nombreEj = (d, id) => d.ejercicios.find((e) => e.id === id)?.nombre ?? '';
const textoPaso = (d, p) => {
  const e = d.ejercicios.find((x) => x.id === p.ejercicio_id);
  const valor = p.tiempo_seg ? formatoTiempo(p.tiempo_seg) : `${p.repeticiones} rep`;
  return `${e?.nombre ?? '?'} · ${p.series > 1 ? `${p.series} × ` : ''}${valor}`;
};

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
        {['Tiempo', 'Rondas'].map((m) => (
          <button type="button" key={m} class={op.modo === m ? 'activo' : ''} aria-pressed={op.modo === m} onClick={() => cambiar({ modo: m })}>{m}</button>
        ))}
      </div>
      {op.modo === 'Tiempo' ? <Intervalos d={d} op={op} cambiar={cambiar} /> : <Circuito d={d} op={op} cambiar={cambiar} />}
    </>
  );
}

// Interruptores comunes: pitidos, aviso a mitad, voz y cuenta previa.
function Opciones({ op, cambiar, conMitad = true }) {
  const interruptor = (clave, texto) => (
    <button type="button" class={`chip ${op[clave] ? 'activo-verde' : ''}`} aria-pressed={!!op[clave]} onClick={() => cambiar({ [clave]: !op[clave] })}>{texto}</button>
  );
  return (
    <section class="tarjeta">
      <p class="rotulo">Avisos</p>
      <div class="chips">
        {interruptor('pitidos', 'Pitidos')}
        {conMitad && interruptor('mitad', 'Aviso a mitad')}
        {interruptor('voz', 'Voz')}
      </div>
      <p class="rotulo">Cuenta previa</p>
      <Chips etiqueta="Cuenta previa" opciones={[{ valor: 0, texto: 'Sin cuenta' }, { valor: 5, texto: '5 s' }, { valor: 10, texto: '10 s' }]} valor={op.previa} onCambio={(v) => cambiar({ previa: v })} />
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
  const [sesion, setSesion] = useState(null); // { fases } mientras corre
  const [fin, setFin] = useState(null);       // resultado al terminar
  const deTiempo = [...d.ejercicios].filter((e) => e.medida === 'Tiempo').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const ejercicio = deTiempo.find((e) => e.id === op.ejercicioId) ?? null;

  if (fin) return <Final fases={fin.fases} completadas={fin.completadas} onOtra={() => setFin(null)} />;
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
        <label>Ejercicio (opcional)
          <select value={op.ejercicioId} onChange={(e) => cambiar({ ejercicioId: Number(e.currentTarget.value) })}>
            <option value={0}>Sin ejercicio</option>
            {deTiempo.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
        <div class="fila">
          <CampoTiempo etiqueta="Trabajo (m:ss)" valor={op.trabajo} onCambio={(v) => cambiar({ trabajo: v })} />
          <CampoTiempo etiqueta="Descanso (m:ss)" valor={op.descanso} onCambio={(v) => cambiar({ descanso: v })} />
        </div>
        <div class="grupo"><span class="mini">Rondas</span><Stepper etiqueta="Rondas" valor={op.rondas} min={1} max={20} onCambio={(v) => cambiar({ rondas: v })} /></div>
        <p class="sub">Total: {formatoTiempo(op.trabajo * op.rondas + op.descanso * (op.rondas - 1) + op.previa)}</p>
      </section>
      <Opciones op={op} cambiar={cambiar} />
      <button class="btn primario ancho grande-btn" onClick={empezar}>Empezar</button>
      <button class="enlace centro-self" onClick={() => ir('registrar')}>Cargar sin cronómetro <Icono nombre="flecha" size={16} /></button>
    </>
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
        <ol class="pasos">
          {rutina.pasos.map((p) => <li key={p.id}><span>{textoPaso(d, p)}</span>{p.descanso_seg > 0 && <small class="series">descanso {formatoTiempo(p.descanso_seg)}</small>}{p.nota && <small class="series">{p.nota}</small>}</li>)}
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
const RADIO = 104;
const CIRC = 2 * Math.PI * RADIO;
const ROTULOS = { previa: 'PREPARATE', trabajo: 'TRABAJO', reps: 'TRABAJO', descanso: 'DESCANSO' };

function describir(f) {
  if (!f) return 'Terminás';
  if (f.tipo === 'descanso') return `descanso de ${formatoTiempo(f.seg)}`;
  const nombre = f.ejercicio?.nombre ?? 'trabajo';
  return f.tipo === 'reps' ? `${nombre}, ${f.reps} rep` : `${nombre}, ${formatoTiempo(f.seg)}`;
}

function anunciar(f, op) {
  if (!op.voz || !f) return;
  if (f.tipo === 'previa') decir('Preparate');
  else if (f.tipo === 'descanso') decir('Descanso');
  else {
    const serie = f.series > 1 ? `, serie ${f.serie} de ${f.series}` : '';
    decir(`${f.ejercicio?.nombre ?? 'Trabajo'}${f.tipo === 'reps' ? `, ${f.reps}` : ''}${serie}`);
  }
}

function Reproductor({ fases, op, titulo, nota, onTerminar }) {
  const [i, setI] = useState(0);
  const [restante, setRestante] = useState((fases[0]?.seg ?? 0) * 1000);
  const [corriendo, setCorriendo] = useState(true);
  const [porSalida, setPorSalida] = useState(false);
  const finEn = useRef(Date.now() + (fases[0]?.seg ?? 0) * 1000);
  const ultimoSeg = useRef(null);
  const completadas = useRef(new Set());
  const fase = fases[i];

  function iniciar(k) {
    if (k >= fases.length) { terminar(); return; }
    const f = fases[k];
    setI(k);
    finEn.current = Date.now() + (f.seg ?? 0) * 1000;
    ultimoSeg.current = f.seg ?? null;
    setRestante((f.seg ?? 0) * 1000);
    setCorriendo(true);
    if (op.pitidos && k > 0) pitidoLargo();
    anunciar(f, op);
  }
  function terminar() {
    callar();
    if (op.pitidos) pitidoLargo();
    if (op.voz) decir('Terminaste. Bien ahí.');
    onTerminar(new Set(completadas.current));
  }
  const completar = () => { completadas.current.add(i); iniciar(i + 1); };

  // Arranque: pantalla encendida y primer anuncio.
  useEffect(() => {
    mantenerPantalla(true);
    anunciar(fases[0], op);
    return () => { mantenerPantalla(false); callar(); };
  }, []);

  // Cuenta regresiva por reloj (no por ticks), así no se atrasa.
  useEffect(() => {
    if (!corriendo || !fase?.seg) return;
    const marcas = op.pitidos ? pitidosDeFase(fase, { mitad: op.mitad }) : [];
    const t = setInterval(() => {
      const r = finEn.current - Date.now();
      if (r <= 0) { clearInterval(t); completar(); return; }
      setRestante(r);
      const s = Math.ceil(r / 1000);
      if (s !== ultimoSeg.current) {
        ultimoSeg.current = s;
        if (marcas.includes(s)) pitidoCorto();
      }
    }, 100);
    return () => clearInterval(t);
  }, [i, corriendo]);

  // Si salís de la app, se pausa; al volver, se pide de nuevo la pantalla encendida.
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === 'hidden') { pausar(true); }
      else mantenerPantalla(true);
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  });

  function pausar(salida = false) {
    if (!corriendo) return;
    setCorriendo(false);
    setRestante(Math.max(0, finEn.current - Date.now()));
    setPorSalida(salida);
    callar();
  }
  function seguir() {
    finEn.current = Date.now() + restante;
    setCorriendo(true);
    setPorSalida(false);
  }

  const seg = fase?.seg ?? 0;
  const fraccion = seg ? Math.min(1, Math.max(0, restante / (seg * 1000))) : 1;
  const ronda = fase?.ronda ? `Ronda ${fase.ronda} de ${fase.rondas}` : fase?.series ? `Serie ${fase.serie} de ${fase.series}` : '';
  const sig = fases[i + 1];

  return (
    <div class="reproductor">
      <p class="sub centro">{titulo} · paso {i + 1} de {fases.length}</p>
      <span class={`pastilla ${fase.tipo}`}>{ROTULOS[fase.tipo]}</span>
      <h2 class="nombre-fase">{fase.tipo === 'descanso' ? 'Descanso' : fase.tipo === 'previa' ? 'Arrancamos' : fase.ejercicio?.nombre ?? 'Trabajo'}</h2>

      {fase.tipo === 'reps' ? (
        <div class="reps-grande">
          <span class="numero-fase">{fase.reps}</span>
          <span class="sub">repeticiones</span>
          <button class="btn primario grande-btn" onClick={completar}><Icono nombre="ok" /> Listo</button>
        </div>
      ) : (
        <div class="anillo">
          <svg width="240" height="240" viewBox="0 0 240 240" role="img" aria-label={`Quedan ${Math.ceil(restante / 1000)} segundos de ${seg}`}>
            <circle cx="120" cy="120" r={RADIO} fill="none" stroke="#E0DACB" stroke-width="14" />
            <circle cx="120" cy="120" r={RADIO} fill="none" class={`arco ${fase.tipo}`} stroke-width="14" stroke-linecap="round"
              stroke-dasharray={CIRC} stroke-dashoffset={CIRC * fraccion} transform="rotate(-90 120 120)" />
          </svg>
          <div class="anillo-centro">
            <span class="numero-fase" aria-live="off">{formatoTiempo(Math.ceil(restante / 1000))}</span>
            <span class="sub">de {formatoTiempo(seg)}</span>
          </div>
        </div>
      )}

      <p class="centro">{ronda}{ronda ? ' · ' : ''}Sigue: {describir(sig)}</p>
      {porSalida && !corriendo && <p class="aviso-suave centro">Pausado porque saliste de la app.</p>}

      <div class="controles">
        <button class="redondo" aria-label="Reiniciar este paso" onClick={() => iniciar(i)}><Icono nombre="actualizar" /></button>
        {fase.tipo !== 'reps' && (corriendo
          ? <button class="redondo principal" aria-label="Pausar" onClick={() => pausar()}><Icono nombre="pausa" size={30} /></button>
          : <button class="redondo principal" aria-label="Seguir" onClick={seguir}><Icono nombre="play" size={30} /></button>)}
        <button class="redondo" aria-label="Saltar al siguiente" onClick={() => iniciar(i + 1)}><Icono nombre="saltar" /></button>
      </div>
      {nota && <p class="nota-hombro">{nota}</p>}
      <button class="enlace centro-self" onClick={terminar}>Terminar acá</button>
    </div>
  );
}

// ───────────── Al terminar ─────────────
function Final({ fases, completadas, nivel = null, onOtra }) {
  const items = precargaDeFases(fases, completadas);
  const hechas = fases.filter((f, i) => completadas.has(i) && (f.tipo === 'trabajo' || f.tipo === 'reps')).length;
  const total = fases.filter((f) => f.tipo === 'trabajo' || f.tipo === 'reps').length;
  return (
    <section class="tarjeta final">
      <h2>¡Listo!</h2>
      <p class="sub">Completaste {hechas} de {total} {total === 1 ? 'serie' : 'series'}.</p>
      {items.length > 0
        ? <button class="btn primario ancho" onClick={() => irARegistrar(items, nivel)}>Pasar a Registrar</button>
        : <button class="btn primario ancho" onClick={() => ir('registrar')}>Cargar lo que hice</button>}
      <p class="nota">{items.length > 0 ? 'Queda listo para revisar. Se guarda recién cuando tocás Guardar.' : 'No elegiste ejercicio, así que no hay nada para precargar.'}</p>
      <button class="btn ancho" onClick={onOtra}>Otra vez</button>
    </section>
  );
}

// ───────────── Rondas (circuito, ej. 5-10-15) ─────────────
function Circuito({ d, op, cambiar, rutina = null }) {
  const [items, setItems] = useState(() => rutina
    ? rutina.pasos.filter((p) => p.repeticiones).map((p) => ({ ejercicio_id: p.ejercicio_id, repeticiones: p.repeticiones }))
    : op.circuito);
  const [minutos, setMinutos] = useState(rutina?.minutos ?? op.minutos);
  const [nuevoId, setNuevoId] = useState(d.ejercicios.find((e) => e.medida === 'Repeticiones')?.id ?? 0);
  const [nuevasReps, setNuevasReps] = useState('');
  const [estado, setEstado] = useState('config'); // config | corriendo | fin
  const [rondas, setRondas] = useState(0);
  const [corriendo, setCorriendo] = useState(false);
  const [ms, setMs] = useState(0);         // transcurrido
  const inicio = useRef(0);
  const acumulado = useRef(0);
  const avisoFin = useRef(false);
  const limite = minutos * 60 * 1000;

  const guardarItems = (n) => { setItems(n); if (!rutina) cambiar({ circuito: n }); };
  const cambiarMinutos = (m) => { setMinutos(m); if (!rutina) cambiar({ minutos: m }); };

  useEffect(() => {
    if (!corriendo) return;
    const t = setInterval(() => {
      const total = acumulado.current + (Date.now() - inicio.current);
      setMs(total);
      if (limite && total >= limite && !avisoFin.current) {
        avisoFin.current = true;
        if (op.pitidos) { pitidoLargo(); setTimeout(pitidoLargo, 600); }
        if (op.voz) decir('Tiempo. Terminá la ronda y cortá.');
      }
    }, 200);
    return () => clearInterval(t);
  }, [corriendo]);

  useEffect(() => {
    if (estado !== 'corriendo') return;
    mantenerPantalla(true);
    const f = () => { if (document.visibilityState === 'hidden') pausar(); else mantenerPantalla(true); };
    document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); mantenerPantalla(false); };
  }, [estado]);

  function empezar() {
    if (!items.length) return;
    prepararAudio();
    setRondas(0); setMs(0); acumulado.current = 0; avisoFin.current = false;
    inicio.current = Date.now();
    setCorriendo(true); setEstado('corriendo');
    if (op.voz) decir(`Vamos. ${items.map((x) => `${x.repeticiones} ${nombreEj(d, x.ejercicio_id)}`).join(', ')}`);
  }
  function pausar() { setCorriendo((c) => { if (c) acumulado.current += Date.now() - inicio.current; return false; }); }
  function seguir() { inicio.current = Date.now(); setCorriendo(true); }
  function sumarRonda() {
    const n = rondas + 1;
    setRondas(n);
    if (op.pitidos) pitidoCorto();
    if (op.voz) decir(`Ronda ${n}`);
  }
  function terminar() { pausar(); setEstado('fin'); callar(); }

  function agregar(e) {
    e.preventDefault();
    const r = Number(nuevasReps);
    if (!nuevoId || !Number.isInteger(r) || r <= 0) return;
    guardarItems([...items, { ejercicio_id: nuevoId, repeticiones: r }]);
    setNuevasReps('');
  }

  if (estado === 'fin') {
    const pre = precargaDeCircuito(items, rondas);
    return (
      <section class="tarjeta final">
        <h2>¡Listo!</h2>
        <p class="sub">{rondas} {rondas === 1 ? 'ronda' : 'rondas'} en {formatoTiempo(Math.round(ms / 1000))}.</p>
        <ul class="totales">
          {pre.map((x) => <li key={x.ejercicio_id}><span>{nombreEj(d, x.ejercicio_id)}</span><strong>{x.filas[0].repeticiones} rep</strong></li>)}
        </ul>
        {pre.length > 0
          ? <button class="btn primario ancho" onClick={() => irARegistrar(pre, rutina?.nivel ?? null)}>Pasar a Registrar</button>
          : <p class="nota">Sin rondas completas, no hay nada para precargar.</p>}
        <button class="btn ancho" onClick={() => setEstado('config')}>Otra vez</button>
      </section>
    );
  }

  if (estado === 'corriendo') {
    const mostrar = limite ? Math.max(0, limite - ms) : ms;
    return (
      <div class="reproductor">
        <p class="sub centro">{rutina?.nombre ?? 'Circuito'} · {limite ? 'quedan' : 'llevás'}</p>
        <span class="numero-fase reloj">{formatoTiempo(Math.ceil(mostrar / 1000))}</span>
        {limite > 0 && ms >= limite && <p class="aviso-suave centro">Se cumplió el tiempo. Terminá la ronda y cortá.</p>}
        <ul class="circuito">
          {items.map((x, k) => <li key={k}><strong>{x.repeticiones}</strong> {nombreEj(d, x.ejercicio_id)}</li>)}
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
        <button class="enlace centro-self" onClick={terminar}>Terminar</button>
      </div>
    );
  }

  return (
    <>
      <section class="tarjeta form">
        {rutina ? <h2>{rutina.nombre}</h2> : <p class="rotulo">Circuito por rondas</p>}
        <p class="sub">Hacés la lista entera, tocás "Terminé una ronda" y volvés a empezar.</p>
        {items.length === 0 ? <p class="sub">Agregá los ejercicios del circuito, por ejemplo 5 dominadas, 10 flexiones, 15 sentadillas.</p> : (
          <ul class="lista">
            {items.map((x, k) => (
              <li key={k}>
                <span><strong>{x.repeticiones}</strong> {nombreEj(d, x.ejercicio_id)}</span>
                <button class="icono" aria-label={`Quitar ${nombreEj(d, x.ejercicio_id)}`} onClick={() => guardarItems(items.filter((_, j) => j !== k))}><Icono nombre="cerrar" size={18} /></button>
              </li>
            ))}
          </ul>
        )}
        <form class="form" onSubmit={agregar}>
          <SelectorEjercicio ejercicios={d.ejercicios.filter((e) => e.medida === 'Repeticiones')} valor={nuevoId} onCambio={setNuevoId} />
          <div class="fila">
            <label class="crece">Repeticiones por ronda<input inputMode="numeric" placeholder="10" value={nuevasReps} onInput={(e) => setNuevasReps(e.currentTarget.value)} /></label>
            <button class="btn">Agregar</button>
          </div>
        </form>
        <div class="grupo"><span class="mini">Tiempo límite</span>
          <Stepper etiqueta="Minutos" valor={minutos} min={0} max={60} onCambio={cambiarMinutos} sufijo={minutos ? ' min' : ' (sin límite)'} />
        </div>
      </section>
      <Opciones op={op} cambiar={cambiar} conMitad={false} />
      <button class="btn primario ancho grande-btn" disabled={!items.length} onClick={empezar}>Empezar</button>
      <button class="enlace centro-self" onClick={() => ir('registrar')}>Cargar sin cronómetro <Icono nombre="flecha" size={16} /></button>
    </>
  );
}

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
