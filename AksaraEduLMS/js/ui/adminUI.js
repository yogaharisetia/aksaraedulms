// js/ui/adminUI.js
import { getSession, logout } from '../services/authService.js';
import {
  getAllStudents, verifyStudent, resetStudentPassword, deleteStudent,
  getSubjects, createSubject, getModulesBySubject, createModule, deleteModule,
  getQuestionsByModule, createQuestion, deleteQuestion,
  uploadMediaFile, getPendingSubmissions, gradeSubmission, addBehaviorNote
} from '../services/adminService.js';

let allStudentsCache = [];
let allSubjectsCache = [];
let selectedMapelId = null;
let selectedModulCBTId = null;

export async function initAdminUI() {
  const session = getSession();
  if (!session || session.role !== 'admin') {
    window.location.href = 'index.html';
    return;
  }

  document.getElementById('admin-name').textContent = session.user.nama;
  document.getElementById('btn-logout').addEventListener('click', logout);

  setupNavigationTabs();
  setupForms();
  await refreshAllData();
}

function setupNavigationTabs() {
  const navBtns = document.querySelectorAll('[data-admin-tab]');
  const sections = document.querySelectorAll('[data-admin-section]');

  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-admin-tab');
      navBtns.forEach((b) => {
        b.classList.remove('bg-sky-400', 'text-white', 'shadow-md');
        b.classList.add('bg-white', 'text-slate-600');
      });
      btn.classList.remove('bg-white', 'text-slate-600');
      btn.classList.add('bg-sky-400', 'text-white', 'shadow-md');

      sections.forEach((sec) => {
        sec.classList.toggle('hidden', sec.getAttribute('data-admin-section') !== target);
      });
    });
  });
}

async function refreshAllData() {
  await Promise.all([loadStudents(), loadSubjects(), loadSubmissions()]);
}

// ========================
// 1. RENDER AKUN SISWA
// ========================
async function loadStudents() {
  const { data } = await getAllStudents();
  allStudentsCache = data;

  const pending = data.filter((s) => s.status_verifikasi === 'pending');
  const verified = data.filter((s) => s.status_verifikasi === 'verified');

  // Statistik atas
  document.getElementById('stat-total-siswa').textContent = verified.length;
  document.getElementById('stat-pending-siswa').textContent = pending.length;

  // Isi dropdown siswa untuk catatan perilaku
  const selectPerilaku = document.getElementById('perilaku-id-siswa');
  selectPerilaku.innerHTML = verified.length
    ? verified.map((s) => `<option value="${s.id}">${s.nama_lengkap} (${s.kelas})</option>`).join('')
    : '<option value="">Belum ada siswa terverifikasi</option>';

  // Tabel Antrean Verifikasi
  const pendingContainer = document.getElementById('list-pending-siswa');
  if (pending.length === 0) {
    pendingContainer.innerHTML = `<p class="text-sm text-slate-400 italic py-3">Tidak ada pendaftar baru yang menunggu verifikasi.</p>`;
  } else {
    pendingContainer.innerHTML = pending.map((s) => `
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
        <div>
          <p class="font-bold text-slate-800">${s.nama_lengkap}</p>
          <p class="text-xs text-slate-600">Kelas: <b>${s.kelas}</b> &bull; Sandi: <code class="bg-white px-2 py-0.5 rounded">${s.sandi}</code></p>
        </div>
        <div class="flex gap-2">
          <button data-approve="${s.id}" class="btn-kid btn-mint px-4 py-2 text-xs">✅ Setujui</button>
          <button data-delete-siswa="${s.id}" class="btn-kid bg-red-400 text-white px-3 py-2 text-xs">🗑️ Tolak</button>
        </div>
      </div>
    `).join('');
  }

  // Tabel Database Akun Terverifikasi
  const tbody = document.getElementById('tbody-verified-siswa');
  if (verified.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">Belum ada siswa terverifikasi.</td></tr>`;
  } else {
    tbody.innerHTML = verified.map((s, idx) => `
      <tr class="border-b border-sky-50 hover:bg-sky-50/40">
        <td class="py-3 px-3 text-sm font-semibold">${idx + 1}</td>
        <td class="py-3 px-3 font-bold text-slate-800">${s.nama_lengkap}</td>
        <td class="py-3 px-3 text-xs"><span class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 font-bold">${s.kelas}</span></td>
        <td class="py-3 px-3 text-sm font-mono">${s.sandi}</td>
        <td class="py-3 px-3">
          <span class="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 font-mono font-bold text-xs">${s.kode_pantau_ortu}</span>
        </td>
        <td class="py-3 px-3 text-right space-x-1">
          <button data-reset-pin="${s.id}" data-nama="${s.nama_lengkap}" class="px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-700 text-xs font-bold hover:bg-sky-200">🔑 Reset Sandi</button>
          <button data-delete-siswa="${s.id}" class="px-2.5 py-1.5 rounded-xl bg-red-100 text-red-600 text-xs font-bold hover:bg-red-200">Hapus</button>
        </td>
      </tr>
    `).join('');
  }

  // Event listeners tombol aksi siswa
  document.querySelectorAll('[data-approve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await verifyStudent(btn.getAttribute('data-approve'));
      await loadStudents();
    });
  });

  document.querySelectorAll('[data-reset-pin]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nama = btn.getAttribute('data-nama');
      const baru = prompt(`Masukkan sandi/PIN baru untuk ${nama}:`);
      if (baru && baru.trim().length >= 4) {
        await resetStudentPassword(btn.getAttribute('data-reset-pin'), baru);
        alert('Sandi berhasil diperbarui!');
        await loadStudents();
      } else if (baru !== null) {
        alert('Sandi minimal 4 karakter.');
      }
    });
  });

  document.querySelectorAll('[data-delete-siswa]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (confirm('Yakin ingin menghapus akun siswa ini beserta datanya?')) {
        await deleteStudent(btn.getAttribute('data-delete-siswa'));
        await loadStudents();
      }
    });
  });
}

