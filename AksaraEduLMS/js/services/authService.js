// js/services/authService.js
import { supabase, APP_CONFIG } from '../config/supabaseClient.js';

const SESSION_KEY = 'aksaraedulms_session';

// Membuat kode pantau orang tua unik otomatis (contoh: AKS-4829)
function generateParentCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AKS-${num}`;
}

// 1. Pendaftaran Mandiri Siswa (Status awal: pending)
export async function registerStudent({ namaLengkap, kelas, sandi }) {
  const cleanName = namaLengkap.trim();
  const cleanPin = sandi.trim();

  if (cleanName.length < 3) {
    return { data: null, error: 'Nama lengkap minimal 3 huruf.' };
  }
  if (cleanPin.length < 4) {
    return { data: null, error: 'Sandi/PIN minimal 4 karakter.' };
  }

  // Cek apakah nama dan kelas yang sama sudah terdaftar
  const { data: existing } = await supabase
    .from('users_siswa')
    .select('id')
    .ilike('nama_lengkap', cleanName)
    .eq('kelas', kelas)
    .maybeSingle();

  if (existing) {
    return { data: null, error: 'Nama kamu sudah terdaftar di kelas ini. Silakan langsung masuk atau hubungi Pak Yoga jika lupa sandi.' };
  }

  const kodePantau = generateParentCode();

  const { data, error } = await supabase
    .from('users_siswa')
    .insert([{
      nama_lengkap: cleanName,
      kelas,
      sandi: cleanPin,
      kode_pantau_ortu: kodePantau,
      status_verifikasi: 'pending'
    }])
    .select()
    .single();

  if (error) {
    return { data: null, error: 'Gagal mendaftar: ' + error.message };
  }

  return { data, error: null };
}

// 2. Login Siswa
export async function loginStudent({ namaLengkap, kelas, sandi }) {
  const { data, error } = await supabase
    .from('users_siswa')
    .select('*')
    .ilike('nama_lengkap', namaLengkap.trim())
    .eq('kelas', kelas)
    .eq('sandi', sandi.trim())
    .maybeSingle();

  if (error) {
    return { data: null, error: 'Terjadi gangguan koneksi: ' + error.message };
  }
  if (!data) {
    return { data: null, error: 'Nama, kelas, atau sandi tidak cocok. Periksa kembali ya!' };
  }
  if (data.status_verifikasi !== 'verified') {
    return { data: null, error: 'Akun kamu sedang menunggu persetujuan Guru. Minta Guru menyetujui akunmu dulu ya!' };
  }

  saveSession({ role: 'siswa', user: data });
  return { data, error: null };
}

// 3. Login Orang Tua (Nama Anak + Kode Pantau)
export async function loginParent({ namaAnak, kodePantau }) {
  const { data, error } = await supabase
    .from('users_siswa')
    .select('*')
    .ilike('nama_lengkap', namaAnak.trim())
    .eq('kode_pantau_ortu', kodePantau.trim().toUpperCase())
    .eq('status_verifikasi', 'verified')
    .maybeSingle();

  if (error) {
    return { data: null, error: 'Terjadi gangguan koneksi: ' + error.message };
  }
  if (!data) {
    return { data: null, error: 'Nama anak atau Kode Pantau tidak ditemukan. Pastikan akun siswa sudah diverifikasi guru.' };
  }

  saveSession({ role: 'ortu', user: data });
  return { data, error: null };
}

// 4. Login Guru / Admin
export function loginAdmin(pin) {
  if (pin.trim() === APP_CONFIG.pinAdminDefault) {
    saveSession({ role: 'admin', user: { nama: APP_CONFIG.namaGuru } });
    return { data: true, error: null };
  }
  return { data: null, error: 'Sandi khusus Guru salah.' };
}

// Manajemen Sesi Lokal
export function saveSession(sessionObj) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function logout() {
  localStorage.removeItem(SESSION_KEY);
  window.location.href = 'index.html';
}