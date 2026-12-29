-- Tabla de mermas (frascos rotos, caducados, regalados...).
-- Correr en Supabase > SQL Editor ANTES de desplegar el código que la usa.
-- Es aditivo e idempotente: no toca datos existentes y se puede correr dos veces.
create table if not exists public.mermas (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lotes(id) on delete cascade,
  punto_venta_id uuid references public.puntos_venta(id),
  cantidad numeric(10, 2) not null,
  motivo text not null,
  fecha date not null,
  notas text,
  responsable_id uuid references public.socios(id),
  created_at timestamptz not null default now()
);

create index if not exists mermas_lote_id_idx on public.mermas (lote_id);

-- La app entra por DATABASE_URL (dueño de la tabla), así que RLS sin
-- políticas no la afecta y cierra el acceso con la llave pública.
alter table public.mermas enable row level security;