// ========================
// 2. RENDER MAPEL & MODUL
// ========================
async function loadSubjects() {
  const { data } = await getSubjects();
  allSubjectsCache = data;

  const selectMapel = document.getElementById('filter-mapel-modul');
  selectMapel.innerHTML = data.map((m) => `<option value="${m.id}">${m.ikon_pulau} ${m.nama_mapel} (${m.kelas_target})</option>`).join('');

  if (data.length > 0) {
    if (!selectedMapelId) selectedMapelId = data[0].id;
    selectMapel.value = selectedMapelId;
    await loadModules(selectedMapelId);
  }
}

async function loadModules(idMapel) {
  selectedMapelId = idMapel;
  const { data } = await getModulesBySubject(idMapel);

  const container = document.getElementById('list-modul-level');
  const selectCBT = document.getElementById('select-modul-cbt');

  const kuisModules = data.filter((m) => m.tipe_aktivitas === 'kuis_cbt');
  selectCBT.innerHTML = kuisModules.length
    ? kuisModules.map((m) => `<option value="${m.id}">Level ${m.urutan_level}: ${m.judul_materi}</option>`).join('')
    : '<option value="">Belum ada modul bertipe Kuis CBT di mapel ini</option>';

  if (kuisModules.length > 0) {
    selectedModulCBTId = kuisModules[0].id;
    await loadQuestions(selectedModulCBTId);
  } else {
    document.getElementById('list-soal-cbt').innerHTML = '<p class="text-sm text-slate-400 italic">Buat modul dengan tipe "Kuis / Sumatif CBT" terlebih dahulu untuk mengisi soal.</p>';
  }

  if (data.length === 0) {
    container.innerHTML = `<p class="text-sm text-slate-400 italic py-4">Belum ada level materi di pulau mata pelajaran ini.</p>`;
    return;
  }

  const labelTipe = {
    video: '🎬 Video YouTube',
    pdf_gambar: '📄 Materi PDF / Gambar',
    lkpd: '📝 LKPD Cetak & Upload',
    game: '🎮 Game Interaktif',
    kuis_cbt: '🏆 Kuis / Sumatif CBT'
  };

  container.innerHTML = data.map((m) => `
    <div class="p-4 rounded-2xl border-2 border-sky-100 bg-white flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-lg bg-sky-400 text-white text-xs font-extrabold">Level ${m.urutan_level}</span>
          <span class="text-xs font-bold text-orange-500">${labelTipe[m.tipe_aktivitas] || m.tipe_aktivitas}</span>
          <span class="text-xs font-bold text-amber-500">+${m.poin_reward} ⭐</span>
        </div>
        <h4 class="font-bold text-slate-800 mt-1">${m.judul_materi}</h4>
        <p class="text-xs text-slate-500">${m.deskripsi || ''}</p>
      </div>
      <button data-delete-modul="${m.id}" class="px-3 py-1.5 rounded-xl bg-red-100 text-red-600 text-xs font-bold hover:bg-red-200">Hapus</button>
    </div>
  `).join('');

  document.querySelectorAll('[data-delete-modul]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (confirm('Hapus level materi ini?')) {
        await deleteModule(btn.getAttribute('data-delete-modul'));
        await loadModules(selectedMapelId);
      }
    });
  });
}

