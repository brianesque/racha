# Roadmap de Racha

Actualizado: 15/12/2026.

## Iteración 1 (esta): base testeable
- Cuentas con usuario y contraseña, sin mail; sesión abierta hasta Cerrar sesión.
- **Hoy:** fecha, tipo de día, racha (verde al cumplir la mínima, medallas a los 3/7/14/21/30/60/100/200/365 días, festejo una vez por día), progreso de la mínima, semana D–S, casilla de hombro en días fijos, "Hoy no puedo", "Hice otro deporte".
- **Registrar** por formulario: ejercicio (buscador alfabético con sinónimos), series (1–4), repeticiones o tiempo, peso extra, notas, tipo de día y nivel. Cargar días anteriores. Desde el Historial se edita o borra cada ejercicio entero de un día.
- **Historial:** racha, semana, totales de la semana, mejor serie de dominadas. Lista de días con ✓; al tocar uno se ve el detalle por ejercicio y se puede editar. De a 14 días, con "Ver más".
- **Otro deporte** y **No pude entrenar:** anotan el día (sin reglas de postergación todavía).
- Días vacíos completados al abrir ("sin actividad"); botón Actualizar (datos + versión nueva).
- Supabase gratis con reglas por usuario; latido cada 3 días para evitar la pausa.

### Reglas confirmadas
- La racha cuenta el día en que el total del día llega a la mínima: 1 min de plancha, 40 flexiones y 1 min de sentadilla isométrica. Siempre hace falta la mínima.
- Otro deporte (vóley, básquet, running, etc.) no cuenta para la racha.
- Días fijos: domingo, martes y jueves. La mínima un día no fijo suma a la racha pero no a los 3 fijos.

## Próximas iteraciones

### 2. Rutinas y timer — cerrada el 16/12 (faltan solo los datos de Brian)
Hecho:
- Timer modo **Tiempo** (trabajo/descanso/rondas, ejercicio opcional) y modo **Rondas** (circuito tipo 5-10-15 con contador y tiempo límite).
- Modo **Cronómetro**: una cuenta regresiva sin rondas, con pitido al terminar y aviso a mitad. Desde el 18/12 también **Libre**: cuenta hacia arriba sin tiempo fijo, con pausa, volver a cero y Terminar.
- Cuenta previa (sin/5/10 s), 3-2-1, aviso a mitad (tres toques ásperos), pantalla encendida, opciones recordadas. Sin voz. Los pitidos se mezclan con la música. El reloj sigue al salir de la app y "Terminar acá" corta todo el sonido.
- Rutinas en la base (comunes o por usuario), pantalla Rutinas (Para hoy + biblioteca Todas/Afuera/Casa), rutina guiada serie por serie (con tiempo o "Listo" para repeticiones).
- "Para hoy" en Hoy: Plan A/B en días de entrenamiento, rutinas de descanso en días de descanso, y la mínima si falta. "Cambiar rutina" y "Cargar sin cronómetro".
- Al terminar, lo hecho pasa a Registrar para revisar y guardar (con el nivel de la rutina).
- Aviso si la rutina repite el grupo muscular de ayer. Nota fija de hombro en cada rutina.
- Rutinas en el menú.
- Rondas QA del 16/12: circuito editable, Registrar con tipo y nivel compactos, cancelar o editar viaje/enfermedad desde Hoy e Historial, días de la semana que abren su detalle, varios otros deportes por día (tabla `otros_deportes`) editables y borrables desde Hoy, Historial y la edición del día, cansancio opcional, Guardar de la edición del día que siempre funciona y fecha fija al editar.

Falta (depende de Brian):
- Cargar las rutinas reales (Plan A, Plan B, descanso, Yam) y los ejercicios que usen, con grupo muscular. Se cargan por SQL en `rutinas` y `rutina_pasos`.
- Editor de rutinas dentro de la app (más adelante).

### 3. Reglas de "No pude entrenar"
- La rutina pasa al próximo día hábil, máximo 1 día, salvo viaje o enfermedad.
- Viaje de varios días: cada día sugiere la mínima.
- Enfermedad o lesión: pausa indefinida sin acumular; botón "Ya puedo volver" que empieza con la mínima (propuesta, a confirmar). Definir si la pausa congela la racha.
- Con cansancio alto en Otro deporte, sugerir una rutina más suave al día siguiente.

