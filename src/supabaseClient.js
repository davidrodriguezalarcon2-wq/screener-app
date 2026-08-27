import { createClient } from '@supabase/supabase-js';

// La ANON key es pública por diseño (va en frontends). RLS la limita a solo lectura.
// NUNCA pongas aquí la service_role key.
const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.warn('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el .env');
}

export const supabase = createClient(url || '', anon || '');
