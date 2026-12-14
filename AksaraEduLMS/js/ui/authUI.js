// js/ui/authUI.js
import { registerStudent, loginStudent, loginParent, loginAdmin } from '../services/authService.js';

export function initAuthUI() {
  const tabButtons = document.querySelectorAll('[data-tab-target]');
  const tabPanels = document.querySelectorAll('[data-tab-panel]');
  const alertBox = document.getElementById('auth-alert');

  function showAlert(message, type = 'error') {
    alertBox.classList.remove(
      'hidden',
      'bg-red-100', 'text-red-700', 'border-red-300',
      'bg-emerald-100', 'text-emerald-800', 'border-emerald-300'
    );
    if (type === 'success') {
      alertBox.classList.add('bg-emerald-100', 'text-emerald-800', 'border-emerald-300');
    } else {
      alertBox.classList.add('bg-red-100', 'text-red-700', 'border-red-300');
    }
    alertBox.textContent = message;
  }

  function hideAlert() {
    alertBox.classList.add('hidden');
  }

  // Navigasi antar Tab (Masuk Siswa, Daftar Mandiri, Orang Tua, Guru)
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      hideAlert();
      const target = btn.getAttribute('data-tab-target');

      tabButtons.forEach((b) => {
        b.classList.remove('bg-sky-400', 'text-white', 'shadow-md');
        b.classList.add('bg-sky-50', 'text-slate-600');
      });
      btn.classList.remove('bg-sky-50', 'text-slate-600');
      btn.classList.add('bg-sky-400', 'text-white', 'shadow-md');

      tabPanels.forEach((panel) => {
        panel.classList.toggle('hidden', panel.getAttribute('data-tab-panel') !== target);
      });
    });
  });

  // Form 1: Login Siswa
  document.getElementById('form-login-siswa')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';

    const res = await loginStudent({
      namaLengkap: document.getElementById('login-siswa-nama').value,
      kelas: document.getElementById('login-siswa-kelas').value,
      sandi: document.getElementById('login-siswa-sandi').value
    });

    btn.disabled = false;
    btn.textContent = '🚀 Mulai Petualangan Belajar!';

    if (res.error) return showAlert(res.error, 'error');
    window.location.href = 'siswa.html';
  });

  // Form 2: Daftar Mandiri Siswa
  document.getElementById('form-daftar-siswa')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Mendaftarkan...';

    const res = await registerStudent({
      namaLengkap: document.getElementById('daftar-siswa-nama').value,
      kelas: document.getElementById('daftar-siswa-kelas').value,
      sandi: document.getElementById('daftar-siswa-sandi').value
    });

    btn.disabled = false;
    btn.textContent = '✨ Daftarkan Akun Saya';

    if (res.error) return showAlert(res.error, 'error');
    e.target.reset();
    showAlert('Hore! Pendaftaran berhasil. Beri tahu Bapak/Ibu Guru untuk menyetujui akunmu di menu Verifikasi Akun ya!', 'success');
  });

  // Form 3: Login Orang Tua
  document.getElementById('form-login-ortu')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Membuka Laporan...';

    const res = await loginParent({
      namaAnak: document.getElementById('login-ortu-nama').value,
      kodePantau: document.getElementById('login-ortu-kode').value
    });

    btn.disabled = false;
    btn.textContent = '📊 Lihat Progres Ananda';

    if (res.error) return showAlert(res.error, 'error');
    window.location.href = 'ortu.html';
  });

  // Form 4: Login Guru / Admin
  document.getElementById('form-login-admin')?.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert();
    const pin = document.getElementById('login-admin-pin').value;
    const res = loginAdmin(pin);
    if (res.error) return showAlert(res.error, 'error');
    window.location.href = 'admin.html';
  });
}

// Jalankan otomatis saat halaman selesai dimuat
document.addEventListener('DOMContentLoaded', initAuthUI);