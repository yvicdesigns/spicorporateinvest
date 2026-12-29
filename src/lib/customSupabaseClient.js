import { createClient } from '@supabase/supabase-js';

// Shared "groupe-spi" Supabase project: SPI data lives in the `spi` schema.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variable.');
}

const customSupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    db: { schema: 'spi' },
});

export default customSupabaseClient;

export { 
    customSupabaseClient,
    customSupabaseClient as supabase,
};
