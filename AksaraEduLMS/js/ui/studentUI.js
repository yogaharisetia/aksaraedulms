// js/ui/studentUI.js
import { getSession, logout } from '../services/authService.js';
import {
  refreshStudentProfile, getStudentSubjects, getAllModulesAndProgress,
  getQuizQuestions, completeActivityModule, submitLkpdPhoto,
  submitQuizResult, updateStudentAvatar, getClassLeaderboard
} from '../services/studentService.js';

const AVATAR_MAP = {
  astronot: '🧑‍🚀',
  ninja: '🥷',
  robot: '🤖',
  singa: '🦁',
  panda: '🐼',
  naga: '🐲',
  penyihir: '🧙‍♂️',
  superhero: '🦸'
};

let currentUser = null;
let subjectsCache = [];
let modulesCache = [];
let progressCache = [];
let activeSubject = null;
let activeModule = null;
let quizTimerInterval = null;

export async function initStudentUI() {
  const session = getSession();
  if (!session || session.role !== 'siswa') {
    window.location.href = 'index.html';
    return;
  }

  const { data: freshUser } = await refreshStudentProfile(session.user.id);
  currentUser = freshUser || session.user;

  document.getElementById('btn-logout-desktop')?.addEventListener('click', logout);
  document.getElementById('btn-logout-mobile')?.addEventListener('click', logout);

  setupNavigation();
  renderHeaderProfile();
  await loadDashboardData();
}

function renderHeaderProfile() {
  const emoji = AVATAR_MAP[currentUser.avatar_id] || '🧑‍🚀';
  const poin = currentUser.total_poin || 0;
  const level = Math.floor(poin / 100) + 1;
  const badges = Array.isArray(currentUser.daftar_lencana) ? currentUser.daftar_lencana : ['Pemula Semangat'];

  document.getElementById('siswa-avatar').textContent = emoji;
  document.getElementById('topbar-nama').textContent = currentUser.nama_lengkap;
  document.getElementById('siswa-nama').textContent = currentUser.nama_lengkap;
  document.getElementById('siswa-kelas').textContent = currentUser.kelas;
  document.getElementById('siswa-poin-badge').textContent = `${poin} ⭐`;
  document.getElementById('kpi-poin').textContent = poin;
  document.getElementById('siswa-level').textContent = `Level ${level} • Penjelajah`;
  document.getElementById('kpi-lencana').textContent = badges.length;

  // Kartu Pelajar Digital
  document.getElementById('idcard-avatar').textContent = emoji;
  document.getElementById('idcard-nama').textContent = currentUser.nama_lengkap;
  document.getElementById('idcard-kelas').textContent = currentUser.kelas;
  document.getElementById('idcard-poin').textContent = `${poin} XP`;
  document.getElementById('idcard-kode-ortu').textContent = currentUser.kode_pantau_ortu || '-';
}

function setupNavigation() {
  document.querySelectorAll('[data-nav-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-nav-view');
      clearInterval(quizTimerInterval);
      if (targetView === 'view-leaderboard' || targetView === 'view-profil') {
        renderProfilAndLeaderboard();
      }
      showView(targetView);
    });
  });

  document.getElementById('btn-back-pulau').addEventListener('click', () => showView('view-mapel-list'));
  document.getElementById('btn-back-path').addEventListener('click', () => {
    clearInterval(quizTimerInterval);
    openSubjectPath(activeSubject);
  });
}

