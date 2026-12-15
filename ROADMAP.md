# Roadmap de Racha

Actualizado: 15/12/2026.

## Iteración 1 (esta): base testeable
- Cuentas con usuario y contraseña, sin mail; sesión abierta hasta Cerrar sesión.
- **Hoy:** fecha, tipo de día, racha, progreso de la mínima, semana D–S, casilla de hombro en días fijos, "Hoy no puedo", "Hice otro deporte".
- **Registrar** por formulario: ejercicio (buscador alfabético con sinónimos), series (1–4), repeticiones o tiempo, peso extra, notas, tipo de día y nivel. Cargar días anteriores. Desde el Historial se edita o borra cada ejercicio entero de un día.
- **Historial:** racha, semana, totales de la semana, mejor serie de dominadas, últimos 14 días.
- **Otro deporte** y **No pude entrenar:** anotan el día (sin reglas de postergación todavía).
- Días vacíos completados al abrir ("sin actividad"); botón Actualizar (datos + versión nueva).
- Supabase gratis con reglas por usuario; latido cada 3 días para evitar la pausa.

### Reglas confirmadas
- La racha cuenta el día en que el total del día llega a la mínima: 1 min de plancha, 40 flexiones y 1 min de sentadilla isométrica. Siempre hace falta la mínima.
- Otro deporte (vóley, básquet, running, etc.) no cuenta para la racha.
- Días fijos: domingo, martes y jueves. La mínima un día no fijo suma a la racha pero no a los 3 fijos.

## Próximas iteraciones

### 2. Rutinas y timer
- Biblioteca de rutinas (Plan A afuera, Plan B en casa, filtros Todas/Afuera/Casa) y rutina sugerida en Hoy con "Empezar" y "Cambiar rutina". La biblioteca real la pasa Brian.
- Cada usuario arma sus propias rutinas sobre el catálogo común.
- Timer de intervalos (modos Tiempo y Rondas; trabajo/descanso/rondas; cuenta previa, aviso a mitad, pitidos; pausa al salir). Al terminar lleva a Registrar.
- Circuito por repeticiones (5-10-15) con contador de rondas.

### 3. Reglas de "No pude entrenar"
- La rutina pasa al próximo día hábil, máximo 1 día, salvo viaje o enfermedad.
- Viaje de varios días: cada día sugiere la mínima.
- Enfermedad o lesión: pausa indefinida sin acumular; botón "Ya puedo volver" que empieza con la mínima (propuesta, a confirmar). Definir si la pausa congela la racha.
- Con cansancio alto en Otro deporte, sugerir una rutina más suave al día siguiente.

### 4. Voz y conversación
- Dictado del iPhone (micrófono del teclado) + intérprete propio de frases: ejercicio + número + unidad, "tres series de siete", "con cinco kilos", varios unidos con "y"/"luego".
- Confirmar antes de guardar ("Sí, guardar" / "Corregir"). Si dice "dominadas" a secas, preguntar la variante.
- Usar los sinónimos del catálogo (columna `sinonimos`).

### 5. Avisos, exportación y mantenimiento
- Push si pasan 4–5 días sin entrenar (iOS 16.4+, app agregada a inicio). VAPID propio desde GitHub Actions o OneSignal. A verificar en el iPhone.
- Recordatorio diario 10:30 (hoy lo maneja el teléfono).
- Exportar a pedido: última semana / mes / todo, en CSV (menú compartir del iPhone → Guardar en Archivos). "Planilla de Google" requiere permisos de Google: evaluar.
- Exportación automática semanal o mensual (GitHub Actions podría generarla).
- Pantalla Ajustes y exportar.

### Catálogo y datos
- Listado completo de ejercicios con nombres y sinónimos (lo pasa Brian).
- Variantes de dominadas (chin-up, agarre ancho, agarre frontal).
- Definir "mejor serie estable" de dominadas (por ejemplo, el mínimo de las mejores series de las últimas 3 sesiones).
- Ejercicios del plan de Yam (sentadillas, mountain climbers, L-sit, equilibrio) y rondas completadas.
- Sueño, comida y ánimo (explicar la variación de 4 a 10 dominadas).
- Fases de 4–6 semanas y criterio para pasar de fase.

### Integraciones (sin prioridad)
- Pasos de Apple Health (Atajo de iPhone o app nativa).
- Clima para elegir Plan A o B.
- Mapa de parques de calistenia de Tel Aviv.

## Pendientes de verificar
- Que la sesión no se pierda en la app instalada en el iPhone tras 8+ días (WebKit dice que las apps de inicio tienen excepción; falta probarlo en el dispositivo).
- Que el latido externo cuente como actividad para que Supabase no pause el proyecto.