// ========================
// 3. RENDER SOAL CBT
// ========================
async function loadQuestions(idModul) {
  selectedModulCBTId = idModul;
  const { data } = await getQuestionsByModule(idModul);
  const container = document.getElementById('list-soal-cbt');

  if (data.length === 0) {
    container.innerHTML = `<p class="text-sm text-slate-400 italic py-3">Belum ada soal pada kuis ini.</p>`;
    return;
  }

  container.innerHTML = data.map((q, i) => `
    <div class="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-1">
      <div class="flex justify-between items-start gap-2">
        <span class="text-xs font-extrabold px-2 py-0.5 rounded bg-sky-200 text-sky-800">Soal #${i + 1} (${q.tipe_soal.toUpperCase()})</span>
        <button data-delete-soal="${q.id}" class="text-xs text-red-500 font-bold hover:underline">Hapus</button>
      </div>
      <p class="font-semibold text-slate-800 text-sm">${q.teks_pertanyaan}</p>
      ${q.tipe_soal === 'pg' ? `
        <p class="text-xs text-slate-600">A: ${q.opsi_a} | B: ${q.opsi_b} | C: ${q.opsi_c} | D: ${q.opsi_d}</p>
      ` : ''}
      <p class="text-xs font-bold text-emerald-700">Kunci Jawaban: ${Array.isArray(q.kunci_jawaban) ? q.kunci_jawaban.join(' / ') : q.kunci_jawaban}</p>
    </div>
  `).join('');

  document.querySelectorAll('[data-delete-soal]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteQuestion(btn.getAttribute('data-delete-soal'));
      await loadQuestions(selectedModulCBTId);
    });
  });
}

// ========================
// 4. RENDER PENILAIAN TUGAS
// ========================
async function loadSubmissions() {
  const { data } = await getPendingSubmissions();
  const menunggu = data.filter((p) => p.status === 'menunggu_nilai');
  document.getElementById('stat-tugas-menunggu').textContent = menunggu.length;

  const container = document.getElementById('list-penilaian-tugas');
  if (data.length === 0) {
    container.innerHTML = `<p class="text-sm text-slate-400 italic py-4">Belum ada aktivitas atau unggahan tugas dari siswa.</p>`;
    return;
  }

  container.innerHTML = data.map((item) => `
    <div class="p-4 rounded-2xl border-2 ${item.status === 'menunggu_nilai' ? 'border-amber-300 bg-amber-50/40' : 'border-emerald-100 bg-white'} flex flex-col md:flex-row justify-between gap-4">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <span class="font-extrabold text-slate-800">${item.users_siswa?.nama_lengkap || 'Siswa'}</span>
          <span class="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-bold">${item.users_siswa?.kelas || ''}</span>
          <span class="text-xs px-2 py-0.5 rounded-full ${item.status === 'selesai' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-200 text-amber-800'} font-bold">
            ${item.status === 'selesai' ? `Nilai: ${item.skor_nilai}` : 'Menunggu Penilaian'}
          </span>
        </div>
        <p class="text-xs font-semibold text-slate-600">${item.modul_level?.mata_pelajaran?.nama_mapel || ''} &bull; ${item.modul_level?.judul_materi || ''}</p>
        ${item.file_foto_tugas ? `<a href="${item.file_foto_tugas}" target="_blank" class="inline-block mt-1 text-xs font-bold text-sky-600 underline">🖼️ Lihat Foto Hasil Karya Siswa</a>` : ''}
      </div>
      ${item.file_foto_tugas ? `
        <div class="flex flex-wrap items-center gap-2">
          <input type="number" min="0" max="100" value="${item.skor_nilai || 90}" id="nilai-${item.id}" class="w-20 px-3 py-2 rounded-xl border text-sm font-bold" placeholder="Nilai" />
          <input type="text" value="${item.umpan_balik_guru || 'Bagus sekali, pertahankan!'}" id="komen-${item.id}" class="px-3 py-2 rounded-xl border text-sm" placeholder="Catatan guru" />
          <button data-simpan-nilai="${item.id}" data-id-siswa="${item.id_siswa}" data-poin="${item.modul_level?.poin_reward || 20}" class="btn-kid btn-mint px-4 py-2 text-xs">Simpan Nilai</button>
        </div>
      ` : ''}
    </div>
  `).join('');

  document.querySelectorAll('[data-simpan-nilai]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idProgres = btn.getAttribute('data-simpan-nilai');
      const idSiswa = btn.getAttribute('data-id-siswa');
      const bonusPoin = Number(btn.getAttribute('data-poin'));
      const skorNilai = document.getElementById(`nilai-${idProgres}`).value;
      const umpanBalik = document.getElementById(`komen-${idProgres}`).value;

      await gradeSubmission({ idProgres, idSiswa, skorNilai, umpanBalik, bonusPoin });
      alert('Nilai berhasil disimpan & poin bintang ditambahkan ke siswa!');
      await loadSubmissions();
    });
  });
}

