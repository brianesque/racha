-- Aplicada en Supabase (proyecto "racha") el 16/12/2026. Copia de referencia.
-- Rutinas: comunes (usuario_id null) o de un usuario. Por ahora se cargan por SQL, sin editor en la app.

create table public.rutinas (
  id bigint generated always as identity primary key,
  usuario_id uuid references auth.users(id) on delete cascade, -- null = común a todos
  nombre text not null,
  descripcion text,
  lugar text check (lugar in ('Afuera','Casa')),
  plan text check (plan in ('A','B')),                -- Plan A / Plan B: aparecen en "Para hoy"
  para text not null default 'entrenamiento' check (para in ('entrenamiento','descanso','cualquiera')),
  tipo text not null default 'series' check (tipo in ('series','circuito')),
  minutos int check (minutos > 0),                     -- duración aproximada o límite del circuito
  nivel text check (nivel in ('Completa','Mínima')),   -- cómo se anota el día al terminarla
  orden int not null default 100,
  creado timestamptz not null default now()
);
create index rutinas_usuario_idx on public.rutinas (usuario_id);
alter table public.rutinas enable row level security;
create policy "rutinas: ver comunes y propias" on public.rutinas for select to authenticated
  using (usuario_id is null or usuario_id = (select auth.uid()));
create policy "rutinas propias: crear" on public.rutinas for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "rutinas propias: editar" on public.rutinas for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "rutinas propias: borrar" on public.rutinas for delete to authenticated
  using (usuario_id = (select auth.uid()));

create table public.rutina_pasos (
  id bigint generated always as identity primary key,
  rutina_id bigint not null references public.rutinas(id) on delete cascade,
  orden int not null,
  ejercicio_id int not null references public.ejercicios(id),
  series int not null default 1 check (series between 1 and 10),
  repeticiones int check (repeticiones > 0),
  tiempo_seg int check (tiempo_seg > 0),
  descanso_seg int not null default 30 check (descanso_seg >= 0),
  nota text,
  check (repeticiones is not null or tiempo_seg is not null)
);
create index rutina_pasos_rutina_idx on public.rutina_pasos (rutina_id, orden);
create index rutina_pasos_ejercicio_idx on public.rutina_pasos (ejercicio_id);
alter table public.rutina_pasos enable row level security;
create policy "pasos: ver si se ve la rutina" on public.rutina_pasos for select to authenticated
  using (exists (select 1 from public.rutinas r where r.id = rutina_id and (r.usuario_id is null or r.usuario_id = (select auth.uid()))));
create policy "pasos propios: crear" on public.rutina_pasos for insert to authenticated
  with check (exists (select 1 from public.rutinas r where r.id = rutina_id and r.usuario_id = (select auth.uid())));
create policy "pasos propios: editar" on public.rutina_pasos for update to authenticated
  using (exists (select 1 from public.rutinas r where r.id = rutina_id and r.usuario_id = (select auth.uid())))
  with check (exists (select 1 from public.rutinas r where r.id = rutina_id and r.usuario_id = (select auth.uid())));
create policy "pasos propios: borrar" on public.rutina_pasos for delete to authenticated
  using (exists (select 1 from public.rutinas r where r.id = rutina_id and r.usuario_id = (select auth.uid())));

-- La única rutina con datos confirmados: la mínima (regla de la racha).
with r as (
  insert into public.rutinas (nombre, descripcion, lugar, para, tipo, minutos, nivel, orden)
  values ('Mínima de 5 minutos', '1 min de plancha, 40 flexiones, 1 min de sentadilla isométrica', 'Casa', 'cualquiera', 'series', 5, 'Mínima', 1)
  returning id
)
insert into public.rutina_pasos (rutina_id, orden, ejercicio_id, series, repeticiones, tiempo_seg, descanso_seg)
select r.id, p.orden, p.ej, 1, p.rep, p.seg, 30
from r, (values (1, 3, null::int, 60), (2, 2, 40, null::int), (3, 5, null::int, 60)) as p(orden, ej, rep, seg);
