-- Migración de la planilla "Registro de entrenamiento" al usuario indicado.
-- Uso: reemplazar :USUARIO por el nombre de usuario (en minúsculas) y correr una sola vez.
with u as (select id from public.perfiles where usuario = ':USUARIO')
insert into public.registros (usuario_id, fecha, ejercicio_id, serie, repeticiones, tiempo_seg, peso_extra_kg, notas)
select u.id, v.fecha::date, v.ej, null, v.rep, v.seg, 0, null
from u, (values
  ('2026-12-13', 1, 20, null), ('2026-12-13', 2, 40, null), ('2026-12-13', 3, null, 150),
  ('2026-12-13', 4, 20, null), ('2026-12-13', 5, null, 60), ('2026-12-13', 6, null, 133),
  ('2026-12-14', 2, 60, null), ('2026-12-14', 3, null, 120), ('2026-12-14', 5, null, 90)
) as v(fecha, ej, rep, seg);

with u as (select id from public.perfiles where usuario = ':USUARIO')
insert into public.dias (usuario_id, fecha, tipo_dia, entrene, nivel, notas)
select u.id, v.fecha::date, v.tipo, true, v.nivel, v.notas
from u, (values
  ('2026-12-13', 'Entrenamiento', null, null),
  ('2026-12-14', 'Descanso', 'Mínima', 'Rutina mínima de 5 minutos')
) as v(fecha, tipo, nivel, notas)
on conflict (usuario_id, fecha) do nothing;
