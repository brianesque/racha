-- Aplicada en Supabase (proyecto "racha", eu-central-1) el 15/12/2026. Copia de referencia.

-- Catálogo común de ejercicios
create table public.ejercicios (
  id integer primary key,
  nombre text not null unique,
  grupo_muscular text,
  medida text not null check (medida in ('Repeticiones','Tiempo')),
  sinonimos text[] not null default '{}'
);
alter table public.ejercicios enable row level security;
create policy "ejercicios visibles para usuarios" on public.ejercicios
  for select to authenticated using (true);

-- Perfil público de cada usuario
create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  usuario text not null unique,
  es_admin boolean not null default false,
  creado timestamptz not null default now()
);
alter table public.perfiles enable row level security;
create policy "perfil propio" on public.perfiles
  for select to authenticated using (id = (select auth.uid()));

-- Contraseñas en texto plano, visibles solo desde el panel (sin políticas = nadie desde la app)
create table public.credenciales (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  usuario text not null unique,
  contrasena text not null,
  creado timestamptz not null default now()
);
alter table public.credenciales enable row level security;

-- Registros: cada carga es una fila
create table public.registros (
  id bigint generated always as identity primary key,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  ejercicio_id integer not null references public.ejercicios(id),
  serie smallint check (serie between 1 and 4),
  repeticiones integer check (repeticiones >= 0),
  tiempo_seg integer check (tiempo_seg >= 0),
  peso_extra_kg numeric(5,2) not null default 0 check (peso_extra_kg >= 0),
  notas text,
  creado timestamptz not null default now()
);
create index registros_usuario_fecha on public.registros (usuario_id, fecha);
create index registros_ejercicio on public.registros (ejercicio_id);
alter table public.registros enable row level security;
create policy "registros propios: ver" on public.registros for select to authenticated using (usuario_id = (select auth.uid()));
create policy "registros propios: crear" on public.registros for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "registros propios: editar" on public.registros for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "registros propios: borrar" on public.registros for delete to authenticated using (usuario_id = (select auth.uid()));

-- Días: una fila por usuario y fecha
create table public.dias (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  tipo_dia text not null check (tipo_dia in ('Entrenamiento','Descanso','Otro deporte','No pude entrenar')),
  entrene boolean not null default false,
  nivel text check (nivel in ('Completa','Mínima')),
  motivo text check (motivo in ('Viaje','Evento especial','Enfermedad o lesión','Otro')),
  deporte text,
  cansancio smallint check (cansancio between 1 and 10),
  hombro boolean not null default false,
  sin_actividad boolean not null default false,
  notas text,
  actualizado timestamptz not null default now(),
  primary key (usuario_id, fecha)
);
alter table public.dias enable row level security;
create policy "dias propios: ver" on public.dias for select to authenticated using (usuario_id = (select auth.uid()));
create policy "dias propios: crear" on public.dias for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "dias propios: editar" on public.dias for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "dias propios: borrar" on public.dias for delete to authenticated using (usuario_id = (select auth.uid()));

-- Totales por día y ejercicio (respeta RLS del que consulta)
create view public.totales_dia with (security_invoker = true) as
select r.usuario_id, r.fecha, r.ejercicio_id, e.nombre, e.medida,
       count(*)::int as cargas,
       coalesce(sum(r.repeticiones),0)::int as repeticiones,
       coalesce(sum(r.tiempo_seg),0)::int as tiempo_seg,
       max(r.peso_extra_kg) as peso_max_kg
from public.registros r join public.ejercicios e on e.id = r.ejercicio_id
group by r.usuario_id, r.fecha, r.ejercicio_id, e.nombre, e.medida;

-- Catálogo inicial (IDs de la planilla)
insert into public.ejercicios (id, nombre, grupo_muscular, medida, sinonimos) values
 (1,'Escápula (colgado en barra)','Espalda y hombro','Repeticiones','{escápula,escapula,colgado}'),
 (2,'Flexiones','Pecho y brazos','Repeticiones','{flexión,flexion,lagartijas}'),
 (3,'Plancha','Core','Tiempo','{}'),
 (4,'Abdominales bajos','Core','Repeticiones','{abdominales,abdos}'),
 (5,'Sentadilla isométrica','Piernas','Tiempo','{sentadilla,sentadillas,isométrica}'),
 (6,'Trote','Cardio','Tiempo','{correr,trotar}'),
 (7,'Dominadas','Espalda y brazos','Repeticiones','{dominada,pull-ups}'),
 (8,'Chin-ups','Espalda y brazos','Repeticiones','{chin-up,chin up}');
