// js/services/adminService.js
import { supabase } from '../config/supabaseClient.js';

// ========================
// A. MANAJEMEN AKUN SISWA
// ========================
export async function getAllStudents() {
  const { data, error } = await supabase
    .from('users_siswa')
    .select('*')
    .order('created_at', { ascending: false });
  return { data: data || [], error };
}

export async function verifyStudent(idSiswa) {
  const { data, error } = await supabase
    .from('users_siswa')
    .update({ status_verifikasi: 'verified' })
    .eq('id', idSiswa)
    .select()
    .single();
  return { data, error };
}

export async function resetStudentPassword(idSiswa, sandiBaru) {
  const { error } = await supabase
    .from('users_siswa')
    .update({ sandi: sandiBaru.trim() })
    .eq('id', idSiswa);
  return { error };
}

export async function deleteStudent(idSiswa) {
  const { error } = await supabase
    .from('users_siswa')
    .delete()
    .eq('id', idSiswa);
  return { error };
}

// ========================
// B. MAPEL & MODUL LEVEL
// ========================
export async function getSubjects() {
  const { data, error } = await supabase
    .from('mata_pelajaran')
    .select('*')
    .order('urutan', { ascending: true });
  return { data: data || [], error };
}

export async function createSubject({ namaMapel, ikonPulau, warnaTema, kelasTarget }) {
  const { data, error } = await supabase
    .from('mata_pelajaran')
    .insert([{
      nama_mapel: namaMapel.trim(),
      ikon_pulau: ikonPulau || '🏝️',
      warna_tema: warnaTema || '#38BDF8',
      kelas_target: kelasTarget || 'Kelas 6'
    }])
    .select()
    .single();
  return { data, error };
}

export async function getModulesBySubject(idMapel) {
  const { data, error } = await supabase
    .from('modul_level')
    .select('*')
    .eq('id_mapel', idMapel)
    .order('urutan_level', { ascending: true });
  return { data: data || [], error };
}

export async function createModule(payload) {
  const { data, error } = await supabase
    .from('modul_level')
    .insert([payload])
    .select()
    .single();
  return { data, error };
}

export async function deleteModule(idModul) {
  const { error } = await supabase
    .from('modul_level')
    .delete()
    .eq('id', idModul);
  return { error };
}

// ========================
// C. BANK SOAL CBT
// ========================
export async function getQuestionsByModule(idModul) {
  const { data, error } = await supabase
    .from('bank_soal_cbt')
    .select('*')
    .eq('id_modul', idModul)
    .order('urutan', { ascending: true });
  return { data: data || [], error };
}

export async function createQuestion(payload) {
  const { data, error } = await supabase
    .from('bank_soal_cbt')
    .insert([payload])
    .select()
    .single();
  return { data, error };
}

export async function deleteQuestion(idSoal) {
  const { error } = await supabase
    .from('bank_soal_cbt')
    .delete()
    .eq('id', idSoal);
  return { error };
}

// ========================
// D. UPLOAD MEDIA KE STORAGE
// ========================
export async function uploadMediaFile(file, folder = 'materi') {
  const ext = file.name.split('.').pop();
  const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('media-lms')
    .upload(fileName, file);

  if (uploadError) return { url: null, error: uploadError };

  const { data } = supabase.storage.from('media-lms').getPublicUrl(fileName);
  return { url: data.publicUrl, error: null };
}

// ========================
// E. PENILAIAN & PERILAKU
// ========================
export async function getPendingSubmissions() {
  const { data, error } = await supabase
    .from('progres_nilai_siswa')
    .select(`
      *,
      users_siswa ( id, nama_lengkap, kelas, total_poin ),
      modul_level ( id, judul_materi, poin_reward, mata_pelajaran ( nama_mapel ) )
    `)
    .order('waktu_selesai', { ascending: false });
  return { data: data || [], error };
}

export async function gradeSubmission({ idProgres, idSiswa, skorNilai, umpanBalik, bonusPoin }) {
  const { error } = await supabase
    .from('progres_nilai_siswa')
    .update({
      status: 'selesai',
      skor_nilai: Number(skorNilai),
      umpan_balik_guru: umpanBalik
    })
    .eq('id', idProgres);

  if (!error && bonusPoin > 0) {
    const { data: siswa } = await supabase.from('users_siswa').select('total_poin').eq('id', idSiswa).single();
    if (siswa) {
      await supabase
        .from('users_siswa')
        .update({ total_poin: (siswa.total_poin || 0) + Number(bonusPoin) })
        .eq('id', idSiswa);
    }
  }
  return { error };
}

export async function addBehaviorNote({ idSiswa, kategori, isiCatatan, bonusPoin }) {
  const { error } = await supabase
    .from('catatan_perilaku')
    .insert([{
      id_siswa: idSiswa,
      kategori,
      isi_catatan: isiCatatan.trim(),
      bonus_poin: Number(bonusPoin) || 0
    }]);

  if (!error && Number(bonusPoin) !== 0) {
    const { data: siswa } = await supabase.from('users_siswa').select('total_poin').eq('id', idSiswa).single();
    if (siswa) {
      const poinBaru = Math.max(0, (siswa.total_poin || 0) + Number(bonusPoin));
      await supabase.from('users_siswa').update({ total_poin: poinBaru }).eq('id', idSiswa);
    }
  }
  return { error };
}