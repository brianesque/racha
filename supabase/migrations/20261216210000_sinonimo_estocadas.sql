-- Aplicada el 16/12/2026: "estocada/estocadas" es sinónimo de Zancadas (Brian lo dictó así).
update public.ejercicios set sinonimos = array['estocada','estocadas'] where id = 32 and nombre = 'Zancadas' and sinonimos = '{}';
