// js/services/parentService.js
import { supabase } from '../config/supabaseClient.js';

export async function getParentDashboardData(idSiswa, kelas) {
  const [
    { data: siswa },
    { data: subjects },
    { data: modules },
    { data: progress },
    { data: behaviors }
  ] = await Promise.all([
    supabase.from('users_siswa').select('*').eq('id', idSiswa).single(),
    supabase.from('mata_pelajaran').select('*').eq('kelas_target', kelas).order('urutan', { ascending: true }),
    supabase.from('modul_level').select('*, mata_pelajaran(nama_mapel, ikon_pulau)').order('urutan_level', { ascending: true }),
    supabase.from('progres_nilai_siswa').select('*').eq('id_siswa', idSiswa),
    supabase.from('catatan_perilaku').select('*').eq('id_siswa', idSiswa).order('created_at', { ascending: false })
  ]);

  return {
    siswa,
    subjects: subjects || [],
    modules: modules || [],
    progress: progress || [],
    behaviors: behaviors || []
  };
}