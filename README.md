# Racha

Web app instalable para llevar el entrenamiento de calistenia: un poco cada día.

- **App:** se publica sola en GitHub Pages con cada push a `main`.
- **Datos:** Supabase (plan gratis), con reglas por fila: cada usuario ve solo lo suyo.
- **Cuentas:** usuario y contraseña, sin mail. La función `crear-cuenta` da de alta y guarda la contraseña en `credenciales` (visible solo desde el panel de Supabase).

## Desarrollo

```bash
npm install
npm run dev          # http://localhost:5173  (con ?demo usa datos en memoria, sin backend)
npm test             # reglas de negocio
npm run build
```

## Instalar en el iPhone
Abrí la dirección de la app en Safari → Compartir → **Agregar a pantalla de inicio**. Abrila siempre desde ese ícono.

Ver [ROADMAP.md](ROADMAP.md) para lo que viene.