### 4. Voz y conversación — en prueba desde el 16/12
Decidido con Brian: dictado del teclado + botón de voz propio si el iPhone lo permite; charla guiada sin IA (gratis); respuestas solo en texto; en Registrar con botón "Contar lo que hice" en Hoy y en el menú.
Hecho:
- "Contá lo que hiciste" arriba de Registrar: entiende ejercicio + número + unidad, "tres series de siete", "3x10", "8, 7 y 6" (series distintas), "con cinco kilos", "1:30", "minuto y medio", "media hora", varios unidos con "y", comas o "luego". "Ayer" o "anteayer" cambian el día.
- Lo entendido va a "Por guardar" (corregible con el lápiz) y no se guarda hasta tocar Guardar.
- Pregunta lo que falta: variante ("dominadas" o "abdominales" a secas), cantidad, o segundos/minutos si el número no tiene unidad. Se responde con botones o dictando ("agarre ancho", "la segunda", "normales"). Flexiones y plancha a secas (de la mínima) no preguntan.
- Busca por nombre y sinónimos. Lo que no reconoce lo dice ("No entendí: «10 burpees»").
- Compara con el día anterior y la semana al anotar. Responde: "¿cómo va la racha?", "¿qué hice ayer?", "¿cuántas X hoy/ayer/esta semana/la semana pasada?", "¿mejor serie de X?".
- Botón de micrófono propio (anda en el iPhone de Brian, iOS 27.2.1): escucha con pausas y corta tras 3,5 s de silencio o al tocarlo de nuevo. Si falla avisa, pero no se oculta.
- QA 16/12: varios ejercicios dichos sin pausa ("30 flexiones 15 sentadillas dos minutos de plancha") se separan por ejercicio, cada uno con su medida. Recuadro sin título ni explicación, con un ejemplo abajo.
- Buscador de ejercicios con filtro por zona (Superior, Inferior, Core, Cardio, Equilibrio, Elongación).
- QA 16/12 (2): no duplica lo dictado (tramos repetidos del iPhone y doble envío), palabras que no son ejercicio cortan la frase y no se pegan al de al lado ("trote cinco minutos estocadas…"), sin total semanal en las respuestas, "estocada(s)" sinónimo de Zancadas, y si el micrófono no devuelve texto muestra el detalle de lo que pasó.
A verificar en el iPhone: que el micrófono propio aguante pausas sin repetir texto (modo continuo, no verificado en iOS) y si al usarlo se corta la música.
Más adelante (si hace falta): charla libre con IA (Gemini tiene plan gratis, con límites a verificar y datos por Google).

### 5. Avisos, exportación y mantenimiento
- Push si pasan 4–5 días sin entrenar (iOS 16.4+, app agregada a inicio). VAPID propio desde GitHub Actions o OneSignal. A verificar en el iPhone.
- Recordatorio diario 10:30 (hoy lo maneja el teléfono).
- Exportar a pedido: última semana / mes / todo, en CSV (menú compartir del iPhone → Guardar en Archivos). "Planilla de Google" requiere permisos de Google: evaluar.
- Exportación automática semanal o mensual (GitHub Actions podría generarla).
- Pantalla Ajustes y exportar (en el menú).
- Mensajes animadores variados en Hoy (que cambien cada día).

### Catálogo y datos
- Listado completo de ejercicios con nombres y sinónimos (lo pasa Brian).
- Separar el buscador de ejercicios por grupo muscular y otros filtros (por zona: hecho el 16/12).
- Variantes de dominadas (chin-up, agarre ancho, agarre frontal).
- Definir "mejor serie estable" de dominadas (por ejemplo, el mínimo de las mejores series de las últimas 3 sesiones).
- Ejercicios del plan de Yam (sentadillas, mountain climbers, L-sit, equilibrio) y rondas completadas.
- Sueño, comida y ánimo (explicar la variación de 4 a 10 dominadas).
- Banda usada en los ejercicios de hombro.
- "Entrené: Sí / No" a mano (hoy la app lo deduce de lo cargado).
- Fases de 4–6 semanas y criterio para pasar de fase.

### Integraciones (sin prioridad)
- Pasos de Apple Health (Atajo de iPhone o app nativa).
- Clima para elegir Plan A o B.
- Mapa de parques de calistenia de Tel Aviv.

### Admin (hecho el 16/12)
- Brian es admin (`perfiles.es_admin`). En el menú, solo para él: "Usuarios (admin)", con todas las cuentas (creada, último ingreso, cargas), Desactivar/Activar y Borrar (cuenta y datos). Funciones de la base `admin_usuarios`, `admin_activar`, `admin_borrar` que comprueban que sea admin. Desactivar bloquea el ingreso y cierra sesiones (la abierta deja de andar en menos de 1 hora).

## Decisiones abiertas
- Recuperación de contraseña: sin mail hoy no hay forma. Opciones: que Brian la resetee desde Supabase, o una pregunta de seguridad.
- Borrar la pestaña vieja "Entrenamiento" de la planilla de Google (los datos ya están migrados).

## Pendientes de verificar
- Que la sesión no se pierda en la app instalada en el iPhone tras 8+ días (WebKit dice que las apps de inicio tienen excepción; falta probarlo en el dispositivo).
- Que el latido externo cuente como actividad para que Supabase no pause el proyecto.
- Que en el iPhone el buscador de ejercicios abra el teclado bien al tocarlo.
- Timer en el iPhone (iOS 27.2.1). Probado por Brian el 16/12: pantalla encendida OK (también en ahorro de batería); solo sonaba el primer pitido; el aviso a mitad no se distinguía.
  Cambios del 16/12: sin voz, pitidos agendados en el reloj del audio al empezar cada tramo, aviso a mitad con doble pitido grave, y el reloj sigue al salir de la app (al volver se pone al día).
  17/12: Brian confirma que suenan los pitidos salvo el de mitad, y que la música se cortaba. Cambio: sesión de audio "ambient" (se mezcla con la música; con modo silencio los pitidos no suenan) y aviso a mitad con tres toques ásperos, desde 10 s.
  Bajar el volumen de la música mientras suena el pitido (ducking): según un reporte no oficial, WebKit no lo permite a una web; no verificado.
  Falta probar en el iPhone: que suenen todos los pitidos y si suenan con la app en segundo plano o la pantalla bloqueada (iOS puede cortar el audio de una web en segundo plano; no está confirmado).
