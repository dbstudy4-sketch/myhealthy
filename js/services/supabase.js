// js/services/supabase.js
import { Logger } from './debug.js';

const SUPABASE_URL = 'https://headafrjosromqccfdlz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_o8Mtmx4464q_LlvhJfY9Pg_lx6paV3M';

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

Logger.info('Supabase: Client initialized');
