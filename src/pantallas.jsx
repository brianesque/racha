import { useState } from 'preact/hooks';
import { Chips, Icono, Logo, Semana, Stepper } from './ui.jsx';
import {
  EJ, calcularRacha, esDiaFijo, fechaCorta, fechaLarga, filasDeCarga, fijosCumplidos, formatoTiempo,
  hoyISO, progresoMinima, semana, sumarDias, tipoProgramado, totalesSemana,
} from './logic.js';
import { borrarRegistro, crearCuenta, guardarDia, guardarRegistros, iniciarSesion } from './data.js';

const ir = (ruta) => { location.hash = `#/${ruta}`; };
const valorEj = (ej, t) => (ej.medida === 'Tiempo' ? formatoTiempo(t.seg) : `${t.rep} rep`);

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

// ───────────── Hoy ─────────────
export function Hoy({ d, recargar, avisar }) {
  const hoy = hoyISO();
  const dia = d.diasPorFecha[hoy];
  const prog = progresoMinima(d.totales[hoy]);
  const racha = calcularRacha(d.totales, hoy);
  const sem = semana(hoy, d.totales, d.diasPorFecha);
  const fijo = esDiaFijo(hoy);
  const tipo = dia?.tipo_dia ?? tipoProgramado(hoy);
  const [guardandoHombro, setGH] = useState(false);

  async function marcarHombro(e) {
    const valor = e.currentTarget.checked;
    setGH(true);
    try { await guardarDia(hoy, { hombro: valor }, dia); await recargar(); }
    catch (err) { avisar(`No se guardó: ${err.message}`); }
    finally { setGH(false); }
  }

  return (
    <>
      <p class="fecha">{fechaLarga(hoy)} · <span class={fijo ? 'acento' : ''}>{tipo === 'Entrenamiento' ? 'día de entrenamiento' : tipo.toLowerCase()}</span></p>

      <section class="tarjeta racha" aria-label="Racha">
        <div>
          <p class="rotulo">Racha actual</p>
          <p class="numero">{racha.dias} <span>{racha.dias === 1 ? 'día' : 'días'}</span></p>
        </div>
        <p class="sub">{racha.hoyCumple ? 'Hoy ya suma.' : racha.dias ? 'Hacé la mínima hoy para que siga.' : 'Hacé la mínima hoy para empezarla.'}</p>
      </section>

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

      <section class="tarjeta" aria-label="Semana">
        <Semana dias={sem} />
        <p class="sub">Esta semana: {fijosCumplidos(sem)} de 3 días fijos (domingo, martes y jueves).</p>
      </section>

      {fijo && (
        <label class="tarjeta check">
          <input type="checkbox" checked={!!dia?.hombro} disabled={guardandoHombro} onChange={marcarHombro} />
          <span><strong>Hombro con bandas</strong><br /><span class="sub">Hoy toca. Marcalo cuando lo hagas.</span></span>
        </label>
      )}

      <div class="acciones">
        <button class="btn" onClick={() => ir('no-pude')}>Hoy no puedo</button>
        <button class="btn" onClick={() => ir('otro-deporte')}>Hice otro deporte</button>
      </div>
      <p class="nota centro">Las rutinas sugeridas llegan en la próxima iteración.</p>
    </>
  );
}

