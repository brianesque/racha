-- Aplicada en Supabase (proyecto "racha") el 16/12/2026. Copia de referencia.
-- Varios "otros deportes" por día (antes había uno solo en dias.deporte / dias.cansancio).

create table public.otros_deportes (
  id bigint generated always as identity primary key,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  deporte text not null check (length(trim(deporte)) > 0),
  cansancio smallint check (cansancio between 1 and 10),
  creado timestamptz not null default now()
);
create index otros_deportes_usuario_fecha on public.otros_deportes (usuario_id, fecha);
alter table public.otros_deportes enable row level security;
create policy "deportes propios: ver" on public.otros_deportes for select to authenticated using (usuario_id = (select auth.uid()));
create policy "deportes propios: crear" on public.otros_deportes for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "deportes propios: editar" on public.otros_deportes for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "deportes propios: borrar" on public.otros_deportes for delete to authenticated using (usuario_id = (select auth.uid()));

-- Pasa lo que ya estaba cargado en dias.
insert into public.otros_deportes (usuario_id, fecha, deporte, cansancio)
select usuario_id, fecha, deporte, cansancio from public.dias
where tipo_dia = 'Otro deporte' and deporte is not null;
