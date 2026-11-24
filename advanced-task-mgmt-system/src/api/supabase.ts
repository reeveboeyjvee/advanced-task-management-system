import { createClient } from '@supabase/supabase-js';

// Get Supabase credentials from the project's environment variables.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Check whether both credentials are available before connecting.
if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error('Missing Supabase environment variables.');
}

// Create and export the Supabase client so other files can access the database.
export const supabase = createClient(supabaseUrl, supabasePublishableKey);
