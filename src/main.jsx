import { render } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import './estilos.css';
import { cargarTodo, cerrarSesion, completarDiasVacios, sb } from './data.js';
import { totalesPorFecha } from './logic.js';
import { Icono, Logo } from './ui.jsx';
import { Acceso, Historial, Hoy, NoPude, OtroDeporte, Registrar } from './pantallas.jsx';
import { Entrenar, Rutinas } from './entrenar.jsx';
import { Usuarios } from './admin.jsx';

const VERSION = __VERSION__;

const PANTALLAS = {
  hoy: { titulo: 'Hoy', comp: Hoy },
  entrenar: { titulo: 'Entrenar', comp: Entrenar },
  registrar: { titulo: 'Registrar', comp: Registrar },
  historial: { titulo: 'Historial', comp: Historial },
  'otro-deporte': { titulo: 'Otro deporte', comp: OtroDeporte },
  'no-pude': { titulo: 'No pude entrenar', comp: NoPude },
  rutinas: { titulo: 'Rutinas', comp: Rutinas },
  usuarios: { titulo: 'Usuarios', comp: Usuarios },
};
const BARRA = ['hoy', 'entrenar', 'registrar', 'historial'];

const hashActual = () => location.hash.replace(/^#\/?/, '');
const rutaActual = () => hashActual().split('?')[0] || 'hoy';
const paramsActuales = () => Object.fromEntries(new URLSearchParams(hashActual().split('?')[1] ?? ''));

function App() {
  const [ruta, setRuta] = useState(rutaActual());
  const [params, setParams] = useState(paramsActuales());
  const [sesion, setSesion] = useState(undefined); // undefined = averiguando
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const [aviso, setAviso] = useState('');
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    const f = () => { setRuta(rutaActual()); setParams(paramsActuales()); setMenu(false); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const avisar = useCallback((t) => { setAviso(t); setTimeout(() => setAviso(''), 2500); }, []);

  const recargar = useCallback(async () => {
    try {
      setError('');
      setDatos(await cargarTodo());
    } catch (e) {
      setError(`No se pudieron traer los datos: ${e.message}`);
    }
  }, []);

  // Al entrar: completa días vacíos y carga todo.
  const userId = sesion?.user?.id;
  useEffect(() => {
    if (!userId) { setDatos(null); return; }
    (async () => {
      try {
        const d = await cargarTodo();
        const n = await completarDiasVacios(d);
        setDatos(n ? await cargarTodo() : d);
      } catch (e) { setError(`No se pudieron traer los datos: ${e.message}`); }
    })();
  }, [userId]);

  // Si la app queda abierta de un día para otro, al volver a primer plano se refresca.
  useEffect(() => {
    if (!userId) return;
    const f = () => { if (document.visibilityState === 'visible') recargar(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [userId, recargar]);

  // Actualizar: trae los datos de nuevo y, si hay una versión nueva publicada, recarga la app.
  async function actualizar() {
    setActualizando(true);
    try {
      const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) {
        const { version } = await r.json();
        if (version && version !== VERSION) { location.reload(); return; }
      }
    } catch { /* sin conexión o en desarrollo */ }
    await recargar();
    setActualizando(false);
    avisar('Datos actualizados.');
  }

  const vista = useMemo(() => {
    if (!datos) return null;
    const diasPorFecha = Object.fromEntries(datos.dias.map((x) => [x.fecha, x]));
    const deportesPorFecha = {};
    for (const x of datos.deportes ?? []) (deportesPorFecha[x.fecha] ??= []).push(x);
    return { ...datos, totales: totalesPorFecha(datos.registros), diasPorFecha, deportesPorFecha };
  }, [datos]);

  if (sesion === undefined) return <div class="cargando"><Logo size={56} /></div>;
  if (!sesion) return <Acceso modo={ruta === 'crear-cuenta' ? 'crear' : 'entrar'} />;

  const pantalla = PANTALLAS[ruta] ?? PANTALLAS.hoy;
  const Comp = pantalla.comp;
  const esSecundaria = (!BARRA.includes(ruta) && PANTALLAS[ruta]) || !!params.desde;

  return (
    <div class="app">
      <header class="cabecera">
        {esSecundaria
          ? <a class="icono" href={PANTALLAS[params.desde] ? `#/${params.desde}` : '#/hoy'} aria-label="Volver"><Icono nombre="volver" /></a>
          : <Logo size={30} />}
        <h1>{pantalla.titulo}</h1>
        <button class="icono" aria-label="Actualizar" disabled={actualizando} onClick={actualizar}><span class={actualizando ? 'gira' : ''}><Icono nombre="actualizar" /></span></button>
        <button class="icono" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}><Icono nombre="menu" /></button>
      </header>

      <main class="contenido">
        {error && <p class="error" role="alert">{error} <button class="enlace" onClick={recargar}>Reintentar</button></p>}
        {vista ? <Comp key={hashActual()} d={vista} params={params} recargar={recargar} avisar={avisar} /> : !error && <p class="sub centro">Cargando…</p>}
      </main>

      <nav class="barra" aria-label="Secciones">
        {BARRA.map((r) => (
          <a key={r} href={`#/${r}`} class={ruta === r ? 'activo' : ''} aria-current={ruta === r ? 'page' : undefined}>
            <Icono nombre={r} /><span>{PANTALLAS[r].titulo}</span>
          </a>
        ))}
      </nav>

      {menu && (
        <div class="velo" onClick={() => setMenu(false)}>
          <aside class="menu" role="dialog" aria-label="Menú" onClick={(e) => e.stopPropagation()}>
            <div class="menu-cabeza"><strong>Menú</strong><button class="icono" aria-label="Cerrar menú" onClick={() => setMenu(false)}><Icono nombre="cerrar" /></button></div>
            <nav>
              {['hoy', 'entrenar', 'registrar', 'historial'].map((r) => <a key={r} href={`#/${r}`}>{PANTALLAS[r].titulo}</a>)}
              <hr />
              <a href="#/registrar?voz=1">Contar lo que hice</a>
              <a href="#/rutinas">Rutinas</a>
              <a href="#/otro-deporte">Hice otro deporte</a>
              <a href="#/no-pude">No pude entrenar</a>
              {datos?.esAdmin && <><hr /><a href="#/usuarios">Usuarios (admin)</a></>}
            </nav>
            <div class="menu-pie">
              <p class="sub">Sesión iniciada como <strong>{datos?.usuario || '…'}</strong></p>
              <button class="btn" onClick={async () => { setMenu(false); await cerrarSesion(); location.hash = '#/entrar'; }}>Cerrar sesión</button>
              <p class="nota">Versión {VERSION}</p>
            </div>
          </aside>
        </div>
      )}

      {aviso && <div class="aviso" role="status">{aviso}</div>}
    </div>
  );
}

render(<App />, document.getElementById('app'));
