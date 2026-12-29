// js/services/supabase.js
import { Logger } from './debug.js';

const SUPABASE_URL = 'https://headafrjosromqccfdlz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_r0gMojctdN1aftj_PVuhAQ_R0s__keH';

export const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

Logger.info('Supabase: Client initialized');