// ========================
// 5. EVENT HANDLER FORM
// ========================
function setupForms() {
  // Ganti mapel di filter modul
  document.getElementById('filter-mapel-modul').addEventListener('change', (e) => {
    loadModules(e.target.value);
  });

  // Ganti modul CBT di bank soal
  document.getElementById('select-modul-cbt').addEventListener('change', (e) => {
    if (e.target.value) loadQuestions(e.target.value);
  });

  // Toggle opsi PG vs Isian pada form tambah soal
  document.getElementById('soal-tipe').addEventListener('change', (e) => {
    const isPg = e.target.value === 'pg';
    document.getElementById('box-opsi-pg').classList.toggle('hidden', !isPg);
  });

  // Tambah Pulau Mapel Baru
  document.getElementById('form-tambah-mapel').addEventListener('submit', async (e) => {
    e.preventDefault();
    await createSubject({
      namaMapel: document.getElementById('mapel-nama').value,
      ikonPulau: document.getElementById('mapel-ikon').value,
      kelasTarget: document.getElementById('mapel-kelas').value
    });
    e.target.reset();
    await loadSubjects();
  });

  // Tambah Modul Level Baru (termasuk upload file jika ada)
  document.getElementById('form-tambah-modul').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';

    let finalUrl = document.getElementById('modul-url').value.trim();
    const fileInput = document.getElementById('modul-file');

    if (fileInput.files.length > 0) {
      const up = await uploadMediaFile(fileInput.files[0], 'modul');
      if (up.error) {
        alert('Gagal unggah file: ' + up.error.message);
        btn.disabled = false;
        btn.textContent = '+ Simpan Level Materi';
        return;
      }
      finalUrl = up.url;
    }

    await createModule({
      id_mapel: selectedMapelId,
      urutan_level: Number(document.getElementById('modul-urutan').value),
      judul_materi: document.getElementById('modul-judul').value.trim(),
      deskripsi: document.getElementById('modul-deskripsi').value.trim(),
      tipe_aktivitas: document.getElementById('modul-tipe').value,
      url_konten: finalUrl,
      durasi_menit: Number(document.getElementById('modul-durasi').value) || 15,
      poin_reward: Number(document.getElementById('modul-poin').value) || 20,
      tenggat_waktu: document.getElementById('modul-tenggat').value || null
    });

    e.target.reset();
    btn.disabled = false;
    btn.textContent = '+ Simpan Level Materi';
    await loadModules(selectedMapelId);
  });

  // Tambah Soal CBT Baru
  document.getElementById('form-tambah-soal').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedModulCBTId) {
      alert('Pilih modul Kuis CBT terlebih dahulu!');
      return;
    }

    const tipe = document.getElementById('soal-tipe').value;
    const rawKunci = document.getElementById('soal-kunci').value;
    const kunciArray = tipe === 'pg'
      ? [rawKunci.trim().toUpperCase()]
      : rawKunci.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);

    await createQuestion({
      id_modul: selectedModulCBTId,
      tipe_soal: tipe,
      teks_pertanyaan: document.getElementById('soal-pertanyaan').value.trim(),
      opsi_a: document.getElementById('soal-a').value.trim(),
      opsi_b: document.getElementById('soal-b').value.trim(),
      opsi_c: document.getElementById('soal-c').value.trim(),
      opsi_d: document.getElementById('soal-d').value.trim(),
      kunci_jawaban: kunciArray,
      pembahasan: document.getElementById('soal-pembahasan').value.trim()
    });

    e.target.reset();
    document.getElementById('box-opsi-pg').classList.remove('hidden');
    await loadQuestions(selectedModulCBTId);
  });

  // Simpan Catatan Perilaku Siswa
  document.getElementById('form-catatan-perilaku').addEventListener('submit', async (e) => {
    e.preventDefault();
    const idSiswa = document.getElementById('perilaku-id-siswa').value;
    if (!idSiswa) return;

    await addBehaviorNote({
      idSiswa,
      kategori: document.getElementById('perilaku-kategori').value,
      isiCatatan: document.getElementById('perilaku-isi').value,
      bonusPoin: document.getElementById('perilaku-poin').value
    });

    e.target.reset();
    alert('Catatan perilaku berhasil dikirim ke Dashboard Orang Tua!');
  });
}

document.addEventListener('DOMContentLoaded', initAdminUI);