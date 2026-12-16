import { useEffect, useRef, useState } from 'preact/hooks';
import { Chips, Icono, Logo, Segmentado, Semana, Stepper } from './ui.jsx';
import {
  EJ, calcularRacha, detalleDia, esDiaFijo, fechaCorta, fechaLarga, filasDeCarga, fijosCumplidos, formatoTiempo,
  hoyISO, premioRacha, progresoMinima, semana, sumarDias, tipoProgramado, totalesSemana,
} from './logic.js';
import { FilaRutina, rutinasParaHoy } from './entrenar.jsx';
import { Dictado } from './hablar.jsx';
import { borrarDeporte, crearCuenta, guardarDeporte, guardarDia, guardarRegistros, iniciarSesion, reemplazarCargas } from './data.js';

// "3 × 10 rep con 5 kg", "8 + 7 + 6 rep", "1:30"
const detallePendiente = (p) => {
  const vals = p.filas.map((f) => (p.ej.medida === 'Tiempo' ? formatoTiempo(f.tiempo_seg) : f.repeticiones));
  const iguales = vals.every((v) => v === vals[0]);
  const cuerpo = vals.length > 1 ? (iguales ? `${vals.length} × ${vals[0]}` : vals.join(' + ')) : `${vals[0]}`;
  return `${cuerpo}${p.ej.medida === 'Tiempo' ? '' : ' rep'}${p.filas[0].peso_extra_kg ? ` con ${p.filas[0].peso_extra_kg} kg` : ''}`;
};

const ir = (ruta) => { location.hash = `#/${ruta}`; };
const valorEj = (ej, t) => (ej?.medida === 'Tiempo' ? formatoTiempo(t.seg) : `${t.rep} rep`);
const valorCarga = (ej, r, corto = false) => (ej?.medida === 'Tiempo' ? formatoTiempo(r.tiempo_seg) : corto ? `${r.repeticiones}` : `${r.repeticiones} rep`)
  + (!corto && Number(r.peso_extra_kg) ? ` · ${r.peso_extra_kg} kg` : '');

// Tarjeta de la racha: oscura si hoy falta la mínima, verde si ya está. Medallas por días seguidos.
const COLORES_FESTEJO = ['#F4F1EA', '#E0A526', '#9CC5B0', '#F7C9B4'];
function TarjetaRacha({ racha, texto }) {
  const hoy = hoyISO();
  const premio = premioRacha(racha.dias);
  const medallaHoy = racha.hoyCumple && premio.logrado === racha.dias;
  // Festejo una sola vez por día, la primera vez que se ve la racha encendida.
  const [festejo] = useState(() => {
    if (!racha.hoyCumple) return false;
    try {
      if (localStorage.getItem('racha-festejo') === hoy) return false;
      localStorage.setItem('racha-festejo', hoy);
    } catch { /* sin almacenamiento */ }
    return true;
  });
  const logo = medallaHoy ? { fondo: '#E0A526', trazo: '#1B1B1A' }
    : racha.hoyCumple ? { fondo: '#F4F1EA', trazo: '#1F4D3A' }
    : { fondo: '#3A3936', trazo: '#8A857B' };

  return (
    <section class={`tarjeta racha ${racha.hoyCumple ? 'encendida' : ''}`} aria-label="Racha">
      {festejo && (
        <div class="festejo" aria-hidden="true">
          {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 7) * 0.07}s`, '--c': COLORES_FESTEJO[i % 4] }} />)}
        </div>
      )}
      <div class="racha-fila">
        <span class={festejo ? 'salta' : ''}><Logo size={54} {...logo} /></span>
        <div>
          <p class="rotulo">Racha actual</p>
          <p class="numero">{racha.dias} <span>{racha.dias === 1 ? 'día' : 'días'}</span></p>
        </div>
      </div>
      {festejo && <p class="festejo-texto">¡Bien ahí!</p>}
      <p class="sub">{texto}</p>
      <div class="premios">
        {premio.logrado && <span class="medalla"><Icono nombre="medalla" size={16} /> {premio.logrado} días</span>}
        {premio.proximo && <span class="proxima">Próximo hito en {premio.faltan} {premio.faltan === 1 ? 'día' : 'días'}</span>}
      </div>
    </section>
  );
}

// ───────────── Acceso ─────────────
export function Acceso({ modo }) {
  const crear = modo === 'crear';
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [clave2, setClave2] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError('');
    if (!usuario.trim() || !clave) return setError('Completá usuario y contraseña.');
    if (crear && clave !== clave2) return setError('Las contraseñas no coinciden.');
    setEnviando(true);
    try {
      if (crear) await crearCuenta(usuario, clave);
      else await iniciarSesion(usuario, clave);
      ir('hoy');
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main class="acceso">
      <div class="marca"><Logo size={56} /><span>Racha</span></div>
      <h1>{crear ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
      <p class="sub">{crear ? 'Elegí un usuario y una contraseña. No hace falta mail.' : 'Entrá con tu usuario y contraseña.'}</p>
      <form onSubmit={enviar} class="form">
        <label>Usuario<input autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck={false} value={usuario} onInput={(e) => setUsuario(e.currentTarget.value)} /></label>
        <label>Contraseña<input type="password" autocomplete={crear ? 'new-password' : 'current-password'} value={clave} onInput={(e) => setClave(e.currentTarget.value)} /></label>
        {crear && <label>Repetir contraseña<input type="password" autocomplete="new-password" value={clave2} onInput={(e) => setClave2(e.currentTarget.value)} /></label>}
        {error && <p class="error" role="alert">{error}</p>}
        <p class="nota">{crear ? 'Sin mail no hay recuperación de contraseña.' : 'La sesión queda abierta hasta que toques Cerrar sesión.'}</p>
        <button class="btn primario" disabled={enviando}>{enviando ? 'Un momento…' : crear ? 'Crear cuenta' : 'Entrar'}</button>
      </form>
      <p class="alternar">
        {crear ? '¿Ya tenés cuenta? ' : '¿Primera vez? '}
        <a href={crear ? '#/entrar' : '#/crear-cuenta'}>{crear ? 'Iniciar sesión' : 'Crear cuenta'}</a>
      </p>
    </main>
  );
}

// Vuelve un día marcado como "No pude" u "Otro deporte" a un día normal (las cargas y notas quedan).
async function quitarMarca(d, f) {
  const conCargas = d.registros.some((r) => r.fecha === f);
  await guardarDia(f, { tipo_dia: conCargas ? 'Entrenamiento' : tipoProgramado(f), motivo: null, deporte: null, cansancio: null, entrene: conCargas }, d.diasPorFecha[f]);
}

// Días seguidos desde f marcados con el mismo motivo de "No pude" (un viaje de varios días).
function pausaDesde(d, f) {
  const motivo = d.diasPorFecha[f]?.motivo;
  const out = [];
  for (let x = f; d.diasPorFecha[x]?.tipo_dia === 'No pude entrenar' && d.diasPorFecha[x]?.motivo === motivo; x = sumarDias(x, 1)) out.push(x);
  return out;
}

// Primer día del evento que incluye f (para mostrar "del X al Y").
function inicioPausa(d, f) {
  const motivo = d.diasPorFecha[f]?.motivo;
  let x = f;
  while (d.diasPorFecha[sumarDias(x, -1)]?.tipo_dia === 'No pude entrenar' && d.diasPorFecha[sumarDias(x, -1)]?.motivo === motivo) x = sumarDias(x, -1);
  return x;
}
const ddmm = (f) => fechaCorta(f).slice(0, 5);
const rangoTexto = (desde, hasta) => (desde === hasta ? ddmm(desde) : `${ddmm(desde)} al ${ddmm(hasta)}`);

// Borra un deporte; si era el último del día y el día estaba marcado como "Otro deporte", el día vuelve a normal.
async function borrarDeporteDelDia(d, x) {
  await borrarDeporte(x.id);
  const quedan = (d.deportesPorFecha[x.fecha] ?? []).filter((y) => y.id !== x.id).length;
  if (!quedan && d.diasPorFecha[x.fecha]?.tipo_dia === 'Otro deporte') await quitarMarca(d, x.fecha);
}

// Aviso chico de una línea: texto a la izquierda, editar y borrar a la derecha.
function AvisoChico({ tipo, texto, editar, onBorrar, ocupado, etiqueta }) {
  return (
    <div class={`aviso-chico ${tipo}`}>
      <span class="crece">{texto}</span>
      {editar && <a class="icono" href={editar} aria-label={`Editar ${etiqueta}`}><Icono nombre="lapiz" size={18} /></a>}
      <button class="icono" disabled={ocupado} aria-label={`Borrar ${etiqueta}`} onClick={onBorrar}><Icono nombre="borrar" size={18} /></button>
    </div>
  );
}

// Deportes del día como avisos chicos (Hoy, Historial y editar día).
function DeportesDelDia({ d, fecha, recargar, avisar, desde }) {
  const lista = d.deportesPorFecha[fecha] ?? [];
  const [ocupado, setOcupado] = useState(false);
  if (!lista.length) return null;
  async function borrar(x) {
    setOcupado(true);
    try { await borrarDeporteDelDia(d, x); await recargar(); avisar(`${x.deporte} borrado.`); }
    catch (err) { avisar(`No se borró: ${err.message}`); }
    finally { setOcupado(false); }
  }
  return (
    <div class="avisos-chicos">
      {lista.map((x) => (
        <AvisoChico key={x.id} tipo="deporte" etiqueta={x.deporte} ocupado={ocupado}
          texto={<><strong>{x.deporte}</strong>{x.cansancio ? ` · cansancio ${x.cansancio}/10` : ''}</>}
          editar={`#/otro-deporte?id=${x.id}&desde=${encodeURIComponent(desde)}`} onBorrar={() => borrar(x)} />
      ))}
    </div>
  );
}

