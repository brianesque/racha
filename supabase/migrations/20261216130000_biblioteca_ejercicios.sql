-- Aplicada en Supabase (proyecto "racha") el 16/12/2026. Copia de referencia.
-- Biblioteca de ejercicios: columna zona, zonas de los 8 existentes, sinónimos movidos y 46 ejercicios nuevos (ids 9 a 54).

alter table public.ejercicios add column zona text
  check (zona in ('Tren superior','Tren inferior','Core','Cardio','Equilibrio','Elongación'));

update public.ejercicios set zona = 'Tren superior' where id in (1, 2, 7, 8);
update public.ejercicios set zona = 'Core' where id in (3, 4);
update public.ejercicios set zona = 'Tren inferior' where id = 5;
update public.ejercicios set zona = 'Cardio' where id = 6;

-- Conflictos resueltos con Brian: "sentadilla(s)" pasa a Sentadillas; "abdominales"/"abdos" pasa a Abdominales.
update public.ejercicios set sinonimos = array['isométrica']::text[] where id = 5;
update public.ejercicios set sinonimos = '{}'::text[] where id = 4;

insert into public.ejercicios (id, nombre, grupo_muscular, medida, sinonimos, zona) values
  (9, 'Flexiones en pared', 'Pecho', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (10, 'Flexiones diamante', 'Tríceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (11, 'Fondos en paralelas', 'Tríceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (12, 'Empuje en máquina', 'Pecho', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (13, 'Mariposa', 'Pecho', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (14, 'Aperturas', 'Pecho', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (15, 'Press de hombros', 'Hombros', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (16, 'Vuelos', 'Hombros', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (17, 'Tríceps en polea', 'Tríceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (18, 'Patada de tríceps', 'Tríceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (19, 'Dominadas agarre ancho', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (20, 'Dominadas agarre frontal', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (21, 'Dominadas negativas', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (22, 'Dominadas con banda', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (23, 'Remo invertido', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (24, 'Jalón al pecho', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (25, 'Dorsalera', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (26, 'Remo bajo', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (27, 'Remo T', 'Espalda', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (28, 'Curl de bíceps con barra', 'Bíceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (29, 'Curl de bíceps con mancuernas', 'Bíceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (30, 'Bíceps en polea', 'Bíceps', 'Repeticiones', '{}'::text[], 'Tren superior'),
  (31, 'Sentadillas', 'Piernas', 'Repeticiones', array['sentadilla','sentadillas']::text[], 'Tren inferior'),
  (32, 'Zancadas', 'Piernas', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (33, 'Step-ups', 'Piernas', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (34, 'Puente de glúteos', 'Glúteos', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (35, 'Peso muerto', 'Isquios y glúteos', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (36, 'Sillón de cuádriceps', 'Cuádriceps', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (37, 'Sillón femoral', 'Isquios', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (38, 'Pierna', 'Piernas', 'Repeticiones', '{}'::text[], 'Tren inferior'),
  (39, 'Abdominales', 'Core', 'Repeticiones', array['abdominales','abdos']::text[], 'Core'),
  (40, 'Elevación de piernas colgado', 'Core', 'Repeticiones', '{}'::text[], 'Core'),
  (41, 'L-sit adaptado', 'Core', 'Tiempo', '{}'::text[], 'Core'),
  (42, 'Mountain climbers', 'Core', 'Repeticiones', '{}'::text[], 'Core'),
  (43, 'Giros rusos', 'Core', 'Repeticiones', '{}'::text[], 'Core'),
  (44, 'Bicicleta', 'Cardio', 'Tiempo', '{}'::text[], 'Cardio'),
  (45, 'Cinta', 'Cardio', 'Tiempo', '{}'::text[], 'Cardio'),
  (46, 'Equilibrio sobre una pierna', 'Equilibrio', 'Tiempo', '{}'::text[], 'Equilibrio'),
  (47, 'Caminata talón-punta', 'Equilibrio', 'Repeticiones', '{}'::text[], 'Equilibrio'),
  (48, 'Equilibrio dinámico', 'Equilibrio', 'Repeticiones', '{}'::text[], 'Equilibrio'),
  (49, 'Elongación general', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación'),
  (50, 'Estiramiento de cuádriceps', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación'),
  (51, 'Estiramiento de isquiotibiales', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación'),
  (52, 'Estiramiento de gemelos', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación'),
  (53, 'Apertura de cadera', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación'),
  (54, 'Posición de mariposa', 'Elongación', 'Tiempo', '{}'::text[], 'Elongación');
