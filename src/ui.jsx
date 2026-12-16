// Piezas visuales compartidas.

export function Logo({ size = 28, fondo = '#B93A0B', trazo = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill={fondo} />
      <path d="M18 34 L32 20 L46 34" fill="none" stroke={trazo} stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="15" y="43" width="34" height="6" rx="3" fill={trazo} />
    </svg>
  );
}

const trazos = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  actualizar: <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  hoy: <path d="M4 8h16M8 3v3M16 3v3M5 5h14v15H5z" />,
  entrenar: <path d="M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" />,
  registrar: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  historial: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  ok: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  borrar: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  mas: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  flecha: <path d="M5 12h14M13 6l6 6-6 6" />,
  volver: <path d="M19 12H5M11 18l-6-6 6-6" />,
  pausa: <path d="M8 5v14M16 5v14" />,
  play: <path d="M7 4.5v15l12-7.5z" />,
  saltar: <path d="M6 5l8 7-8 7zM18 5v14" />,
  abajo: <path d="M6 9l6 6 6-6" />,
  lapiz: <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  medalla: <path d="M8 3h8l-2 6h-4zM12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 12.5l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 14.8l2-.3z" />,
};

export function Icono({ nombre, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {trazos[nombre]}
    </svg>
  );
}

export function Chips({ opciones, valor, onCambio, etiqueta }) {
  return (
    <div class="chips" role="group" aria-label={etiqueta}>
      {opciones.map((o) => {
        const v = typeof o === 'string' ? o : o.valor;
        const t = typeof o === 'string' ? o : o.texto;
        return (
          <button type="button" key={v} class={`chip ${valor === v ? 'activo' : ''}`} aria-pressed={valor === v} onClick={() => onCambio(v)}>
            {t}
          </button>
        );
      })}
    </div>
  );
}

// Botones pegados tipo interruptor (2 o 3 opciones), más discretos que los chips.
export function Segmentado({ opciones, valor, onCambio, etiqueta }) {
  return (
    <div class="segmentado chico" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button type="button" key={o.valor} class={valor === o.valor ? 'activo' : ''} aria-pressed={valor === o.valor} onClick={() => onCambio(o.valor)}>{o.texto}</button>
      ))}
    </div>
  );
}

export function Semana({ dias, enlazar = false }) {
  return (
    <ol class="semana" aria-label="Semana de domingo a sábado">
      {dias.map((d) => {
        const estado = d.cumple ? 'hecho' : d.otroDeporte ? 'deporte' : d.noPude ? 'nopude' : '';
        const desc = `${d.letra}${d.fijo ? ', día fijo' : ''}${d.cumple ? ', mínima cumplida' : ''}${d.otroDeporte ? ', otro deporte' : ''}${d.noPude ? ', no pudo entrenar' : ''}${d.hoy ? ', hoy' : ''}`;
        return (
          <li key={d.fecha} class={`dia ${estado} ${d.hoy ? 'hoy' : ''} ${d.fijo ? 'fijo' : ''} ${d.futuro ? 'futuro' : ''}`} aria-label={enlazar && !d.futuro ? undefined : desc}>
            {enlazar && !d.futuro ? (
              <a class="enlace-dia" href={`#/historial?dia=${d.fecha}`} aria-label={`${desc}. Ver detalle`}>
                <span class="letra">{d.letra}</span>
                <span class="punto">{d.cumple ? <Icono nombre="ok" size={16} /> : null}</span>
              </a>
            ) : (
              <>
                <span class="letra">{d.letra}</span>
                <span class="punto">{d.cumple ? <Icono nombre="ok" size={16} /> : null}</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Stepper({ valor, min, max, onCambio, sufijo = '', etiqueta }) {
  return (
    <div class="stepper" role="group" aria-label={etiqueta}>
      <button type="button" aria-label="Menos" disabled={valor <= min} onClick={() => onCambio(valor - 1)}><Icono nombre="menos" /></button>
      <span class="valor">{valor}{sufijo}</span>
      <button type="button" aria-label="Más" disabled={valor >= max} onClick={() => onCambio(valor + 1)}><Icono nombre="mas" /></button>
    </div>
  );
}
