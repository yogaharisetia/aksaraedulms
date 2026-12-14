// js/ui/parentUI.js
import { APP_CONFIG } from '../config/supabaseClient.js';
import { getSession, logout } from '../services/authService.js';
import { getParentDashboardData } from '../services/parentService.js';

let chartInstance = null;

export async function initParentUI() {
  const session = getSession();
  if (!session || session.role !== 'ortu') {
    window.location.href = 'index.html';
    return;
  }

  document.getElementById('btn-logout').addEventListener('click', logout);

  const data = await getParentDashboardData(session.user.id, session.user.kelas);
  const siswa = data.siswa || session.user;

  // Identitas Siswa & Tombol WhatsApp Guru
  document.getElementById('ortu-nama-anak').textContent = siswa.nama_lengkap;
  document.getElementById('ortu-kelas-anak').textContent = `${siswa.kelas} • ${APP_CONFIG.namaSekolah}`;
  document.getElementById('ortu-poin-anak').textContent = `${siswa.total_poin || 0} ⭐`;

  const pesanWa = encodeURIComponent(
    `Assalamualaikum ${APP_CONFIG.namaGuru}, saya orang tua dari ananda *${siswa.nama_lengkap}* (${siswa.kelas}) ingin berkonsultasi mengenai perkembangan belajar ananda di ${APP_CONFIG.namaAplikasi}.`
  );
  document.getElementById('btn-wa-guru').href = `https://wa.me/${APP_CONFIG.nomorWaGuru}?text=${pesanWa}`;

  renderSummaryCards(data);
  renderSubjectChart(data);
  renderTasksTable(data);
  renderBehaviorLogs(data.behaviors);
}

// 1. Kartu Ringkasan Atas
function renderSummaryCards({ subjects, modules, progress }) {
  const subjectIds = new Set(subjects.map((s) => s.id));
  const classModules = modules.filter((m) => subjectIds.has(m.id_mapel));
  const completed = progress.filter((p) => p.status === 'selesai');

  const ratedItems = completed.filter((p) => Number(p.skor_nilai) > 0);
  const avgScore = ratedItems.length
    ? Math.round(ratedItems.reduce((sum, item) => sum + Number(item.skor_nilai), 0) / ratedItems.length)
    : 0;

  document.getElementById('ortu-rata-nilai').textContent = avgScore;
  document.getElementById('ortu-rasio-tugas').textContent = `${completed.length} / ${classModules.length}`;
}

// 2. Grafik Nilai Rata-rata per Mata Pelajaran
function renderSubjectChart({ subjects, modules, progress }) {
  const labels = subjects.map((s) => s.nama_mapel);
  const scores = subjects.map((sub) => {
    const modIds = new Set(modules.filter((m) => m.id_mapel === sub.id).map((m) => m.id));
    const subProg = progress.filter((p) => modIds.has(p.id_modul) && p.status === 'selesai');
    if (subProg.length === 0) return 0;
    const total = subProg.reduce((sum, item) => sum + Number(item.skor_nilai || 0), 0);
    return Math.round(total / subProg.length);
  });

  const ctx = document.getElementById('chart-nilai-mapel').getContext('2d');
  if (chartInstance) chartInstance.destroy();

  chartInstance = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Rata-rata Nilai',
        data: scores,
        backgroundColor: ['#38BDF8', '#34D399', '#FB923C', '#A78BFA', '#F87171', '#FBBF24'],
        borderRadius: 12,
        maxBarThickness: 48
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, max: 100, ticks: { stepSize: 20 } },
        x: { grid: { display: false } }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// 3. Daftar Tugas, PR & Ulangan CBT
function renderTasksTable({ subjects, modules, progress }) {
  const subjectIds = new Set(subjects.map((s) => s.id));
  const classModules = modules.filter((m) => subjectIds.has(m.id_mapel));
  const tbody = document.getElementById('tbody-tugas-anak');

  if (classModules.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-400 text-sm">Belum ada tugas atau materi yang diterbitkan guru.</td></tr>`;
    return;
  }

  tbody.innerHTML = classModules.map((mod) => {
    const prog = progress.find((p) => p.id_modul === mod.id);
    let badgeStatus = `<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-700 font-bold text-xs">Belum Dikerjakan</span>`;
    let nilaiText = '-';

    if (prog?.status === 'menunggu_nilai') {
      badgeStatus = `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">Menunggu Nilai</span>`;
    } else if (prog?.status === 'selesai') {
      badgeStatus = `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs">Selesai</span>`;
      nilaiText = `<span class="font-black text-slate-800">${prog.skor_nilai}</span>`;
    }

    return `
      <tr class="border-b border-sky-50">
        <td class="py-3.5 px-3 text-xs font-bold text-sky-700">${mod.mata_pelajaran?.ikon_pulau || ''} ${mod.mata_pelajaran?.nama_mapel || ''}</td>
        <td class="py-3.5 px-3 text-sm font-bold text-slate-800">
          ${mod.judul_materi}
          ${prog?.umpan_balik_guru ? `<p class="text-xs font-normal text-slate-500 mt-0.5">💬 Catatan Guru: "${prog.umpan_balik_guru}"</p>` : ''}
        </td>
        <td class="py-3.5 px-3">${badgeStatus}</td>
        <td class="py-3.5 px-3 text-right text-sm">${nilaiText}</td>
      </tr>
    `;
  }).join('');
}

// 4. Jurnal Catatan Perilaku dari Guru
function renderBehaviorLogs(behaviors) {
  const container = document.getElementById('list-catatan-perilaku');
  if (behaviors.length === 0) {
    container.innerHTML = `<p class="text-sm text-slate-400 italic py-3">Belum ada catatan perilaku khusus dari guru.</p>`;
    return;
  }

  container.innerHTML = behaviors.map((b) => {
    const isPositif = b.kategori === 'positif';
    return `
      <div class="p-4 rounded-2xl border-2 ${isPositif ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'} space-y-1">
        <div class="flex items-center justify-between text-xs font-extrabold">
          <span class="${isPositif ? 'text-emerald-700' : 'text-amber-800'}">${isPositif ? '👍 Apresiasi Sikap' : '💡 Perhatian & Pendampingan'}</span>
          <span class="text-slate-400">${b.tanggal}</span>
        </div>
        <p class="text-sm text-slate-800 font-medium">${b.isi_catatan}</p>
        ${b.bonus_poin ? `<p class="text-xs font-bold text-amber-600">Poin: ${b.bonus_poin > 0 ? '+' : ''}${b.bonus_poin} ⭐</p>` : ''}
      </div>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', initParentUI);