function showView(viewId) {
  ['view-beranda', 'view-mapel-list', 'view-path', 'view-aktivitas', 'view-leaderboard', 'view-profil'].forEach((id) => {
    document.getElementById(id).classList.toggle('hidden', id !== viewId);
  });

  // Update status aktif pada Sidebar & Bottom Nav
  document.querySelectorAll('[data-nav-view]').forEach((btn) => {
    const isMatch = btn.getAttribute('data-nav-view') === viewId;
    if (btn.classList.contains('sidebar-link')) {
      btn.classList.toggle('active', isMatch);
    } else {
      btn.classList.toggle('text-blue-700', isMatch);
      btn.classList.toggle('text-slate-500', !isMatch);
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadDashboardData() {
  const [subRes, modProgRes] = await Promise.all([
    getStudentSubjects(currentUser.kelas),
    getAllModulesAndProgress(currentUser.id)
  ]);

  subjectsCache = subRes.data;
  modulesCache = modProgRes.modules;
  progressCache = modProgRes.progress;

  updateKPICards();
  renderMisiHariIni();
  renderPulauMapel();
}

function updateKPICards() {
  const subIds = new Set(subjectsCache.map((s) => s.id));
  const myModules = modulesCache.filter((m) => subIds.has(m.id_mapel));
  const selesai = progressCache.filter((p) => p.status === 'selesai');

  document.getElementById('kpi-selesai').textContent = selesai.length;
  document.getElementById('kpi-total-modul').textContent = `/ ${myModules.length}`;

  const rated = selesai.filter((p) => Number(p.skor_nilai) > 0);
  const avg = rated.length ? Math.round(rated.reduce((a, b) => a + Number(b.skor_nilai), 0) / rated.length) : 0;
  document.getElementById('kpi-rata-nilai').textContent = avg;
}

// 1. Render Daftar Misi Hari Ini
function renderMisiHariIni() {
  const completedIds = new Set(progressCache.filter((p) => p.status === 'selesai').map((p) => p.id_modul));
  const pendingMissions = modulesCache.filter((m) => !completedIds.has(m.id)).slice(0, 4);
  const container = document.getElementById('list-misi-hari-ini');

  if (pendingMissions.length === 0) {
    container.innerHTML = `<div class="p-4 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-semibold">🎉 Semua misi belajar saat ini sudah selesai!</div>`;
    return;
  }

  container.innerHTML = pendingMissions.map((m) => `
    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <span class="text-[11px] font-bold text-blue-700">${m.mata_pelajaran?.ikon_pulau || '📘'} ${m.mata_pelajaran?.nama_mapel || ''} • Lv.${m.urutan_level}</span>
        <h4 class="font-bold text-slate-800 text-sm truncate">${m.judul_materi}</h4>
      </div>
      <button data-jump-modul="${m.id}" class="btn-saas btn-primary px-3.5 py-2 text-xs shrink-0">Mulai</button>
    </div>
  `).join('');

  document.querySelectorAll('[data-jump-modul]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mod = modulesCache.find((x) => x.id === btn.getAttribute('data-jump-modul'));
      if (mod) {
        activeSubject = subjectsCache.find((s) => s.id === mod.id_mapel);
        openActivityRoom(mod);
      }
    });
  });
}

// 2. Render Daftar Mapel (List Ringkas di Beranda & Grid Lengkap di Menu Mapel)
function renderPulauMapel() {
  const ringkasEl = document.getElementById('list-mapel-ringkas');
  const gridEl = document.getElementById('grid-pulau-mapel');

  if (subjectsCache.length === 0) {
    const emptyMsg = `<p class="text-slate-400 text-xs py-4">Belum ada mata pelajaran untuk kelasmu.</p>`;
    ringkasEl.innerHTML = emptyMsg;
    gridEl.innerHTML = emptyMsg;
    return;
  }

  // Tampilan List di Dashboard (Gaya "My Courses")
  ringkasEl.innerHTML = subjectsCache.map((sub) => {
    const subModules = modulesCache.filter((m) => m.id_mapel === sub.id);
    const doneCount = subModules.filter((m) => progressCache.some((p) => p.id_modul === m.id && p.status === 'selesai')).length;
    const pct = subModules.length ? Math.round((doneCount / subModules.length) * 100) : 0;

    return `
      <button data-open-subject="${sub.id}" class="w-full py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 px-2 rounded-xl transition text-left">
        <div class="flex items-center gap-3.5 min-w-0">
          <span class="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0" style="background-color: ${sub.warna_tema}18">
            ${sub.ikon_pulau}
          </span>
          <div class="min-w-0">
            <p class="font-bold text-slate-900 text-sm truncate">${sub.nama_mapel}</p>
            <p class="text-xs text-slate-400 mt-0.5">${doneCount} dari ${subModules.length} level selesai</p>
          </div>
        </div>
        <span class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-extrabold text-xs shrink-0">${pct}%</span>
      </button>
    `;
  }).join('');

  // Tampilan Kartu Lengkap di Menu Mata Pelajaran
  gridEl.innerHTML = subjectsCache.map((sub) => {
    const subModules = modulesCache.filter((m) => m.id_mapel === sub.id);
    const doneCount = subModules.filter((m) => progressCache.some((p) => p.id_modul === m.id && p.status === 'selesai')).length;
    const pct = subModules.length ? Math.round((doneCount / subModules.length) * 100) : 0;

    return `
      <button data-open-subject="${sub.id}" class="saas-card p-5 text-left hover:border-blue-400 transition flex flex-col justify-between gap-4">
        <div class="flex items-center justify-between">
          <span class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl" style="background-color: ${sub.warna_tema}18">
            ${sub.ikon_pulau}
          </span>
          <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold text-xs">${doneCount}/${subModules.length} Level</span>
        </div>
        <div>
          <h3 class="text-base font-extrabold text-slate-900">${sub.nama_mapel}</h3>
          <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-3">
            <div class="h-full rounded-full transition-all duration-500 bg-blue-600" style="width: ${pct}%"></div>
          </div>
          <p class="text-xs font-semibold text-slate-400 mt-1.5">Progres: ${pct}%</p>
        </div>
      </button>
    `;
  }).join('');

  document.querySelectorAll('[data-open-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sub = subjectsCache.find((s) => s.id === btn.getAttribute('data-open-subject'));
      if (sub) openSubjectPath(sub);
    });
  });
}

