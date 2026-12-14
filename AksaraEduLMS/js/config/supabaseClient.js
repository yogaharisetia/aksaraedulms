// js/config/supabaseClient.js
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Tempelkan Project URL dan Publishable/Anon Key dari Supabase Anda di sini:
const SUPABASE_URL = 'TEMPEL_PROJECT_URL_DISINI';
const SUPABASE_ANON_KEY = 'TEMPEL_PUBLISHABLE_ATAU_ANON_KEY_DISINI';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const APP_CONFIG = {
  namaAplikasi: 'AksaraEduLMS',
  namaSekolah: 'SDN Bojongkacor 2',
  namaGuru: 'Yoga Hari Setia, S.Pd',
  nomorWaGuru: '6281234567890', // Ganti dengan nomor WA Anda (format 628xxx tanpa + atau spasi)
  pinAdminDefault: 'admin1234'    // Sandi masuk khusus dashboard Guru/Admin
};