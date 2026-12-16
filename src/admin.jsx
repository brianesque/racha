// Usuarios (solo admin): ver quién usa la app, desactivar o borrar cuentas.
import { useEffect, useState } from 'preact/hooks';
import { Icono } from './ui.jsx';
import { activarUsuario, borrarUsuario, listarUsuarios } from './data.js';
import { fechaCorta } from './logic.js';

const fecha = (ts) => (ts ? fechaCorta(String(ts).slice(0, 10)) : 'nunca');

export function Usuarios({ d, avisar }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(null);

  async function traer() {
    try { setLista(await listarUsuarios()); setError(''); }
    catch (err) { setError(`No se pudo traer la lista: ${err.message}`); }
  }
  useEffect(() => { if (d.esAdmin) traer(); }, []);

  if (!d.esAdmin) return <p class="sub">Esta pantalla es solo para el administrador.</p>;

  async function cambiar(u) {
    const desactivar = u.activo;
    if (desactivar && !confirm(`¿Desactivar a ${u.usuario}? No va a poder entrar hasta que lo actives. Sus datos quedan guardados.`)) return;
    setOcupado(u.id);
    try { await activarUsuario(u.id, !desactivar); await traer(); avisar(`${u.usuario} ${desactivar ? 'desactivado' : 'activado'}.`); }
    catch (err) { avisar(`No se pudo: ${err.message}`); }
    finally { setOcupado(null); }
  }
  async function borrar(u) {
    if (!confirm(`¿Borrar la cuenta ${u.usuario} y todos sus datos (${u.cargas} cargas)? No se puede deshacer.`)) return;
    setOcupado(u.id);
    try { await borrarUsuario(u.id); await traer(); avisar(`${u.usuario} borrado.`); }
    catch (err) { avisar(`No se pudo: ${err.message}`); }
    finally { setOcupado(null); }
  }

  const activos = lista?.filter((u) => u.activo).length ?? 0;
  return (
    <>
      {error && <p class="error" role="alert">{error}</p>}
      {!lista && !error && <p class="sub">Cargando…</p>}
      {lista && <p class="sub">{lista.length} {lista.length === 1 ? 'cuenta' : 'cuentas'}, {activos} {activos === 1 ? 'activa' : 'activas'}.</p>}
      {lista?.map((u) => {
        const yo = u.usuario === d.usuario;
        return (
          <section class={`tarjeta usuario ${u.activo ? '' : 'inactivo'}`} key={u.id} aria-label={u.usuario}>
            <div class="usuario-cabeza">
              <strong class="crece">{u.usuario}{yo ? ' (vos)' : ''}</strong>
              {u.es_admin && <span class="etiqueta">admin</span>}
              <span class={`etiqueta ${u.activo ? 'activa' : 'apagada'}`}>{u.activo ? 'Activo' : 'Desactivado'}</span>
            </div>
            <p class="nota">Creada {fecha(u.creado)} · último ingreso {fecha(u.ultimo_ingreso)} · {u.cargas} {Number(u.cargas) === 1 ? 'carga' : 'cargas'}{u.ultima_carga ? ` (última ${fecha(u.ultima_carga)})` : ''}</p>
            {!yo && !u.es_admin && (
              <div class="acciones">
                <button class="btn" disabled={ocupado === u.id} onClick={() => cambiar(u)}>{u.activo ? 'Desactivar' : 'Activar'}</button>
                <button class="btn peligro" disabled={ocupado === u.id} onClick={() => borrar(u)}><Icono nombre="borrar" size={18} /> Borrar</button>
              </div>
            )}
          </section>
        );
      })}
      {lista && <p class="nota">Desactivar: no puede volver a entrar y se le cierra la sesión (puede tardar hasta 1 hora en cortarse). Borrar elimina la cuenta y todo lo que cargó.</p>}
    </>
  );
}