// 3. Jalur Level per Mapel
function openSubjectPath(subject) {
  activeSubject = subject;
  document.getElementById('path-title').textContent = `${subject.ikon_pulau} ${subject.nama_mapel}`;
  showView('view-path');

  const subModules = modulesCache.filter((m) => m.id_mapel === subject.id);
  const container = document.getElementById('list-learning-path');

  if (subModules.length === 0) {
    container.innerHTML = `<div class="saas-card p-8 text-center text-slate-400 text-sm">Guru belum menambahkan materi pada mata pelajaran ini.</div>`;
    return;
  }

  const iconTipe = { video: '🎬', pdf_gambar: '📄', lkpd: '📝', game: '🎮', kuis_cbt: '🏆' };

  container.innerHTML = subModules.map((mod, idx) => {
    const prog = progressCache.find((p) => p.id_modul === mod.id);
    const isDone = prog?.status === 'selesai';
    const isWaiting = prog?.status === 'menunggu_nilai';

    const prevMod = idx > 0 ? subModules[idx - 1] : null;
    const prevProg = prevMod ? progressCache.find((p) => p.id_modul === prevMod.id) : null;
    const isUnlocked = idx === 0 || isDone || isWaiting || (prevProg && (prevProg.status === 'selesai' || prevProg.status === 'menunggu_nilai'));

    return `
      <div class="saas-card p-5 flex flex-wrap items-center justify-between gap-4 ${!isUnlocked ? 'opacity-60 bg-slate-50' : ''}">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold ${isDone ? 'bg-emerald-50 text-emerald-600' : isUnlocked ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'}">
            ${!isUnlocked ? '🔒' : iconTipe[mod.tipe_aktivitas] || '⭐'}
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-bold text-blue-700">Level ${mod.urutan_level}</span>
              <span class="text-xs font-semibold text-amber-600">+${mod.poin_reward} ⭐</span>
              ${isDone ? `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">Selesai • Nilai ${prog.skor_nilai}</span>` : ''}
              ${isWaiting ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">Menunggu Nilai</span>` : ''}
            </div>
            <h4 class="text-base font-extrabold text-slate-900 mt-0.5">${mod.judul_materi}</h4>
            <p class="text-xs text-slate-500">${mod.deskripsi || ''}</p>
          </div>
        </div>
        <div>
          ${isUnlocked
            ? `<button data-start-level="${mod.id}" class="btn-saas ${isDone ? 'btn-emerald' : 'btn-primary'} px-4 py-2.5 text-xs">${isDone ? 'Buka Lagi' : 'Mulai Belajar'}</button>`
            : `<span class="text-xs font-semibold text-slate-400">Terkunci</span>`}
        </div>
      </div>
    `;
  }).join('');

  document.querySelectorAll('[data-start-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mod = subModules.find((m) => m.id === btn.getAttribute('data-start-level'));
      if (mod) openActivityRoom(mod);
    });
  });
}

// 4. Ruang Aktivitas & CBT
function extractYouTubeEmbed(url) {
  if (!url) return '';
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&?\s]+)/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : url;
}

async function openActivityRoom(mod) {
  activeModule = mod;
  showView('view-aktivitas');
  document.getElementById('act-title').textContent = `Level ${mod.urutan_level}: ${mod.judul_materi}`;
  document.getElementById('act-desc').textContent = mod.deskripsi || '';
  const workspace = document.getElementById('act-workspace');

  if (mod.tipe_aktivitas === 'video') {
    const embedUrl = extractYouTubeEmbed(mod.url_konten);
    workspace.innerHTML = `
      <div class="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
        <iframe class="w-full h-full" src="${embedUrl}" frameborder="0" allowfullscreen></iframe>
      </div>
      <div class="mt-6 text-right">
        <button id="btn-selesai-materi" class="btn-saas btn-emerald px-6 py-3 text-sm">✅ Tandai Selesai Menonton (+${mod.poin_reward} ⭐)</button>
      </div>
    `;
    document.getElementById('btn-selesai-materi').addEventListener('click', handleFinishNonCBT);
  } else if (mod.tipe_aktivitas === 'pdf_gambar') {
    const isPdf = (mod.url_konten || '').toLowerCase().includes('.pdf');
    workspace.innerHTML = `
      <div class="rounded-2xl border border-slate-200 p-4 bg-slate-50 text-center">
        ${isPdf
          ? `<iframe src="${mod.url_konten}" class="w-full h-[500px] rounded-xl"></iframe>`
          : `<img src="${mod.url_konten}" alt="Materi" class="max-h-[520px] mx-auto rounded-xl" />`}
        <a href="${mod.url_konten}" target="_blank" class="inline-block mt-3 text-xs font-bold text-blue-700 hover:underline">📥 Unduh / Buka Layar Penuh</a>
      </div>
      <div class="mt-6 text-right">
        <button id="btn-selesai-materi" class="btn-saas btn-emerald px-6 py-3 text-sm">✅ Tandai Selesai Membaca (+${mod.poin_reward} ⭐)</button>
      </div>
    `;
    document.getElementById('btn-selesai-materi').addEventListener('click', handleFinishNonCBT);
  } else if (mod.tipe_aktivitas === 'lkpd') {
    const existingProg = progressCache.find((p) => p.id_modul === mod.id);
    workspace.innerHTML = `
      <div class="space-y-6">
        ${mod.url_konten ? `
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <img src="${mod.url_konten}" alt="Lembar LKPD" class="max-h-96 mx-auto rounded-xl mb-3" />
            <a href="${mod.url_konten}" target="_blank" download class="btn-saas btn-primary inline-block px-5 py-2.5 text-xs">🖨️ Unduh / Print Lembar LKPD</a>
          </div>
        ` : ''}
        <div class="p-6 rounded-2xl bg-blue-50/60 border border-blue-100 space-y-4">
          <h4 class="font-extrabold text-slate-900 text-base">📸 Unggah Foto Hasil Karya / LKPD</h4>
          <p class="text-xs text-slate-600">Ambil foto lembar kerja atau catatanmu dengan jelas lalu kirimkan ke Guru.</p>
          <input id="input-foto-lkpd" type="file" accept="image/*" capture="environment" class="w-full text-xs bg-white p-3 rounded-xl border border-slate-200" />
          <button id="btn-kirim-lkpd" class="btn-saas btn-primary px-6 py-3 text-sm">🚀 Kirim Tugas ke Guru</button>
          ${existingProg?.file_foto_tugas ? `
            <p class="text-xs text-emerald-700 font-bold pt-2 border-t border-blue-100">
              ✅ Terkirim • Status: ${existingProg.status === 'selesai' ? `Dinilai (${existingProg.skor_nilai}) — "${existingProg.umpan_balik_guru || ''}"` : 'Menunggu pemeriksaan guru'}
            </p>
          ` : ''}
        </div>
      </div>
    `;

    document.getElementById('btn-kirim-lkpd').addEventListener('click', async () => {
      const fileInput = document.getElementById('input-foto-lkpd');
      if (!fileInput.files.length) return alert('Pilih foto hasil tugas terlebih dahulu.');
      const btn = document.getElementById('btn-kirim-lkpd');
      btn.disabled = true;
      btn.textContent = 'Mengunggah...';

      const res = await submitLkpdPhoto({ idSiswa: currentUser.id, idModul: mod.id, file: fileInput.files[0] });
      if (res.error) {
        alert('Gagal mengunggah: ' + res.error.message);
        btn.disabled = false;
        btn.textContent = '🚀 Kirim Tugas ke Guru';
        return;
      }

      triggerCelebration();
      alert('Tugas berhasil dikirim ke Guru!');
      await loadDashboardData();
      openSubjectPath(activeSubject);
    });
  } else if (mod.tipe_aktivitas === 'game') {
    workspace.innerHTML = `
      <div class="rounded-2xl overflow-hidden border border-slate-200 bg-white">
        <iframe src="${mod.url_konten}" class="w-full h-[520px]" frameborder="0" allowfullscreen></iframe>
      </div>
      <div class="mt-6 text-right">
        <button id="btn-selesai-materi" class="btn-saas btn-emerald px-6 py-3 text-sm">🏆 Selesai Bermain (+${mod.poin_reward} ⭐)</button>
      </div>
    `;
    document.getElementById('btn-selesai-materi').addEventListener('click', handleFinishNonCBT);
  } else if (mod.tipe_aktivitas === 'kuis_cbt') {
    workspace.innerHTML = `<p class="text-center py-8 text-sm font-semibold text-slate-400">Memuat lembar soal CBT...</p>`;
    const { data: questions } = await getQuizQuestions(mod.id);
    if (questions.length === 0) {
      workspace.innerHTML = `<p class="text-center py-8 text-sm text-slate-400">Soal belum tersedia.</p>`;
      return;
    }
    renderCBTExam(mod, questions, workspace);
  }
}

async function handleFinishNonCBT() {
  const res = await completeActivityModule({
    idSiswa: currentUser.id,
    idModul: activeModule.id,
    poinReward: activeModule.poin_reward
  });
  if (!res.alreadyCompleted) {
    triggerCelebration();
    const { data } = await refreshStudentProfile(currentUser.id);
    if (data) currentUser = data;
    renderHeaderProfile();
  }
  await loadDashboardData();
  openSubjectPath(activeSubject);
}

function renderCBTExam(mod, questions, container) {
  let secondsLeft = (mod.durasi_menit || 20) * 60;

  container.innerHTML = `
    <div class="flex items-center justify-between p-4 rounded-xl bg-blue-50 border border-blue-100 mb-6 sticky top-20 z-10">
      <span class="font-bold text-blue-900 text-xs sm:text-sm">Jumlah Soal: ${questions.length} Butir</span>
      <span id="cbt-timer" class="px-3.5 py-1 rounded-lg bg-white text-blue-700 font-extrabold font-mono text-sm border border-blue-200">⏱️ 00:00</span>
    </div>
    <form id="form-cbt-exam" class="space-y-5">
      ${questions.map((q, idx) => `
        <div class="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-blue-700 text-white font-bold flex items-center justify-center text-xs">${idx + 1}</span>
            <span class="text-[11px] font-bold text-slate-400 uppercase">${q.tipe_soal === 'pg' ? 'Pilihan Ganda' : 'Isian Singkat'}</span>
          </div>
          <p class="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">${q.teks_pertanyaan}</p>
          ${q.tipe_soal === 'pg' ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              ${['A', 'B', 'C', 'D'].map((opt) => {
                const teksOpsi = q[`opsi_${opt.toLowerCase()}`];
                if (!teksOpsi) return '';
                return `
                  <label class="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-500 cursor-pointer transition has-[:checked]:bg-blue-50 has-[:checked]:border-blue-600">
                    <input type="radio" name="soal_${q.id}" value="${opt}" class="w-4 h-4 accent-blue-700" />
                    <span class="font-extrabold text-blue-700 text-xs">${opt}.</span>
                    <span class="text-xs sm:text-sm font-medium text-slate-700">${teksOpsi}</span>
                  </label>
                `;
              }).join('')}
            </div>
          ` : `
            <input type="text" name="soal_${q.id}" placeholder="Ketik jawaban singkatmu..."
              class="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 focus:border-blue-600 focus:outline-none text-sm font-medium" />
          `}
        </div>
      `).join('')}

      <button type="submit" class="w-full py-3.5 btn-saas btn-primary text-base">
        🏁 Selesai & Kumpulkan Jawaban
      </button>
    </form>
  `;

  const timerEl = document.getElementById('cbt-timer');
  clearInterval(quizTimerInterval);
  quizTimerInterval = setInterval(() => {
    secondsLeft--;
    const m = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const s = String(secondsLeft % 60).padStart(2, '0');
    if (timerEl) timerEl.textContent = `⏱️ ${m}:${s}`;
    if (secondsLeft <= 0) {
      clearInterval(quizTimerInterval);
      document.getElementById('form-cbt-exam')?.requestSubmit();
    }
  }, 1000);

  document.getElementById('form-cbt-exam').addEventListener('submit', async (e) => {
    e.preventDefault();
    clearInterval(quizTimerInterval);

    let benar = 0;
    const detailHasil = questions.map((q) => {
      const kunciList = Array.isArray(q.kunci_jawaban)
        ? q.kunci_jawaban.map((k) => String(k).trim().toLowerCase())
        : [String(q.kunci_jawaban).trim().toLowerCase()];

      let jawabanSiswa = '';
      if (q.tipe_soal === 'pg') {
        const checked = e.target.querySelector(`input[name="soal_${q.id}"]:checked`);
        jawabanSiswa = checked ? checked.value.trim().toLowerCase() : '';
      } else {
        const inp = e.target.querySelector(`input[name="soal_${q.id}"]`);
        jawabanSiswa = inp ? inp.value.trim().toLowerCase() : '';
      }

      const isCorrect = jawabanSiswa !== '' && kunciList.includes(jawabanSiswa);
      if (isCorrect) benar++;
      return { q, jawabanSiswa, isCorrect };
    });

    const skorAkhir = Math.round((benar / questions.length) * 100);
    await submitQuizResult({
      idSiswa: currentUser.id,
      idModul: mod.id,
      skorNilai: skorAkhir,
      poinReward: mod.poin_reward
    });

    const { data } = await refreshStudentProfile(currentUser.id);
    if (data) currentUser = data;
    renderHeaderProfile();
    await loadDashboardData();

    if (skorAkhir >= 70) triggerCelebration();

    container.innerHTML = `
      <div class="saas-card-hero p-6 text-center space-y-2">
        <p class="text-xs font-bold uppercase tracking-wider text-blue-200">Hasil Evaluasi CBT</p>
        <p class="text-5xl font-extrabold">${skorAkhir}</p>
        <p class="text-xs text-blue-100">Benar ${benar} dari ${questions.length} soal &bull; +${mod.poin_reward} ⭐</p>
      </div>

      <div class="mt-6 space-y-3">
        <h4 class="font-extrabold text-slate-900 text-sm">Pembahasan Jawaban:</h4>
        ${detailHasil.map((item, i) => `
          <div class="p-4 rounded-xl border ${item.isCorrect ? 'bg-emerald-50/60 border-emerald-200' : 'bg-red-50/60 border-red-200'} text-xs">
            <p class="font-bold text-slate-800">${i + 1}. ${item.q.teks_pertanyaan}</p>
            <p class="mt-1">Jawabanmu: <b>${item.jawabanSiswa || '(Kosong)'}</b> ${item.isCorrect ? '✅' : '❌'}</p>
            ${item.q.pembahasan ? `<p class="mt-1 text-slate-600 italic">💡 ${item.q.pembahasan}</p>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  });
}

async function renderProfilAndLeaderboard() {
  const avatarGrid = document.getElementById('grid-pilih-avatar');
  avatarGrid.innerHTML = Object.entries(AVATAR_MAP).map(([key, emoji]) => `
    <button data-pick-avatar="${key}" class="p-3 rounded-xl border text-2xl transition ${currentUser.avatar_id === key ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'}">
      ${emoji}
    </button>
  `).join('');

  document.querySelectorAll('[data-pick-avatar]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const av = btn.getAttribute('data-pick-avatar');
      await updateStudentAvatar(currentUser.id, av);
      currentUser.avatar_id = av;
      renderHeaderProfile();
      renderProfilAndLeaderboard();
    });
  });

  const badges = Array.isArray(currentUser.daftar_lencana) ? currentUser.daftar_lencana : ['Pemula Semangat'];
  document.getElementById('list-lencana-siswa').innerHTML = badges.map((b) => `
    <span class="px-3.5 py-1.5 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 font-bold text-xs">🏅 ${b}</span>
  `).join('');

  const { data: leaders } = await getClassLeaderboard(currentUser.kelas);
  document.getElementById('list-leaderboard').innerHTML = leaders.map((s, idx) => `
    <div class="flex items-center justify-between py-3.5 px-2 ${s.id === currentUser.id ? 'bg-blue-50/70 rounded-xl' : ''}">
      <div class="flex items-center gap-3">
        <span class="w-7 h-7 rounded-lg font-extrabold text-xs flex items-center justify-center ${idx === 0 ? 'bg-amber-400 text-white' : idx === 1 ? 'bg-slate-300 text-slate-800' : idx === 2 ? 'bg-orange-300 text-white' : 'bg-slate-100 text-slate-600'}">
          ${idx + 1}
        </span>
        <span class="text-xl">${AVATAR_MAP[s.avatar_id] || '🧑‍🚀'}</span>
        <span class="font-bold text-slate-800 text-sm">${s.nama_lengkap}</span>
      </div>
      <span class="font-extrabold text-blue-700 text-xs">${s.total_poin || 0} ⭐</span>
    </div>
  `).join('');
}

function triggerCelebration() {
  if (typeof window.confetti === 'function') {
    window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
  }
}

document.addEventListener('DOMContentLoaded', initStudentUI);