// ───────────── Hoy ─────────────
export function Hoy({ d, recargar, avisar }) {
  const hoy = hoyISO();
  const dia = d.diasPorFecha[hoy];
  const prog = progresoMinima(d.totales[hoy]);
  const racha = calcularRacha(d.totales, hoy);
  const sem = semana(hoy, d.totales, d.diasPorFecha, d.deportesPorFecha);
  const fijo = esDiaFijo(hoy);
  const tipo = dia?.tipo_dia ?? tipoProgramado(hoy);
  const [guardandoHombro, setGH] = useState(false);
  // Plan A/B (o la rutina de descanso) y, si falta, la mínima.
  const minima = d.rutinas.find((r) => r.nivel === 'Mínima');
  const sugeridas = [...rutinasParaHoy(d, hoy), ...(minima && !prog.cumple ? [minima] : [])];

  const pausa = dia?.tipo_dia === 'No pude entrenar' ? pausaDesde(d, hoy) : [];
  const deportesHoy = d.deportesPorFecha[hoy] ?? [];
  const [quitando, setQuitando] = useState(false);
  async function quitar(fechas, texto) {
    setQuitando(true);
    try { for (const f of fechas) await quitarMarca(d, f); await recargar(); avisar(texto); }
    catch (err) { avisar(`No se guardó: ${err.message}`); }
    finally { setQuitando(false); }
  }

  async function marcarHombro(e) {
    const valor = e.currentTarget.checked;
    setGH(true);
    try { await guardarDia(hoy, { hombro: valor }, dia); await recargar(); }
    catch (err) { avisar(`No se guardó: ${err.message}`); }
    finally { setGH(false); }
  }

  return (
    <>
      <TarjetaRacha racha={racha} texto={racha.hoyCumple ? '' : racha.dias ? 'Hacé la mínima hoy para que siga.' : 'Hacé la mínima hoy para empezarla.'} />

      {(pausa.length > 0 || deportesHoy.length > 0) && (
        <div class="avisos-chicos">
          {pausa.length > 0 && (
            <AvisoChico tipo="evento" etiqueta={dia.motivo ?? 'el evento'} ocupado={quitando}
              texto={<><strong>{dia.motivo ?? 'No pude entrenar'}</strong> · {rangoTexto(inicioPausa(d, hoy), pausa.at(-1))}</>}
              editar="#/no-pude?editar=1" onBorrar={() => quitar(pausa, 'Borrado desde hoy.')} />
          )}
          <DeportesDelDia d={d} fecha={hoy} recargar={recargar} avisar={avisar} desde="hoy" />
        </div>
      )}

      <section class="tarjeta" aria-label="Mínima de hoy">
        <div class="titulo-tarjeta">
          <p class="rotulo">Mínima de hoy</p>
          {prog.cumple && <span class="sello"><Icono nombre="ok" size={16} /> Cumplida</span>}
        </div>
        <ul class="progreso">
          {prog.items.map((i) => (
            <li key={i.id} class={i.ok ? 'ok' : ''}>
              <span class="nombre">{i.nombre}</span>
              <span class="cifra">{i.campo === 'seg' ? `${formatoTiempo(i.hecho)} / ${formatoTiempo(i.meta)}` : `${i.hecho} / ${i.meta}`}</span>
              <span class="medidor"><span style={{ width: `${Math.min(100, (i.hecho / i.meta) * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
        <button class="btn primario" onClick={() => ir('registrar')}>Cargar lo que hice</button>
      </section>

      <section class="tarjeta" aria-label="Para hoy">
        <p class="rotulo">Para hoy</p>
        {sugeridas.length === 0 ? <p class="sub">Ya hiciste la mínima. Si querés más, elegí una rutina.</p>
          : sugeridas.map((r) => <FilaRutina key={r.id} d={d} r={r} desde="hoy" destacada={!!r.plan} />)}
        <div class="enlaces">
          <a class="enlace" href="#/rutinas">Cambiar rutina <Icono nombre="flecha" size={16} /></a>
          <a class="enlace" href="#/registrar">Cargar sin cronómetro <Icono nombre="flecha" size={16} /></a>
        </div>
      </section>

      <button class="btn secundario ancho" onClick={() => ir('registrar?voz=1')}><Icono nombre="mic" size={18} /> Contar lo que hice</button>

      <section class="tarjeta" aria-label="Semana">
        <Semana dias={sem} enlazar />
        <p class="sub">Esta semana: {fijosCumplidos(sem)} de 3 días fijos (domingo, martes y jueves). Tocá un día para ver el detalle.</p>
      </section>

      {fijo && (
        <label class="tarjeta check">
          <input type="checkbox" checked={!!dia?.hombro} disabled={guardandoHombro} onChange={marcarHombro} />
          <span><strong>Hombro con bandas</strong><br /><span class="sub">Hoy toca. Marcalo cuando lo hagas.</span></span>
        </label>
      )}

      <div class="acciones">
        {pausa.length === 0 && <button class="btn" onClick={() => ir('no-pude')}>Hoy no puedo</button>}
        <button class="btn" style={pausa.length ? 'grid-column: 1 / -1' : ''} onClick={() => ir('otro-deporte')}>Hice otro deporte</button>
      </div>

    </>
  );
}

// ───────────── Registrar ─────────────
const NIVELES = {
  Completa: 'Hiciste la rutina entera del día.',
  'Mínima': 'Hiciste solo la mínima: plancha, flexiones y sentadilla (unos 5 minutos).',
  '': 'No indicás el nivel. Es solo una referencia: la racha se calcula con lo que cargues.',
};
const sinTildes = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const ZONAS = [
  { valor: 'Tren superior', texto: 'Superior' }, { valor: 'Tren inferior', texto: 'Inferior' }, { valor: 'Core', texto: 'Core' },
  { valor: 'Cardio', texto: 'Cardio' }, { valor: 'Equilibrio', texto: 'Equilibrio' }, { valor: 'Elongación', texto: 'Elongación' },
];

// Lista de ejercicios en orden alfabético, con búsqueda por nombre o sinónimo.
// El campo muestra el ejercicio elegido; al tocarlo se vacía para buscar y aparece la lista.
export function SelectorEjercicio({ ejercicios, valor, onCambio, opcional = false, etiqueta = 'Ejercicio' }) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [zona, setZona] = useState(null);
  const campo = useRef(null);
  const cierre = useRef(null);
  useEffect(() => () => clearTimeout(cierre.current), []);
  const ordenados = [...ejercicios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const q = sinTildes(busqueda.trim());
  const zonas = ZONAS.filter((z) => ejercicios.some((e) => e.zona === z.valor));
  const filtrados = ordenados
    .filter((e) => !zona || e.zona === zona)
    .filter((e) => !q || [e.nombre, ...(e.sinonimos ?? [])].some((t) => sinTildes(t).includes(q)));
  const lista = opcional && !q && !zona ? [{ id: 0, nombre: 'Sin ejercicio' }, ...filtrados] : filtrados;
  const elegido = ejercicios.find((e) => e.id === valor) ?? (opcional ? { id: 0, nombre: 'Sin ejercicio' } : null);
  const elegir = (id) => { clearTimeout(cierre.current); onCambio(id); setBusqueda(''); setAbierto(false); campo.current?.blur(); };

  return (
    <div class="selector">
      <label>{etiqueta}
        <span class="campo-buscar">
          <input type="text" ref={campo} class={abierto ? '' : 'elegido'} autocomplete="off" autocorrect="off" spellcheck={false}
            role="combobox" aria-expanded={abierto} aria-controls="opciones-ej"
            placeholder={abierto ? 'Buscar ejercicio…' : ''} value={abierto ? busqueda : elegido?.nombre ?? ''}
            onFocus={() => { clearTimeout(cierre.current); setBusqueda(''); setAbierto(true); }}
            onBlur={() => { cierre.current = setTimeout(() => setAbierto(false), 200); }}
            onInput={(e) => setBusqueda(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (lista[0]) elegir(lista[0].id); }
              if (e.key === 'Escape') { setAbierto(false); campo.current?.blur(); }
            }} />
          {!abierto && <span class="cambiar" aria-hidden="true">Cambiar</span>}
        </span>
      </label>
      {abierto && zonas.length > 1 && (
        <div class="zonas" role="group" aria-label="Filtrar por zona">
          {[{ valor: null, texto: 'Todos' }, ...zonas].map((z) => (
            <button type="button" key={z.texto} class={`chip chico ${zona === z.valor ? 'activo' : ''}`} aria-pressed={zona === z.valor}
              onMouseDown={(ev) => ev.preventDefault()} onClick={() => { clearTimeout(cierre.current); setZona(z.valor); campo.current?.focus(); }}>{z.texto}</button>
          ))}
        </div>
      )}
      {abierto && (
        <ul class="opciones-ej" id="opciones-ej" role="listbox" aria-label="Ejercicios">
          {lista.map((e) => (
            <li key={e.id}>
              <button type="button" role="option" aria-selected={e.id === valor} class={e.id === valor ? 'activo' : ''}
                onMouseDown={(ev) => ev.preventDefault()} onClick={() => elegir(e.id)}>
                <span>{e.nombre}</span>{e.id === valor && <Icono nombre="ok" size={18} />}
              </button>
            </li>
          ))}
          {!lista.length && <li class="sub vacio-ej">No hay ejercicios{busqueda ? ` con “${busqueda}”` : ''}{zona ? ` en ${zona}` : ''}.</li>}
        </ul>
      )}
    </div>
  );
}

// Lo que deja el timer al terminar: se lee una sola vez y se borra.
function leerPrecarga(ejercicios) {
  let datos = null;
  try { datos = JSON.parse(sessionStorage.getItem('racha-precarga') ?? 'null'); sessionStorage.removeItem('racha-precarga'); } catch { /* nada */ }
  if (!datos?.items?.length) return { pendientes: [], nivel: null, tipo: null };
  const pendientes = datos.items.map((x) => {
    const ej = ejercicios.find((e) => e.id === x.ejercicio_id);
    const f0 = x.filas[0];
    const valor = ej?.medida === 'Tiempo' ? formatoTiempo(f0.tiempo_seg) : String(f0.repeticiones ?? '');
    return ej && { clave: Math.random(), ej, series: x.filas.length, valor, peso: '', filas: x.filas.map((f) => ({ ...f, ejercicio_id: ej.id })) };
  }).filter(Boolean);
  return { pendientes, nivel: datos.nivel ?? null, tipo: datos.tipo ?? null };
}

export function Registrar({ d, params, recargar, avisar }) {
  const hoy = hoyISO();
  const editar = params?.desde === 'historial'; // modo edición de un día ya cargado
  const [precarga] = useState(() => leerPrecarga(d.ejercicios));
  const fechaInicial = /^\d{4}-\d{2}-\d{2}$/.test(params?.fecha ?? '') && params.fecha <= hoy ? params.fecha : hoy;
  const [fecha, setFecha] = useState(fechaInicial);
  const dia = d.diasPorFecha[fecha];
  const [tipo, setTipo] = useState(precarga.tipo); // null = lo que ya hay o lo programado
  const [nivel, setNivel] = useState(precarga.nivel);
  const [ejId, setEjId] = useState(EJ.FLEXIONES);
  const [series, setSeries] = useState(1);
  const [valor, setValor] = useState('');
  const [peso, setPeso] = useState('');
  const [pendientes, setPendientes] = useState(precarga.pendientes);
  const notasDe = (f) => (editar ? d.diasPorFecha[f]?.notas ?? '' : '');
  const [notas, setNotas] = useState(notasDe(fechaInicial));
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [recien, setRecien] = useState(null); // último agregado, para la pista visual
  const [edicion, setEdicion] = useState(null); // { ejercicioId, ids, valores, peso }
  const temporizador = useRef(null);
  const formulario = useRef(null);
  useEffect(() => () => clearTimeout(temporizador.current), []);

  const ej = d.ejercicios.find((e) => e.id === Number(ejId));
  const tipoActual = tipo ?? (dia && !dia.sin_actividad ? dia.tipo_dia : tipoProgramado(fecha));
  const nivelActual = nivel ?? dia?.nivel ?? '';
  const cargados = d.registros.filter((r) => r.fecha === fecha);
  const grupos = detalleDia(cargados, d.ejercicios);

  function cambiarFecha(v) {
    if (!v || v > hoy) return;
    setFecha(v); setTipo(null); setNivel(null); setEdicion(null);
    setNotas(notasDe(v));
  }

  // Corregir algo de la lista: vuelve al formulario para cambiarlo y agregarlo de nuevo.
  function corregirPendiente(p) {
    setPendientes(pendientes.filter((x) => x !== p));
    setEjId(p.ej.id); setSeries(Math.min(p.series, 4)); setValor(p.valor ?? ''); setPeso(p.peso ?? '');
    formulario.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const distintas = new Set(p.filas.map((f) => f.repeticiones ?? f.tiempo_seg)).size > 1;
    avisar(distintas ? `Eran series distintas (${detallePendiente(p)}). Corregilo y tocá Agregar de nuevo.` : 'Corregilo y tocá Agregar de nuevo.');
  }

  // Lo que entiende el dictado se suma a la lista.
  function agregarDictado(nuevos) {
    setPendientes((prev) => [...prev, ...nuevos]);
    setRecien(nuevos.at(-1).clave);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setRecien(null), 1800);
  }
  function fechaDictada(delta) {
    const f = sumarDias(hoy, delta);
    cambiarFecha(f);
    return `Lo cargo para el ${fechaCorta(f).slice(0, 5)}.`;
  }

  function agregar(e) {
    e.preventDefault();
    setError('');
    const r = filasDeCarga({ fecha, ejercicio: ej, series, valor, peso });
    if (r.error) return setError(r.error);
    const clave = Math.random();
    setPendientes([...pendientes, { clave, ej, series, valor, peso, filas: r.filas }]);
    setValor(''); setPeso(''); setSeries(1);
    setRecien(clave);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setRecien(null), 1800);
    avisar(`${ej.nombre} agregado. Tocá Guardar al terminar.`);
  }

  async function guardar() {
    setError('');
    const filas = pendientes.flatMap((p) => p.filas.map((f) => ({ ...f, fecha })));
    const notasCambiaron = editar ? notas.trim() !== (dia?.notas ?? '').trim() : notas.trim() !== '';
    const diaCambio = filas.length > 0 || notasCambiaron || tipo != null || nivel != null;
    // Al editar un día, Guardar siempre cierra: lo que se borró o corrigió en la lista ya quedó guardado.
    if (!editar && !diaCambio) return setError('No hay nada para guardar.');
    // En edición las notas se reemplazan; al cargar algo nuevo se suman a las que ya había.
    const notasFinal = editar ? notas.trim() || null : [dia?.notas, notas.trim()].filter(Boolean).join('\n') || null;
    setGuardando(true);
    try {
      // Un ejercicio abierto para corregir se guarda también.
      if (edicion) {
        const g = grupos.find((x) => x.ejercicio?.id === edicion.ejercicioId);
        if (g && !(await guardarEdicion(g, false))) { setGuardando(false); return; }
      }
      await guardarRegistros(filas);
      if (diaCambio) await guardarDia(fecha, {
        tipo_dia: tipoActual,
        entrene: filas.length > 0 || cargados.length > 0,
        nivel: nivelActual || null,
        notas: notasFinal,
      }, dia);
      await recargar();
      avisar('Guardado.');
      ir(editar ? `historial?dia=${fecha}` : 'hoy');
    } catch (err) {
      setError(`No se guardó: ${err.message}`);
      setGuardando(false);
    }
  }

  function empezarEdicion(g) {
    const esTiempo = g.ejercicio?.medida === 'Tiempo';
    setEdicion({
      ejercicioId: g.ejercicio?.id,
      ids: g.cargas.map((r) => r.id),
      valores: g.cargas.map((r) => (esTiempo ? formatoTiempo(r.tiempo_seg) : String(r.repeticiones ?? ''))),
      peso: String(g.cargas.map((r) => Number(r.peso_extra_kg)).find(Boolean) ?? ''),
    });
  }

  // Devuelve true si guardó. solo: guardado desde el botón del ejercicio (recarga y avisa).
  async function guardarEdicion(g, solo = true) {
    const valores = edicion.valores.filter((v) => v.trim());
    if (!valores.length) { avisar('Dejá al menos una serie, o borrá el ejercicio.'); return false; }
    const filas = [];
    for (const v of valores) {
      const x = filasDeCarga({ fecha, ejercicio: g.ejercicio, series: 1, valor: v, peso: edicion.peso });
      if (x.error) { avisar(x.error); return false; }
      filas.push(x.filas[0]);
    }
    // La base acepta serie 1 a 4; con una sola carga o más de 4 queda sin número.
    filas.forEach((f, i) => { f.serie = filas.length > 1 && filas.length <= 4 ? i + 1 : null; });
    try {
      await reemplazarCargas(edicion.ids, filas);
      setEdicion(null);
      if (solo) { await recargar(); avisar(`${g.ejercicio?.nombre} corregido.`); }
      return true;
    } catch (err) { avisar(`No se guardó: ${err.message}`); return false; }
  }

  async function borrarGrupo(g) {
    if (!confirm(`¿Borrar ${g.ejercicio?.nombre ?? 'este ejercicio'} (${valorEj(g.ejercicio, g)}) del ${fechaCorta(fecha)}?`)) return;
    try { await reemplazarCargas(g.cargas.map((r) => r.id), []); setEdicion(null); await recargar(); avisar('Ejercicio borrado.'); }
    catch (err) { avisar(`No se borró: ${err.message}`); }
  }

  const cambiarValor = (i, v) => setEdicion({ ...edicion, valores: edicion.valores.map((x, j) => (j === i ? v : x)) });

  return (
    <>
      {editar ? <h2 class="dia-fijo">{fechaLarga(fecha)}</h2> : (
        <>
          <label class="campo-fecha">Día<input type="date" value={fecha} max={hoy} onChange={(e) => cambiarFecha(e.currentTarget.value)} /></label>
          <p class="sub">{fechaLarga(fecha)}</p>
        </>
      )}

      <Dictado d={d} fecha={fecha} hoy={hoy} editar={editar} onAgregar={agregarDictado} onFecha={fechaDictada} autofoco={params?.voz === '1'} />

      {editar && (
        <section class="tarjeta" aria-label="Lo cargado ese día">
          <p class="rotulo">Cargado el {fechaCorta(fecha)}</p>
          {grupos.length === 0 ? <p class="sub">Nada todavía.</p> : grupos.map((g) => {
            const esTiempo = g.ejercicio?.medida === 'Tiempo';
            const abierto = edicion?.ejercicioId === g.ejercicio?.id;
            const pesos = [...new Set(g.cargas.map((r) => Number(r.peso_extra_kg)).filter(Boolean))];
            return (
              <div class="grupo-ej" key={g.ejercicio?.id}>
                <div class="grupo-cabeza">
                  <div class="crece">
                    <strong>{g.ejercicio?.nombre}</strong>
                    <small class="series">
                      {g.cargas.length > 1 ? `${g.cargas.length} series: ${g.cargas.map((r) => valorCarga(g.ejercicio, r, true)).join(' + ')}` : '1 serie'}
                      {pesos.length ? ` · con ${pesos.join('/')} kg` : ''}
                    </small>
                  </div>
                  <span class="total">{valorEj(g.ejercicio, g)}</span>
                  {!abierto && <button class="icono" aria-label={`Editar ${g.ejercicio?.nombre}`} onClick={() => empezarEdicion(g)}><Icono nombre="lapiz" size={18} /></button>}
                  <button class="icono" aria-label={`Borrar ${g.ejercicio?.nombre}`} onClick={() => borrarGrupo(g)}><Icono nombre="borrar" size={18} /></button>
                </div>
                {abierto && (
                  <div class="editor-ej">
                    {edicion.valores.map((v, i) => (
                      <div class="fila-serie" key={i}>
                        <span class="serie">Serie {i + 1}</span>
                        <input aria-label={`Serie ${i + 1}: ${esTiempo ? 'tiempo (m:ss)' : 'repeticiones'}`} inputMode={esTiempo ? 'text' : 'numeric'} placeholder={esTiempo ? '1:00' : '10'} value={v} onInput={(e) => cambiarValor(i, e.currentTarget.value)} />
                        <button class="icono" aria-label={`Quitar serie ${i + 1}`} disabled={edicion.valores.length === 1} onClick={() => setEdicion({ ...edicion, valores: edicion.valores.filter((_, j) => j !== i) })}><Icono nombre="cerrar" size={18} /></button>
                      </div>
                    ))}
                    <button type="button" class="btn secundario" onClick={() => setEdicion({ ...edicion, valores: [...edicion.valores, edicion.valores.at(-1) ?? ''] })}><Icono nombre="mas" size={16} /> Agregar serie</button>
                    <label>Peso extra (kg)<input inputMode="decimal" placeholder="0" value={edicion.peso} onInput={(e) => setEdicion({ ...edicion, peso: e.currentTarget.value })} /></label>
                    <div class="acciones">
                      <button class="btn" onClick={() => setEdicion(null)}>Cancelar</button>
                      <button class="btn primario" onClick={() => guardarEdicion(g)}>Guardar</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {editar && (
        <section class="tarjeta" aria-label="Otros deportes ese día">
          <p class="rotulo">Otros deportes</p>
          {(d.deportesPorFecha[fecha] ?? []).length === 0 && <p class="sub">Ninguno.</p>}
          <DeportesDelDia d={d} fecha={fecha} recargar={recargar} avisar={avisar} desde={`registrar?fecha=${fecha}&desde=historial`} />
          <a class="enlace" href={`#/otro-deporte?fecha=${fecha}&desde=${encodeURIComponent(`registrar?fecha=${fecha}&desde=historial`)}`}><Icono nombre="mas" size={16} /> Agregar otro deporte</a>
        </section>
      )}

      <form class="tarjeta form" onSubmit={agregar} ref={formulario}>
        <p class="rotulo">{editar ? 'Sumar otro ejercicio' : 'Agregar ejercicio'}</p>
        <SelectorEjercicio ejercicios={d.ejercicios} valor={Number(ejId)} onCambio={(id) => { setEjId(id); setValor(''); }} />
        <div class="fila">
          <div class="grupo"><span class="mini">Series</span><Stepper etiqueta="Series" valor={series} min={1} max={4} onCambio={setSeries} /></div>
          <label class="crece">{ej?.medida === 'Tiempo' ? `Tiempo${series > 1 ? ' por serie' : ''} (m:ss)` : `Repeticiones${series > 1 ? ' por serie' : ''}`}
            <input inputMode={ej?.medida === 'Tiempo' ? 'text' : 'numeric'} placeholder={ej?.medida === 'Tiempo' ? '1:30' : '10'} value={valor} onInput={(e) => setValor(e.currentTarget.value)} />
          </label>
        </div>
        <label>Peso extra (kg)<input inputMode="decimal" placeholder="0" value={peso} onInput={(e) => setPeso(e.currentTarget.value)} /></label>
        <button class={`btn secundario ${recien ? 'hecho' : ''}`}>{recien ? <><Icono nombre="ok" size={18} /> {ej?.nombre} agregado</> : `Agregar ${ej?.nombre ?? ''} a la lista`}</button>
      </form>

      {precarga.pendientes.length > 0 && pendientes.length > 0 && <p class="aviso-suave">Esto viene del timer. Revisalo y tocá Guardar.</p>}
      {pendientes.length > 0 && (
        <section class="tarjeta pendientes" aria-label="Por guardar">
          <p class="rotulo">Por guardar ({pendientes.length})</p>
          <ol class="lista-armada">
            {pendientes.map((p) => (
              <li key={p.clave} class={p.clave === recien ? 'nuevo' : ''}>
                <span class="crece">{p.ej.nombre}: {detallePendiente(p)}</span>
                <button class="icono" aria-label={`Corregir ${p.ej.nombre}`} onClick={() => corregirPendiente(p)}><Icono nombre="lapiz" size={18} /></button>
                <button class="icono" aria-label={`Quitar ${p.ej.nombre}`} onClick={() => setPendientes(pendientes.filter((x) => x !== p))}><Icono nombre="borrar" size={18} /></button>
              </li>
            ))}
          </ol>
          <p class="nota">Todavía no está guardado. Tocá Guardar al terminar.</p>
        </section>
      )}

      <section class="tarjeta dia-compacto" aria-label="Tipo de día y nivel">
        <div class="par">
          <span class="mini">Tipo de día</span>
          <Segmentado etiqueta="Tipo de día" opciones={[{ valor: 'Entrenamiento', texto: 'Entrenamiento' }, { valor: 'Descanso', texto: 'Descanso' }]} valor={tipoActual} onCambio={setTipo} />
        </div>
        <div class="par">
          <span class="mini">Nivel</span>
          <Segmentado etiqueta="Nivel" opciones={[{ valor: 'Completa', texto: 'Completa' }, { valor: 'Mínima', texto: 'Mínima' }, { valor: '', texto: 'Sin marcar' }]} valor={nivelActual} onCambio={setNivel} />
        </div>
        <p class="nota">{NIVELES[nivelActual] ?? ''}</p>
      </section>

      <label class="tarjeta">{editar ? 'Notas del día' : 'Notas'}<textarea rows={2} placeholder="Cómo dormiste, comiste, ánimo, hombro…" value={notas} onInput={(e) => setNotas(e.currentTarget.value)} /></label>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="btn primario ancho" disabled={guardando} onClick={guardar}>
        {guardando ? 'Guardando…' : pendientes.length ? `Guardar (${pendientes.length})` : 'Guardar'}
      </button>

      {!editar && grupos.length > 0 && (
        <p class="nota centro">
          El {fechaCorta(fecha).slice(0, 5)} ya guardaste {grupos.length} {grupos.length === 1 ? 'ejercicio' : 'ejercicios'}.{' '}
          <a href={`#/registrar?fecha=${fecha}&desde=historial`}>Ver o corregir</a>
        </p>
      )}
    </>
  );
}

// ───────────── Historial ─────────────
export function Historial({ d, params, recargar, avisar }) {
  const hoy = hoyISO();
  const abrir = params?.dia && params.dia <= hoy ? params.dia : null;
  const [cuantos, setCuantos] = useState(() => (abrir ? Math.max(14, Math.ceil((new Date(hoy) - new Date(abrir)) / 864e5) + 1) : 14));
  const [quitando, setQuitando] = useState(false);
  useEffect(() => {
    if (abrir) document.getElementById(`dia-${abrir}`)?.scrollIntoView({ block: 'start' });
  }, []);
  async function quitar(f, texto) {
    setQuitando(true);
    try { await quitarMarca(d, f); await recargar(); avisar(texto); }
    catch (err) { avisar(`No se guardó: ${err.message}`); }
    finally { setQuitando(false); }
  }
  const racha = calcularRacha(d.totales, hoy);
  const sem = semana(hoy, d.totales, d.diasPorFecha, d.deportesPorFecha);
  const tSem = totalesSemana(d.totales, hoy);
  const dominadas = d.registros.filter((r) => r.ejercicio_id === EJ.DOMINADAS && r.repeticiones);
  const mejor = dominadas.reduce((m, r) => (r.repeticiones > (m?.repeticiones ?? 0) ? r : m), null);
  const primera = [...d.registros.map((r) => r.fecha), ...d.dias.map((x) => x.fecha)].sort()[0] ?? hoy;
  const ultimos = Array.from({ length: cuantos }, (_, i) => sumarDias(hoy, -i)).filter((f) => f >= primera);
  const hayMas = sumarDias(hoy, -cuantos) >= primera;

  return (
    <>
      <TarjetaRacha racha={racha} texto={`${racha.desde ? `Desde el ${fechaLarga(racha.desde).toLowerCase()}. ` : ''}Cuenta si hiciste la mínima o más. Los deportes no cuentan.`} />

      <section class="tarjeta">
        <Semana dias={sem} enlazar />
        <p class="sub">Esta semana: {fijosCumplidos(sem)} de 3 días fijos.</p>
      </section>

      <section class="tarjeta">
        <p class="rotulo">Total de la semana, desde el domingo</p>
        {Object.keys(tSem).length === 0 ? <p class="sub">Todavía nada esta semana.</p> : (
          <ul class="totales">
            {Object.entries(tSem).map(([id, t]) => {
              const e = d.ejercicios.find((x) => x.id === Number(id));
              return <li key={id}><span>{e?.nombre}</span><strong>{valorEj(e, t)}</strong></li>;
            })}
          </ul>
        )}
      </section>

      <section class="tarjeta">
        <p class="rotulo">Mejor serie de dominadas</p>
        {mejor ? <p><strong class="grande">{mejor.repeticiones}</strong> rep · {fechaCorta(mejor.fecha)}</p> : <p class="sub">Sin series cargadas. Cuando registres dominadas, acá aparece tu mejor serie.</p>}
        <p class="nota">La "mejor serie estable" se define en una próxima iteración.</p>
      </section>

      <section class="tarjeta">
        <p class="rotulo">Días · tocá uno para ver el detalle</p>
        <ul class="dias">
          {ultimos.map((f) => {
            const dia = d.diasPorFecha[f];
            const cumple = progresoMinima(d.totales[f] ?? {}).cumple;
            const grupos = detalleDia(d.registros.filter((r) => r.fecha === f), d.ejercicios);
            let etiqueta = dia?.sin_actividad ? 'Sin actividad' : dia?.tipo_dia ?? (grupos.length ? 'Entrenamiento' : f === hoy ? 'Hoy, sin cargar' : '—');
            const deps = d.deportesPorFecha[f] ?? [];
            if (deps.length) etiqueta = dia?.tipo_dia === 'Otro deporte' || !grupos.length ? `Otro deporte: ${deps.map((x) => x.deporte).join(', ')}` : `${etiqueta} + ${deps.map((x) => x.deporte).join(', ')}`;
            if (dia?.tipo_dia === 'No pude entrenar' && dia.motivo) etiqueta += `: ${dia.motivo}`;
            const estado = cumple ? 'hecho' : deps.length || dia?.tipo_dia === 'Otro deporte' ? 'deporte' : dia?.tipo_dia === 'No pude entrenar' ? 'nopude' : '';
            const nombreDia = fechaLarga(f).split(' ')[0].slice(0, 3);
            return (
              <li key={f} id={`dia-${f}`}>
                <details open={f === abrir}>
                  <summary>
                    <span class={`marca-dia ${estado}`} aria-label={cumple ? 'Mínima cumplida' : 'Mínima no cumplida'}>{cumple && <Icono nombre="ok" size={16} />}</span>
                    <span class="dia-fecha">{nombreDia} {fechaCorta(f).slice(0, 5)}</span>
                    <span class="etiqueta">{etiqueta}{dia?.nivel ? ` · ${dia.nivel}` : ''}</span>
                    <span class="chevron"><Icono nombre="abajo" size={18} /></span>
                  </summary>
                  <div class="detalle">
                    {grupos.length === 0 ? <p class="sub">Sin ejercicios cargados.</p> : (
                      <ul class="totales">
                        {grupos.map((g) => {
                          const pesos = [...new Set(g.cargas.map((r) => Number(r.peso_extra_kg)).filter(Boolean))];
                          return (
                            <li key={g.ejercicio?.id}>
                              <span>{g.ejercicio?.nombre}
                                <small class="series">
                                  {g.cargas.length > 1 ? `${g.cargas.length} series: ${g.cargas.map((r) => valorCarga(g.ejercicio, r, true)).join(' + ')}` : '1 serie'}
                                  {pesos.length ? ` · con ${pesos.join('/')} kg` : ''}
                                </small>
                              </span>
                              <strong>{valorEj(g.ejercicio, g)}</strong>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <DeportesDelDia d={d} fecha={f} recargar={recargar} avisar={avisar} desde={`historial?dia=${f}`} />
                    {dia?.hombro && <p class="sub">Hombro con bandas: hecho</p>}
                    {dia?.notas && <p class="sub notas">{dia.notas}</p>}
                    <a class="btn" href={`#/registrar?fecha=${f}&desde=historial`}><Icono nombre="lapiz" size={18} /> {grupos.length ? 'Editar este día' : 'Cargar este día'}</a>
                    <a class="enlace" href={`#/otro-deporte?fecha=${f}&desde=${encodeURIComponent(`historial?dia=${f}`)}`}><Icono nombre="mas" size={16} /> Agregar otro deporte</a>
                    {dia?.tipo_dia === 'No pude entrenar' && (
                      <button class="btn secundario" disabled={quitando} onClick={() => quitar(f, 'Quitado.')}>Quitar "no pude entrenar"</button>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        {hayMas && <button class="btn" onClick={() => setCuantos(cuantos + 14)}>Ver 14 días más</button>}
      </section>
    </>
  );
}

// ───────────── Otro deporte ─────────────
// Sin id: agrega uno nuevo (puede haber varios por día). Con id: edita ese.
export function OtroDeporte({ d, params, recargar, avisar }) {
  const hoy = hoyISO();
  const existente = params?.id ? (d.deportes ?? []).find((x) => String(x.id) === params.id) : null;
  const fecha = existente?.fecha ?? (params?.fecha && params.fecha <= hoy ? params.fecha : hoy);
  const volver = params?.desde ?? 'hoy';
  const dia = d.diasPorFecha[fecha];
  const opciones = ['Vóley playa', 'Fútbol', 'Bici', 'Básquet', 'Running', 'Otro'];
  const previo = existente?.deporte ?? '';
  const [deporte, setDeporte] = useState(previo && !opciones.includes(previo) ? 'Otro' : previo);
  const [otro, setOtro] = useState(previo && !opciones.includes(previo) ? previo : '');
  const [cansancio, setCansancio] = useState(existente?.cansancio ?? null);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const yaHoy = (d.deportesPorFecha[fecha] ?? []).filter((x) => x.id !== existente?.id);

  async function borrar() {
    setOcupado(true);
    try { await borrarDeporteDelDia(d, existente); await recargar(); avisar(`${existente.deporte} borrado.`); ir(volver); }
    catch (err) { setError(`No se borró: ${err.message}`); setOcupado(false); }
  }

  async function guardar() {
    const nombre = deporte === 'Otro' ? otro.trim() : deporte;
    if (!nombre) return setError('Elegí qué hiciste.');
    setOcupado(true);
    try {
      await guardarDeporte({ id: existente?.id, fecha, deporte: nombre, cansancio });
      // El día queda como "Otro deporte" solo si no entrenaste; las notas se suman a las del día.
      const conCargas = d.registros.some((r) => r.fecha === fecha);
      const cambios = {};
      if (!conCargas && dia?.tipo_dia !== 'Otro deporte') Object.assign(cambios, { tipo_dia: 'Otro deporte', motivo: null });
      if (notas.trim()) cambios.notas = [dia?.notas, notas.trim()].filter(Boolean).join('\n');
      if (Object.keys(cambios).length) await guardarDia(fecha, cambios, dia);
      await recargar();
      avisar('Guardado.');
      ir(volver);
    } catch (err) { setError(`No se guardó: ${err.message}`); setOcupado(false); }
  }

  return (
    <>
      <h2>{existente ? `Editar ${existente.deporte}` : fecha === hoy ? 'Hice otro deporte' : `Otro deporte · ${fechaLarga(fecha)}`}</h2>
      {yaHoy.length > 0 && <p class="sub">Ya cargaste: {yaHoy.map((x) => x.deporte).join(', ')}.</p>}
      <section class="tarjeta">
        <p class="rotulo">¿Qué hiciste?</p>
        <Chips etiqueta="Deporte" opciones={opciones} valor={deporte} onCambio={setDeporte} />
        {deporte === 'Otro' && <label>¿Cuál?<input value={otro} onInput={(e) => setOtro(e.currentTarget.value)} /></label>}
      </section>
      <section class="tarjeta">
        <p class="rotulo">Cansancio (opcional)</p>
        <div class="escala" role="group" aria-label="Cansancio">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} class={cansancio === n ? 'activo' : ''} aria-pressed={cansancio === n} onClick={() => setCansancio(cansancio === n ? null : n)}>{n}</button>
          ))}
        </div>
      </section>
      {!existente && <label class="tarjeta">Notas (opcional)<textarea rows={2} value={notas} onInput={(e) => setNotas(e.currentTarget.value)} /></label>}
      <p class="nota">No suma a la racha. Si además hacés la mínima, la racha sigue.</p>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="btn primario ancho" disabled={ocupado} onClick={guardar}>Guardar</button>
      {existente && <button class="btn secundario ancho" disabled={ocupado} onClick={borrar}><Icono nombre="borrar" size={18} /> Borrar {existente.deporte}</button>}
    </>
  );
}

// ───────────── No pude entrenar ─────────────
export function NoPude({ d, params, recargar, avisar }) {
  const hoy = hoyISO();
  const editando = params?.editar && d.diasPorFecha[hoy]?.tipo_dia === 'No pude entrenar';
  const anterior = editando ? pausaDesde(d, hoy) : [];
  const [motivo, setMotivo] = useState(editando ? d.diasPorFecha[hoy].motivo ?? '' : '');
  const [dias, setDias] = useState(editando ? Math.min(anterior.length, 14) : 1);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const fechasConCargas = new Set(d.registros.map((r) => r.fecha));

  async function confirmar() {
    if (!motivo) return setError('Elegí el motivo.');
    try {
      const n = motivo === 'Enfermedad o lesión' ? 1 : dias;
      // Al editar: primero se deshace lo marcado desde hoy y después se marca de nuevo.
      for (const f of anterior) await quitarMarca(d, f);
      for (let i = 0; i < n; i++) {
        const f = sumarDias(hoy, i);
        await guardarDia(f, {
          tipo_dia: 'No pude entrenar', motivo, entrene: fechasConCargas.has(f),
          notas: notas.trim() ? [d.diasPorFecha[f]?.notas, notas.trim()].filter(Boolean).join('\n') : d.diasPorFecha[f]?.notas ?? null,
        }, d.diasPorFecha[f]);
      }
      await recargar();
      avisar(editando ? 'Actualizado.' : 'Anotado. Sin culpa.');
      ir('hoy');
    } catch (err) { setError(`No se guardó: ${err.message}`); }
  }

  return (
    <>
      <p class="sub">Elegí el motivo. Sin culpa: la rutina no se pierde.</p>
      <section class="tarjeta">
        <p class="rotulo">Motivo</p>
        <Chips etiqueta="Motivo" opciones={['Viaje', 'Evento especial', 'Enfermedad o lesión', 'Otro']} valor={motivo} onCambio={setMotivo} />
        <button type="button" class="enlace" onClick={() => ir('otro-deporte')}>Hice otro deporte <Icono nombre="flecha" size={16} /></button>
      </section>
      {motivo !== 'Enfermedad o lesión' && (
        <section class="tarjeta">
          <p class="rotulo">¿Cuántos días, contando hoy?</p>
          <Stepper etiqueta="Días" valor={dias} min={1} max={14} onCambio={setDias} sufijo={dias === 1 ? ' día' : ' días'} />
        </section>
      )}
      <section class="tarjeta">
        <p class="rotulo">Qué pasa con la rutina</p>
        <p class="sub"><strong>Un día:</strong> la rutina pasa al próximo día disponible.</p>
        <p class="sub"><strong>Varios días:</strong> no se arrastra. Cada día te queda la mínima de 5 minutos.</p>
        <p class="sub"><strong>Enfermedad o lesión:</strong> pausa hasta que avises que volviste.</p>
        <p class="nota">Por ahora la app solo anota el día. Las reglas de postergación y la pausa llegan en la próxima iteración.</p>
      </section>
      <label class="tarjeta">Notas (opcional)<textarea rows={2} value={notas} onInput={(e) => setNotas(e.currentTarget.value)} /></label>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="btn primario ancho" onClick={confirmar}>Confirmar</button>
    </>
  );
}