// ───────────── Registrar ─────────────
export function Registrar({ d, recargar, avisar }) {
  const hoy = hoyISO();
  const [fecha, setFecha] = useState(hoy);
  const dia = d.diasPorFecha[fecha];
  const [tipo, setTipo] = useState(null); // null = lo que ya hay o lo programado
  const [nivel, setNivel] = useState(null);
  const [ejId, setEjId] = useState(EJ.FLEXIONES);
  const [series, setSeries] = useState(1);
  const [valor, setValor] = useState('');
  const [peso, setPeso] = useState('');
  const [pendientes, setPendientes] = useState([]);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const ej = d.ejercicios.find((e) => e.id === Number(ejId));
  const tipoActual = tipo ?? (dia && !dia.sin_actividad ? dia.tipo_dia : tipoProgramado(fecha));
  const nivelActual = nivel ?? dia?.nivel ?? '';
  const cargados = d.registros.filter((r) => r.fecha === fecha);
  const totalesDia = d.totales[fecha] ?? {};

  function cambiarFecha(v) {
    if (!v || v > hoy) return;
    setFecha(v); setTipo(null); setNivel(null);
  }

  function agregar(e) {
    e.preventDefault();
    setError('');
    const r = filasDeCarga({ fecha, ejercicio: ej, series, valor, peso });
    if (r.error) return setError(r.error);
    setPendientes([...pendientes, { clave: Math.random(), ej, series, valor, peso, filas: r.filas }]);
    setValor(''); setPeso(''); setSeries(1);
  }

  async function guardar() {
    setError('');
    const filas = pendientes.flatMap((p) => p.filas.map((f) => ({ ...f, fecha })));
    if (!filas.length && !notas.trim() && tipo == null && nivel == null) return setError('No hay nada para guardar.');
    setGuardando(true);
    try {
      await guardarRegistros(filas);
      const notasFinal = notas.trim() ? [dia?.notas, notas.trim()].filter(Boolean).join('\n') : dia?.notas ?? null;
      await guardarDia(fecha, {
        tipo_dia: tipoActual,
        entrene: filas.length > 0 || cargados.length > 0,
        nivel: nivelActual || null,
        notas: notasFinal,
      }, dia);
      setPendientes([]); setNotas(''); setTipo(null); setNivel(null);
      await recargar();
      avisar('Guardado.');
    } catch (err) {
      setError(`No se guardó: ${err.message}`);
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(r) {
    const e = d.ejercicios.find((x) => x.id === r.ejercicio_id);
    if (!confirm(`¿Borrar ${e?.nombre ?? 'esta carga'} (${e?.medida === 'Tiempo' ? formatoTiempo(r.tiempo_seg) : `${r.repeticiones} rep`})?`)) return;
    try { await borrarRegistro(r.id); await recargar(); avisar('Carga borrada.'); }
    catch (err) { avisar(`No se borró: ${err.message}`); }
  }

  return (
    <>
      <label class="campo-fecha">Día<input type="date" value={fecha} max={hoy} onChange={(e) => cambiarFecha(e.currentTarget.value)} /></label>
      <p class="sub">{fechaLarga(fecha)}</p>

      <section class="tarjeta">
        <p class="rotulo">Tipo de día</p>
        <Chips etiqueta="Tipo de día" opciones={['Entrenamiento', 'Descanso']} valor={tipoActual} onCambio={setTipo} />
        <p class="rotulo">Nivel</p>
        <Chips etiqueta="Nivel" opciones={[{ valor: 'Completa', texto: 'Completa' }, { valor: 'Mínima', texto: 'Mínima' }, { valor: '', texto: 'Sin marcar' }]} valor={nivelActual} onCambio={setNivel} />
      </section>

      <form class="tarjeta form" onSubmit={agregar}>
        <p class="rotulo">Agregar ejercicio</p>
        <label>Ejercicio
          <select value={ejId} onChange={(e) => { setEjId(Number(e.currentTarget.value)); setValor(''); }}>
            {d.ejercicios.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </label>
        <div class="fila">
          <div class="grupo"><span class="mini">Series</span><Stepper etiqueta="Series" valor={series} min={1} max={4} onCambio={setSeries} /></div>
          <label class="crece">{ej?.medida === 'Tiempo' ? `Tiempo${series > 1 ? ' por serie' : ''} (m:ss)` : `Repeticiones${series > 1 ? ' por serie' : ''}`}
            <input inputMode={ej?.medida === 'Tiempo' ? 'text' : 'numeric'} placeholder={ej?.medida === 'Tiempo' ? '1:30' : '10'} value={valor} onInput={(e) => setValor(e.currentTarget.value)} />
          </label>
        </div>
        <label>Peso extra (kg)<input inputMode="decimal" placeholder="0" value={peso} onInput={(e) => setPeso(e.currentTarget.value)} /></label>
        <button class="btn">Agregar a la lista</button>
      </form>

      {pendientes.length > 0 && (
        <section class="tarjeta" aria-label="Por guardar">
          <p class="rotulo">Por guardar</p>
          <ul class="lista">
            {pendientes.map((p) => (
              <li key={p.clave}>
                <span>{p.ej.nombre}: {p.series > 1 ? `${p.series} × ` : ''}{p.ej.medida === 'Tiempo' ? formatoTiempo(p.filas[0].tiempo_seg) : `${p.filas[0].repeticiones} rep`}{p.filas[0].peso_extra_kg ? ` con ${p.filas[0].peso_extra_kg} kg` : ''}</span>
                <button class="icono" aria-label={`Quitar ${p.ej.nombre}`} onClick={() => setPendientes(pendientes.filter((x) => x !== p))}><Icono nombre="cerrar" size={18} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <label class="tarjeta">Notas<textarea rows={2} placeholder="Cómo dormiste, comiste, ánimo, hombro…" value={notas} onInput={(e) => setNotas(e.currentTarget.value)} /></label>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="btn primario ancho" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>

      <section class="tarjeta" aria-label="Ya cargado ese día">
        <p class="rotulo">Ya cargado el {fechaCorta(fecha)}</p>
        {cargados.length === 0 ? <p class="sub">Nada todavía.</p> : (
          <>
            <ul class="totales">
              {Object.entries(totalesDia).map(([id, t]) => {
                const e = d.ejercicios.find((x) => x.id === Number(id));
                return <li key={id}><span>{e?.nombre}</span><strong>{valorEj(e, t)}</strong></li>;
              })}
            </ul>
            <details>
              <summary>Ver cada carga ({cargados.length})</summary>
              <ul class="lista">
                {cargados.map((r) => {
                  const e = d.ejercicios.find((x) => x.id === r.ejercicio_id);
                  return (
                    <li key={r.id}>
                      <span>{e?.nombre}{r.serie ? ` · serie ${r.serie}` : ''}: {e?.medida === 'Tiempo' ? formatoTiempo(r.tiempo_seg) : `${r.repeticiones} rep`}{Number(r.peso_extra_kg) ? ` · ${r.peso_extra_kg} kg` : ''}</span>
                      <button class="icono" aria-label={`Borrar ${e?.nombre}`} onClick={() => borrar(r)}><Icono nombre="borrar" size={18} /></button>
                    </li>
                  );
                })}
              </ul>
            </details>
          </>
        )}
        {dia?.notas && <p class="sub notas">Notas: {dia.notas}</p>}
      </section>
    </>
  );
}

// ───────────── Historial ─────────────
export function Historial({ d }) {
  const hoy = hoyISO();
  const racha = calcularRacha(d.totales, hoy);
  const sem = semana(hoy, d.totales, d.diasPorFecha);
  const tSem = totalesSemana(d.totales, hoy);
  const dominadas = d.registros.filter((r) => r.ejercicio_id === EJ.DOMINADAS && r.repeticiones);
  const mejor = dominadas.reduce((m, r) => (r.repeticiones > (m?.repeticiones ?? 0) ? r : m), null);
  const primera = [...d.registros.map((r) => r.fecha), ...d.dias.map((x) => x.fecha)].sort()[0] ?? hoy;
  const ultimos = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, -i)).filter((f) => f >= primera);

  return (
    <>
      <section class="tarjeta racha">
        <div>
          <p class="rotulo">Racha actual</p>
          <p class="numero">{racha.dias} <span>{racha.dias === 1 ? 'día' : 'días'}</span></p>
        </div>
        <p class="sub">{racha.desde ? `Desde el ${fechaLarga(racha.desde).toLowerCase()}. ` : ''}Cuenta si hiciste la mínima o más. Los deportes no cuentan.</p>
      </section>

      <section class="tarjeta">
        <Semana dias={sem} />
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
        <p class="rotulo">Últimos 14 días</p>
        <ul class="dias">
          {ultimos.map((f) => {
            const dia = d.diasPorFecha[f];
            const tot = d.totales[f] ?? {};
            const cumple = progresoMinima(tot).cumple;
            const resumen = Object.entries(tot).map(([id, t]) => {
              const e = d.ejercicios.find((x) => x.id === Number(id));
              return `${e?.nombre} ${valorEj(e, t)}`;
            }).join(' · ');
            let etiqueta = dia?.sin_actividad ? 'Sin actividad' : dia?.tipo_dia ?? (f === hoy ? 'Hoy' : '—');
            if (dia?.tipo_dia === 'Otro deporte' && dia.deporte) etiqueta += `: ${dia.deporte}`;
            if (dia?.tipo_dia === 'No pude entrenar' && dia.motivo) etiqueta += `: ${dia.motivo}`;
            return (
              <li key={f} class={cumple ? 'ok' : ''}>
                <div class="cabeza"><span>{fechaCorta(f).slice(0, 5)} {fechaLarga(f).split(' ')[0].slice(0, 3)}</span><span class="etiqueta">{etiqueta}</span>{cumple && <span class="sello"><Icono nombre="ok" size={14} /> Mínima</span>}</div>
                {resumen && <p class="sub">{resumen}</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

// ───────────── Otro deporte ─────────────
export function OtroDeporte({ d, recargar, avisar }) {
  const hoy = hoyISO();
  const dia = d.diasPorFecha[hoy];
  const [deporte, setDeporte] = useState(dia?.deporte ?? '');
  const [otro, setOtro] = useState('');
  const [cansancio, setCansancio] = useState(dia?.cansancio ?? 5);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const opciones = ['Vóley playa', 'Fútbol', 'Bici', 'Básquet', 'Running', 'Otro'];

  async function guardar() {
    const nombre = deporte === 'Otro' ? otro.trim() : deporte;
    if (!nombre) return setError('Elegí qué hiciste.');
    try {
      await guardarDia(hoy, {
        tipo_dia: 'Otro deporte', deporte: nombre, cansancio,
        notas: notas.trim() ? [dia?.notas, notas.trim()].filter(Boolean).join('\n') : dia?.notas ?? null,
      }, dia);
      await recargar();
      avisar('Guardado.');
      ir('hoy');
    } catch (err) { setError(`No se guardó: ${err.message}`); }
  }

  return (
    <>
      <h2>Hoy hice otro deporte</h2>
      <section class="tarjeta">
        <p class="rotulo">¿Qué hiciste?</p>
        <Chips etiqueta="Deporte" opciones={opciones} valor={opciones.includes(deporte) ? deporte : deporte ? 'Otro' : ''} onCambio={setDeporte} />
        {deporte === 'Otro' && <label>¿Cuál?<input value={otro} onInput={(e) => setOtro(e.currentTarget.value)} /></label>}
      </section>
      <section class="tarjeta">
        <p class="rotulo">Cansancio de 1 a 10</p>
        <div class="escala" role="group" aria-label="Cansancio">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} class={cansancio === n ? 'activo' : ''} aria-pressed={cansancio === n} onClick={() => setCansancio(n)}>{n}</button>
          ))}
        </div>
        <p class="sub">1 = fresco · 10 = agotado</p>
      </section>
      <label class="tarjeta">Notas (opcional)<textarea rows={2} value={notas} onInput={(e) => setNotas(e.currentTarget.value)} /></label>
      <p class="nota">No suma a la racha. Si además hacés la mínima, la racha sigue.</p>
      {error && <p class="error" role="alert">{error}</p>}
      <button class="btn primario ancho" onClick={guardar}>Guardar</button>
    </>
  );
}

// ───────────── No pude entrenar ─────────────
export function NoPude({ d, recargar, avisar }) {
  const hoy = hoyISO();
  const [motivo, setMotivo] = useState('');
  const [dias, setDias] = useState(1);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState('');
  const fechasConCargas = new Set(d.registros.map((r) => r.fecha));

  async function confirmar() {
    if (!motivo) return setError('Elegí el motivo.');
    try {
      const n = motivo === 'Enfermedad o lesión' ? 1 : dias;
      for (let i = 0; i < n; i++) {
        const f = sumarDias(hoy, i);
        await guardarDia(f, {
          tipo_dia: 'No pude entrenar', motivo, entrene: fechasConCargas.has(f),
          notas: notas.trim() ? [d.diasPorFecha[f]?.notas, notas.trim()].filter(Boolean).join('\n') : d.diasPorFecha[f]?.notas ?? null,
        }, d.diasPorFecha[f]);
      }
      await recargar();
      avisar('Anotado. Sin culpa.');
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

// ───────────── Entrenar (próxima etapa) ─────────────
export function Entrenar() {
  return (
    <section class="tarjeta vacio">
      <h2>Timer de intervalos</h2>
      <p class="sub">El timer (modos Tiempo y Rondas) llega en la próxima etapa. Mientras tanto, cargá lo que hiciste a mano.</p>
      <button class="btn primario" onClick={() => ir('registrar')}>Cargar sin cronómetro</button>
    </section>
  );
}
