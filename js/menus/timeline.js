// =========================================================================
// MENU TIMELINE PRODUKSI
// API: getSheetData(Data_Project, Data_Timeline), saveTimelineBatch.
// Cara isi: pilih tahapan di legenda, lalu klik/geser di kotak tanggal baris project (1 kotak = 1 hari). Tersimpan otomatis.
// =========================================================================
const legendDataTimeline = [
    { code: 1, label: 'Survey Ulang', bgClass: 'bg-yellow-300', textClass: 'text-black' },
    { code: 2, label: 'Meeting Design', bgClass: 'bg-emerald-800', textClass: 'text-white' },
    { code: 3, label: 'Belanja', bgClass: 'bg-slate-800', textClass: 'text-white' },
    { code: 4, label: 'Pemotongan', bgClass: 'bg-red-800', textClass: 'text-white' },
    { code: 5, label: 'Perakitan', bgClass: 'bg-red-600', textClass: 'text-white' },
    { code: 6, label: 'QC 1', bgClass: 'bg-teal-700', textClass: 'text-white' },
    { code: 7, label: 'Finishing', bgClass: 'bg-fuchsia-600', textClass: 'text-white' },
    { code: 8, label: 'QC 2', bgClass: 'bg-cyan-700', textClass: 'text-white' },
    { code: 9, label: 'Packing', bgClass: 'bg-indigo-600', textClass: 'text-white' },
    { code: 10, label: 'Instalasi', bgClass: 'bg-green-600', textClass: 'text-white' },
    { code: 11, label: 'Sipil', bgClass: 'bg-orange-500', textClass: 'text-white' },
    { code: 12, label: 'Selesai', bgClass: 'bg-lime-400', textClass: 'text-black' }
];
const KODE_PACKING_TL = 9;   // target Reminder dihitung dari akhir tahap Packing

// ---------- tanggal (memakai tanggal LOKAL, bukan UTC, supaya "hari ini" benar di pagi hari WIB) ----------
const _p2Tl = n => String(n).padStart(2, '0');
const hariIniLokalTl = () => { const d = new Date(); return `${d.getFullYear()}-${_p2Tl(d.getMonth() + 1)}-${_p2Tl(d.getDate())}`; };
const _msTl = s => { const [y, m, d] = String(s).split('T')[0].split('-').map(Number); return Date.UTC(y, m - 1, d); };
const selisihHariTl = (a, b) => Math.round((_msTl(b) - _msTl(a)) / 86400000);
const fmtTglTl = s => { const [y, m, d] = String(s).split('T')[0].split('-'); return `${d}/${m}/${y.slice(2)}`; };
const escTl = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Rangkum timeline satu project per tahap: { kode: { mulai, selesai, hari } } (hari = jumlah tanggal yang diisi, termasuk hari mulai & selesai)
function ringkasTahapanTl(projTimeline) {
    const out = {};
    projTimeline.forEach(t => {
        if (!t.Tanggal_Mulai) return;
        const kode = parseInt(t.Kode_Tahapan), mulai = String(t.Tanggal_Mulai).split('T')[0], selesai = String(t.Tanggal_Selesai || t.Tanggal_Mulai).split('T')[0];
        const hari = Math.max(1, selisihHariTl(mulai, selesai) + 1), o = out[kode];
        if (!o) out[kode] = { mulai, selesai, hari }; else { o.hari += hari; if (mulai < o.mulai) o.mulai = mulai; if (selesai > o.selesai) o.selesai = selesai; }
    });
    return out;
}

// Reminder: sisa hari menuju target Packing (tanggal terakhir tahap Packing yang diisi).
function reminderPackingTl(item, ringkas, hariIni) {
    if (['Selesai', 'Komplain'].indexOf(normStatusTl(item.Status)) !== -1) return { teks: '', sub: '', kelas: '' };   // Packing sudah lewat
    const pk = ringkas[KODE_PACKING_TL];
    if (!pk) return { teks: '-', sub: 'Packing belum dijadwalkan', kelas: 'text-gray-400' };
    const sisa = selisihHariTl(hariIni, pk.selesai), sub = 'Target ' + fmtTglTl(pk.selesai);
    if (sisa > 0) return { teks: `${sisa} hari lagi`, sub, kelas: sisa <= 3 ? 'text-orange-600 font-bold' : 'text-gray-800 font-semibold' };
    if (sisa === 0) return { teks: 'Hari ini', sub, kelas: 'text-orange-600 font-bold' };
    // target sudah lewat: bila tahap sesudah Packing (Instalasi dst.) sudah dimulai berarti Packing terlewati sesuai rencana
    const lanjut = Object.keys(ringkas).some(k => parseInt(k) > KODE_PACKING_TL && ringkas[k].mulai <= hariIni);
    return lanjut ? { teks: 'Packing selesai', sub, kelas: 'text-green-700 font-semibold' } : { teks: `Terlambat ${-sisa} hari`, sub, kelas: 'text-red-600 font-bold' };
}

let rawTimelineData = [];

// PIC internal project: nama diambil dari Master_PIC lewat PIC_ID yang dipilih di Daftar Project.
let picMapTl = {}, picListTl = [];
async function muatPicTl() {
    picMapTl = {}; picListTl = [];
    try { const r = await sbKlien().from('Master_PIC').select('PIC_ID,Nama_PIC'); picListTl = r.data || []; picListTl.forEach(p => { picMapTl[p.PIC_ID] = p.Nama_PIC; }); } catch (e) { /* tabel PIC belum ada: kolom PIC tetap "-" */ }
}
const picAdaTl = id => !!id && picListTl.some(p => p.PIC_ID === id);

// ---------- Filter PIC (semua kategori) + halaman ----------
const BARIS_HAL_TL = 10;
let filterPicTl = '', halamanTl = 1;   // filterPicTl: '' = semua, '__none' = tanpa PIC borongan, selain itu PIC_ID borongan
// Lima tab, sama seperti Daftar Project: Project Masuk (Draft, Perencanaan RAP, status kosong), Running Project (Sedang Produksi), Instalasi, Komplain, Project Selesai (Selesai).
// Nama status lama (Perencanaan, Sedang Berjalan, Batal) tetap dikenali sebagai nama baru.
const TAB_TL = [['masuk', 'Project Masuk', 'fa-inbox', 'Belum ada project yang masuk.'], ['running', 'Running Project', 'fa-spinner', 'Belum ada project yang sedang produksi.'], ['instalasi', 'Instalasi', 'fa-tools', 'Belum ada project yang sedang instalasi.'],
    ['komplain', 'Komplain', 'fa-exclamation-triangle', 'Tidak ada project berstatus komplain.'], ['selesai', 'Project Selesai', 'fa-check-circle', 'Belum ada project yang selesai.']];
const normStatusTl = st => ({ 'Perencanaan': 'Perencanaan RAP', 'Sedang Berjalan': 'Sedang Produksi', 'Batal': 'Selesai' }[st] || st || '');
let tabTl = 'running';
const projectDiTimelineTl = () => currentProjectData.slice();
const tabProjectTl = p => { const n = normStatusTl(p.Status); return n === 'Sedang Produksi' ? 'running' : n === 'Instalasi' ? 'instalasi' : n === 'Komplain' ? 'komplain' : n === 'Selesai' ? 'selesai' : 'masuk'; };
// Urutan FIFO menurut jadwal: project yang jadwalnya mulai paling dulu di atas; yang belum punya jadwal paling bawah (lalu urut Project_ID).
// Kunci: tanggal mulai tahap paling awal, lalu tanggal selesai tahap paling akhir, lalu Project_ID.
function urutJadwalTl(daftar) {
    const rentang = {};
    rawTimelineData.forEach(t => {
        if (!t.Tanggal_Mulai) return;
        const m = String(t.Tanggal_Mulai).split('T')[0], a = String(t.Tanggal_Selesai || t.Tanggal_Mulai).split('T')[0], r = rentang[t.Project_ID];
        if (!r) rentang[t.Project_ID] = { mulai: m, akhir: a }; else { if (m < r.mulai) r.mulai = m; if (a > r.akhir) r.akhir = a; }
    });
    const id = (a, b) => String(a.Project_ID).localeCompare(String(b.Project_ID), 'en', { numeric: true });
    return daftar.slice().sort((a, b) => {
        const ra = rentang[a.Project_ID], rb = rentang[b.Project_ID];
        if (ra && rb) return (ra.mulai < rb.mulai ? -1 : ra.mulai > rb.mulai ? 1 : 0) || (ra.akhir < rb.akhir ? -1 : ra.akhir > rb.akhir ? 1 : 0) || id(a, b);
        if (ra || rb) return ra ? -1 : 1;
        return id(a, b);
    });
}
const projectAktifTl = () => urutJadwalTl(projectDiTimelineTl().filter(p => tabProjectTl(p) === tabTl));
function renderTabTl() {
    const el = document.getElementById('tab-timeline'); if (!el) return;
    const semua = projectDiTimelineTl(), n = t => semua.filter(p => tabProjectTl(p) === t).length;
    el.innerHTML = TAB_TL.map(([t, nama, ikon]) =>
        `<button type="button" data-tab="${t}" onclick="pilihTabTl('${t}')" class="tab-tl whitespace-nowrap px-4 py-2 rounded-t-lg border border-b-0 text-sm font-bold ${t === tabTl ? 'bg-teal-600 text-white border-teal-600 tab-aktif' : 'bg-white text-gray-600 hover:bg-gray-100'}"><i class="fas ${ikon} mr-1.5"></i>${nama} <span class="jml-tab ml-1 px-1.5 rounded-full text-xs ${t === tabTl ? 'bg-white text-teal-700' : 'bg-gray-200 text-gray-700'}">${n(t)}</span></button>`).join('');
}
function pilihTabTl(t) { if (t === tabTl) return; tabTl = t; halamanTl = 1; renderTabTl(); isiDropdownPicTl(); renderTableTimeline(true); const c = document.getElementById('table-container'); if (c) c.scrollTop = 0; }
function projectTampilTl() {
    const aktif = projectAktifTl();
    if (!filterPicTl) return aktif;
    if (filterPicTl === '__none') return aktif.filter(p => !picAdaTl(p.PIC_ID));
    return aktif.filter(p => p.PIC_ID === filterPicTl);
}
function isiDropdownPicTl() {
    const el = document.getElementById('filter-pic'); if (!el) return;
    const aktif = projectAktifTl(), semuaPic = picListTl.slice().sort((a, b) => String(a.Nama_PIC).localeCompare(String(b.Nama_PIC), 'id'));
    if (filterPicTl && filterPicTl !== '__none' && !semuaPic.some(p => p.PIC_ID === filterPicTl)) filterPicTl = '';
    const n = id => aktif.filter(p => p.PIC_ID === id).length;
    el.innerHTML = `<option value="">Semua PIC (${aktif.length})</option>` + semuaPic.map(p => `<option value="${escTl(p.PIC_ID)}">${escTl(p.Nama_PIC)} (${n(p.PIC_ID)})</option>`).join('')
        + `<option value="__none">Tanpa PIC (${aktif.filter(p => !picAdaTl(p.PIC_ID)).length})</option>`;
    el.value = filterPicTl;
}
function ubahFilterPicTl(v) { filterPicTl = v; halamanTl = 1; renderTableTimeline(true); }
function gantiHalamanTl(n) { halamanTl = n; renderTableTimeline(true); const c = document.getElementById('table-container'); if (c) c.scrollTop = 0; }
function renderPaginasiTl(total, dari, sampai, jmlHal) {
    const el = document.getElementById('pagination-timeline'); if (!el) return;
    if (!total) { el.innerHTML = ''; return; }
    const tampil = []; for (let i = 1; i <= jmlHal; i++) if (i === 1 || i === jmlHal || Math.abs(i - halamanTl) <= 1) tampil.push(i);
    let tombol = '', terakhir = 0;
    tampil.forEach(i => { if (i - terakhir > 1) tombol += '<span class="px-1 text-gray-400">...</span>'; terakhir = i;
        tombol += `<button type="button" onclick="gantiHalamanTl(${i})" class="hal-tl px-3 py-1 border rounded ${i === halamanTl ? 'bg-teal-600 text-white font-bold hal-aktif' : 'bg-white hover:bg-gray-100'}">${i}</button>`; });
    el.innerHTML = `<div class="text-gray-500">Menampilkan <b>${dari}-${sampai}</b> dari <b>${total}</b> project</div>` + (jmlHal > 1 ? `<div class="flex items-center gap-1">
        <button type="button" onclick="gantiHalamanTl(${halamanTl - 1})" class="px-3 py-1 border rounded bg-white hover:bg-gray-100 disabled:opacity-40" id="hal-prev" ${halamanTl === 1 ? 'disabled' : ''}>Prev</button>${tombol}
        <button type="button" onclick="gantiHalamanTl(${halamanTl + 1})" class="px-3 py-1 border rounded bg-white hover:bg-gray-100 disabled:opacity-40" id="hal-next" ${halamanTl === jmlHal ? 'disabled' : ''}>Next</button></div>` : '');
}
function picProjectTl(item) { return (item.PIC_ID && picMapTl[item.PIC_ID]) || '-'; }

async function renderMenuTimeline() {
    showLoading("Memuat Data Database Timeline...");
    
    const [projRes, timeRes] = await Promise.all([ apiGet('getSheetData', '&sheetName=Data_Project'), apiGet('getSheetData', '&sheetName=Data_Timeline') ]);
    await muatPicTl();
    hideLoading();

    if(projRes.success && timeRes.success) {
        currentProjectData = projRes.data;
        rawTimelineData = timeRes.data;
        
        let html = `
        <div class="bg-white border-b shadow-sm p-4 flex flex-col 2xl:flex-row justify-between items-start 2xl:items-center gap-4 mb-4 rounded no-print">
            <div class="w-full 2xl:flex-1 min-w-0">
                <h1 class="text-lg font-bold text-teal-700 mb-2 uppercase">A. Keterangan Kode Warna</h1>
                <div class="grid grid-cols-2 md:grid-cols-4 gap-2" id="legend-container"></div>
                <div class="mt-2 text-xs flex flex-wrap gap-x-3"><span id="info-tl"></span><span id="status-simpan-tl" class="font-bold"></span></div>
            </div>
            <div class="w-full 2xl:w-auto 2xl:shrink-0 flex flex-col sm:flex-row justify-start 2xl:justify-end items-start sm:items-center gap-3">
                <div class="flex flex-col gap-2 bg-gray-50 p-2 rounded border w-full sm:w-auto" id="kotak-filter-tl">
                    <div class="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                        <span class="text-sm font-bold text-gray-600">Filter:</span>
                        <div class="flex gap-2 w-full sm:w-auto">
                            <input type="date" id="filter-start" class="border p-1.5 text-sm rounded focus:outline-teal-500 w-full sm:w-auto">
                            <span class="text-sm text-gray-500 self-center">s/d</span>
                            <input type="date" id="filter-end" class="border p-1.5 text-sm rounded focus:outline-teal-500 w-full sm:w-auto">
                        </div>
                        <button onclick="terapkanFilterTimeline()" class="bg-teal-600 text-white px-3 py-1.5 rounded text-sm font-bold shadow hover:bg-teal-700 w-full sm:w-auto"><i class="fas fa-search"></i></button>
                    </div>
                    <div class="flex items-center gap-2" id="baris-filter-pic">
                        <label for="filter-pic" class="text-sm font-bold text-gray-600 whitespace-nowrap">PIC:</label>
                        <select id="filter-pic" onchange="ubahFilterPicTl(this.value)" class="border p-1.5 text-sm rounded focus:outline-teal-500 bg-white flex-1 min-w-0"></select>
                    </div>
                </div>
                <div class="inline-block bg-white border border-gray-300 rounded shadow-sm px-3 py-1 text-center w-full sm:w-auto">
                    <span class="text-gray-400 font-bold uppercase text-[10px]">Hari Ini</span>
                    <div class="text-lg font-bold text-yellow-500" id="current-date-display"></div>
                </div>
            </div>
        </div>
        <div id="tab-timeline" class="flex gap-1 no-print overflow-x-auto"></div>
        <div class="overflow-auto bg-white rounded-lg shadow border border-gray-200 relative print-area" id="table-container" style="max-height: 65vh;">
            <table class="text-left timeline-table bg-white" id="tabel-timeline" style="table-layout:fixed; width:100%;">
                <colgroup id="table-cols"></colgroup>
                <thead id="table-head"></thead>
                <tbody id="table-body"></tbody>
            </table>
        </div>
        <div id="pagination-timeline" class="mt-3 flex flex-wrap justify-between items-center gap-2 text-sm no-print"></div>`;
        
        document.getElementById('main-content').innerHTML = html;
        injectModalDetailTimeline();
        tahapAktifTl = null; renderLegendTimeline();
        filterPicTl = ''; halamanTl = 1; tabTl = 'running'; renderTabTl(); isiDropdownPicTl();

        const today = new Date();
        const start = new Date(today); start.setDate(today.getDate() - 7);
        // Rentang awal: sampai 60 hari ke depan, atau 14 hari setelah jadwal terjauh bila lebih jauh.
        const end = new Date(today); end.setDate(today.getDate() + 60);
        rawTimelineData.forEach(t => { const e = new Date(t.Tanggal_Selesai); if (!isNaN(e)) { e.setDate(e.getDate() + 14); if (e > end) end.setTime(e.getTime()); } });
        document.getElementById('filter-start').value = start.toISOString().split('T')[0];
        document.getElementById('filter-end').value = end.toISOString().split('T')[0];

        renderTableTimeline();
        pasangScrollTimeline();
        pasangPaintTimeline();
    } else {
        alert("Gagal memuat data. Pastikan Sheet 'Data_Timeline' sudah dibuat di Google Sheets Anda.");
    }
}

function terapkanFilterTimeline() { halamanTl = 1; renderTableTimeline(); }

// Geser ke kanan sampai ujung: rentang diperpanjang 30 hari lagi, posisi geser tetap, sehingga bulan berikutnya bisa dilihat terus.
let _tlMemperluas = false;
function pasangScrollTimeline() {
    const c = document.getElementById('table-container'); if (!c) return;
    c.addEventListener('scroll', () => {
        if (_tlMemperluas || c.scrollLeft + c.clientWidth < c.scrollWidth - 60) return;
        const endEl = document.getElementById('filter-end'), e = new Date(endEl.value); if (isNaN(e)) return;
        const batas = new Date(document.getElementById('filter-start').value); batas.setDate(batas.getDate() + 3 * 366); if (e >= batas) return;   // maksimal 3 tahun
        _tlMemperluas = true;
        e.setDate(e.getDate() + 30); endEl.value = e.toISOString().split('T')[0];
        const posisi = c.scrollLeft; renderTableTimeline(true); c.scrollLeft = posisi;
        setTimeout(() => { _tlMemperluas = false; }, 150);
    });
}

// ---------- Palet tahapan: pilih tahapan, lalu klik/geser di kotak tanggal ----------
let tahapAktifTl = null;      // kode tahapan terpilih; 'hapus' = penghapus; null = belum memilih
let _tlSeret = null;          // sedang klik/geser: { pId, peta, ubah }
let _tlUjungPasang = false;
const _tlSimpan = {};         // antrian simpan per project

function renderLegendTimeline() {
    const container = document.getElementById('legend-container'); if (!container) return;
    let html = '';
    legendDataTimeline.forEach(item => {
        const aktif = tahapAktifTl === item.code;
        html += `<button type="button" data-tahap="${item.code}" onclick="pilihTahapTl(${item.code})" class="flex items-center space-x-1.5 border p-1 rounded text-left hover:bg-gray-100 ${aktif ? 'ring-2 ring-teal-500 bg-teal-50 tahap-aktif' : 'bg-gray-50'}"><div class="w-5 h-5 flex items-center justify-center rounded font-bold text-[10px] ${item.bgClass} ${item.textClass}">${item.code}</div><span class="text-xs font-semibold text-gray-700">${escTl(item.label)}</span></button>`;
    });
    const hAktif = tahapAktifTl === 'hapus';
    html += `<button type="button" data-tahap="hapus" onclick="pilihTahapTl('hapus')" class="flex items-center space-x-1.5 border p-1 rounded text-left hover:bg-red-50 border-red-300 ${hAktif ? 'ring-2 ring-red-500 bg-red-50 tahap-aktif' : 'bg-white'}"><div class="w-5 h-5 flex items-center justify-center rounded text-[10px] bg-red-100 text-red-600"><i class="fas fa-eraser"></i></div><span class="text-xs font-semibold text-red-600">Hapus warna</span></button>`;
    container.innerHTML = html;
    isiInfoTl();
}

function isiInfoTl(peringatan) {
    const el = document.getElementById('info-tl'); if (!el) return;
    const l = legendDataTimeline.find(x => x.code === tahapAktifTl);
    el.className = peringatan ? 'text-orange-600 font-semibold' : 'text-gray-600';
    el.innerHTML = peringatan ? 'Pilih tahapan (atau Hapus warna) dulu di atas, lalu klik kotak tanggal.'
        : tahapAktifTl === 'hapus' ? '<b>Mode Hapus:</b> klik atau geser pada kotak berwarna untuk mengosongkannya.'
        : l ? `Tahapan aktif: <b>${escTl(l.label)}</b>. Klik atau geser di kotak tanggal baris project. Klik tahapan lagi untuk berhenti.`
        : 'Cara isi: pilih tahapan di atas, lalu klik atau geser di kotak tanggal pada baris project (1 kotak = 1 hari). Tersimpan otomatis.';
    const tb = document.getElementById('table-body');
    if (tb) { tb.style.cursor = tahapAktifTl === null ? '' : 'crosshair'; tb.style.userSelect = tahapAktifTl === null ? '' : 'none'; }
}

function pilihTahapTl(kode) { tahapAktifTl = (tahapAktifTl === kode) ? null : kode; renderLegendTimeline(); }

function setStatusSimpanTl(teks, galat) {
    const el = document.getElementById('status-simpan-tl'); if (!el) return;
    el.textContent = teks; el.className = 'font-bold ' + (galat ? 'text-red-600' : teks === 'Tersimpan' ? 'text-green-600' : 'text-gray-500');
}

// Jadwal satu project <-> peta hari { 'YYYY-MM-DD': kode }. Kotak bersebelahan dengan tahapan sama digabung jadi satu baris.
function petaHariTl(pId) {
    const peta = {};
    rawTimelineData.filter(t => t.Project_ID === pId && t.Tanggal_Mulai).forEach(t => {
        const a = _msTl(t.Tanggal_Mulai), b = _msTl(t.Tanggal_Selesai || t.Tanggal_Mulai), kode = parseInt(t.Kode_Tahapan);
        if (isNaN(a) || isNaN(b)) return;
        for (let m = a; m <= b; m += 86400000) peta[new Date(m).toISOString().slice(0, 10)] = kode;
    });
    return peta;
}
function barisDariPetaTl(pId, peta) {
    const rows = []; let cur = null;
    Object.keys(peta).sort().forEach(d => {
        const k = peta[d];
        if (cur && cur.kode === k && selisihHariTl(cur.selesai, d) === 1) cur.selesai = d; else { cur = { kode: k, mulai: d, selesai: d }; rows.push(cur); }
    });
    const ts = Date.now();
    return rows.map((r, i) => ({ ID_Timeline: `TML-${pId}-${r.kode}-${ts}-${i}`, Project_ID: pId, Kode_Tahapan: r.kode, Tanggal_Mulai: r.mulai, Tanggal_Selesai: r.selesai }));
}
function terapkanPetaTl(pId, peta) {
    rawTimelineData = rawTimelineData.filter(t => t.Project_ID !== pId).concat(barisDariPetaTl(pId, peta));
    jadwalkanSimpanTl(pId);
}

// Simpan otomatis: ditunda sebentar supaya geseran banyak kotak jadi satu simpanan; simpanan per project tidak pernah tumpang tindih.
function jadwalkanSimpanTl(pId) {
    const s = _tlSimpan[pId] || (_tlSimpan[pId] = { timer: null, jalan: false, ulang: false });
    clearTimeout(s.timer); setStatusSimpanTl('Menyimpan...');
    s.timer = setTimeout(() => jalankanSimpanTl(pId), 250);
}
async function jalankanSimpanTl(pId) {
    const s = _tlSimpan[pId]; if (s.jalan) { s.ulang = true; return; }
    s.jalan = true;
    try {
        do {
            s.ulang = false;
            const rows = rawTimelineData.filter(t => t.Project_ID === pId).map(t => [t.ID_Timeline, pId, t.Kode_Tahapan, t.Tanggal_Mulai, t.Tanggal_Selesai]);
            let res; try { res = await apiPost({ action: 'saveTimelineBatch', projectId: pId, rows }); } catch (e) { res = { success: false, message: e.message }; }
            if (!res || !res.success) { await gagalSimpanTl(res && res.message); return; }
        } while (s.ulang);
        setStatusSimpanTl('Tersimpan');
    } finally { s.jalan = false; }
}
async function gagalSimpanTl(pesan) {
    setStatusSimpanTl('Gagal menyimpan', true);
    alert('Gagal menyimpan timeline: ' + (pesan || 'tidak diketahui') + '\nData dimuat ulang dari server.');
    const r = await apiGet('getSheetData', '&sheetName=Data_Timeline');
    if (r && r.success) { rawTimelineData = r.data; renderTableTimeline(true); }
}

function pasangPaintTimeline() {
    const body = document.getElementById('table-body'); if (!body) return;
    body.addEventListener('mousedown', e => {
        const td = e.target.closest && e.target.closest('td[data-p]'); if (!td || e.button > 0) return;
        if (tahapAktifTl === null) { isiInfoTl(true); return; }
        e.preventDefault();
        _tlSeret = { pId: td.dataset.p, peta: petaHariTl(td.dataset.p), ubah: false };
        catKotakTl(td);
    });
    body.addEventListener('mouseover', e => {
        if (!_tlSeret) return;
        const td = e.target.closest && e.target.closest('td[data-p]');
        if (td && td.dataset.p === _tlSeret.pId) catKotakTl(td);
    });
    if (!_tlUjungPasang) { _tlUjungPasang = true; document.addEventListener('mouseup', selesaiSeretTl); }
}
function catKotakTl(td) {
    const S = _tlSeret, d = td.dataset.d, k = tahapAktifTl === 'hapus' ? null : tahapAktifTl;
    if (k === null) { if (!(d in S.peta)) return; delete S.peta[d]; } else { if (S.peta[d] === k) return; S.peta[d] = k; }
    S.ubah = true;
    legendDataTimeline.forEach(l => td.classList.remove(l.bgClass, l.textClass));
    td.textContent = '';
    if (k !== null) { const l = legendDataTimeline.find(x => x.code === k); td.classList.add(l.bgClass, l.textClass); }
}
function selesaiSeretTl() {
    const S = _tlSeret; if (!S) return; _tlSeret = null; if (!S.ubah) return;
    terapkanPetaTl(S.pId, S.peta);
    const c = document.getElementById('table-container'), x = c ? c.scrollLeft : 0, y = c ? c.scrollTop : 0;
    renderTableTimeline(true); if (c) { c.scrollLeft = x; c.scrollTop = y; }
    const m = document.getElementById('modal-timeline-detail'); if (m && m.style.display === 'flex' && m.dataset.p === S.pId) bukaDetailTahapan(S.pId);
}

// Hapus semua kotak satu tahapan pada satu project (tombol tong sampah di rincian)
function hapusTahapTl(pId, kode) {
    const l = legendDataTimeline.find(x => x.code === kode), peta = petaHariTl(pId);
    const n = Object.keys(peta).filter(d => peta[d] === kode).length; if (!n) return;
    if (!confirm(`Hapus semua warna tahapan "${l ? l.label : kode}" (${n} hari) pada project ini?`)) return;
    Object.keys(peta).forEach(d => { if (peta[d] === kode) delete peta[d]; });
    terapkanPetaTl(pId, peta);
    const c = document.getElementById('table-container'), x = c ? c.scrollLeft : 0;
    renderTableTimeline(true); if (c) c.scrollLeft = x;
    bukaDetailTahapan(pId);
}

// Status otomatis: mengikuti kegiatan yang dijadwalkan pada HARI INI (atau tahap terakhir yang sudah dilewati)
function statusTahapTl(item, projTimeline, targetDateStr) {
    const st = normStatusTl(item.Status);
    let label = (st || "MENUNGGU").toUpperCase();
    let warna = st === "Selesai" ? "bg-lime-400 text-black" : st === "Komplain" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500";
    // tahap otomatis dari jadwal hanya untuk project yang masih di jalur produksi
    if (["Perencanaan RAP", "Sedang Produksi", "Instalasi"].indexOf(st) !== -1 && projTimeline.length > 0) {
        const todayTime = new Date(targetDateStr).getTime();
        let latestStageCode = 0, isOngoing = false;
        projTimeline.forEach(t => {
            const start = new Date(t.Tanggal_Mulai.split('T')[0]).getTime(), end = new Date(t.Tanggal_Selesai.split('T')[0]).getTime(), code = parseInt(t.Kode_Tahapan);
            if (todayTime >= start && todayTime <= end) { if (code > latestStageCode) { latestStageCode = code; isOngoing = true; } }
            else if (todayTime > end) { if (code > latestStageCode && !isOngoing) latestStageCode = code; }
        });
        const leg = latestStageCode > 0 && legendDataTimeline.find(x => x.code === latestStageCode);
        if (leg) { label = leg.label; warna = `${leg.bgClass} ${leg.textClass}`; }
        else if (latestStageCode === 0) { label = "Menunggu Mulai"; warna = "bg-blue-50 text-blue-600"; }
    }
    return { label, warna };
}

// Lebar kolom Data Project mengikuti isi terpanjang (semua project di tab/filter yang sedang tampil), supaya tiap isian cukup satu baris.
let _kanvasTl = null;
function ukurTeksTl(teks, font) {
    try {
        if (!_kanvasTl) _kanvasTl = document.createElement('canvas').getContext('2d');
        if (!_kanvasTl) throw 0;
        _kanvasTl.font = font + ' ' + (getComputedStyle(document.body).fontFamily || 'sans-serif');
        const w = _kanvasTl.measureText(String(teks)).width;
        if (w > 0) return w;
    } catch (e) { /* tanpa canvas: perkiraan per huruf */ }
    return String(teks).length * (/bold/.test(font) ? 6.6 : 6.1);
}
function hitungKolomTl(daftar, ringkasDari, hariIni) {
    const maks = [['PIC Klien', 'bold 10px'], ['Nama Project', 'bold 10px'], ['PIC', 'bold 10px'], ['Status', 'bold 10px'], ['Reminder', 'bold 10px']].map(([h, f]) => ukurTeksTl(h.toUpperCase(), f));
    daftar.forEach(item => {
        const pt = rawTimelineData.filter(t => t.Project_ID === item.Project_ID), rm = reminderPackingTl(item, ringkasDari(pt), hariIni);
        const w = [ukurTeksTl(item.Nama_PIC_Klien || '-', 'bold 11px'), ukurTeksTl(item.Nama_Project || '-', '11px'), ukurTeksTl(picProjectTl(item), '11px'),
            ukurTeksTl(statusTahapTl(item, pt, hariIni).label, 'bold 10px'), Math.max(ukurTeksTl(rm.teks, 'bold 10px'), ukurTeksTl(rm.sub, '9px'))];
        w.forEach((x, i) => { if (x > maks[i]) maks[i] = x; });
    });
    const minim = [70, 90, 50, 70, 80];
    return maks.map((w, i) => Math.max(minim[i], Math.ceil(w) + 22));   // 16px padding + 6px cadangan
}

function renderTableTimeline(pertahankanPosisi) {
    const tglMulaiStr = document.getElementById('filter-start').value, tglSelesaiStr = document.getElementById('filter-end').value;
    if(!tglMulaiStr || !tglSelesaiStr) return alert("Pilih rentang tanggal terlebih dahulu!");

    const startDate = new Date(tglMulaiStr), endDate = new Date(tglSelesaiStr), targetDateStr = hariIniLokalTl();
    const timelineDates = [], monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    
    let curr = new Date(startDate);
    while (curr <= endDate) { timelineDates.push(new Date(curr)); curr.setDate(curr.getDate() + 1); }

    const todayArr = targetDateStr.split('-');
    document.getElementById('current-date-display').innerText = `${todayArr[2]}/${todayArr[1]}/${todayArr[0].substring(2)}`;

    let monthHeadersHtml = '', currentMonth = -1, currentYear = -1, monthColspan = 0;
    timelineDates.forEach((date, index) => {
        const m = date.getMonth(), y = date.getFullYear();
        if (m !== currentMonth) {
            if (currentMonth !== -1) monthHeadersHtml += `<th colspan="${monthColspan}" class="px-2 py-1.5 text-center border-r border-b border-gray-400 font-bold bg-teal-600 text-white shadow-bottom sticky-header-top">${monthNames[currentMonth]} ${currentYear}</th>`;
            currentMonth = m; currentYear = y; monthColspan = 1;
        } else monthColspan++;
        if (index === timelineDates.length - 1) monthHeadersHtml += `<th colspan="${monthColspan}" class="px-2 py-1.5 text-center border-r border-b border-gray-400 font-bold bg-teal-600 text-white shadow-bottom sticky-header-top">${monthNames[currentMonth]} ${currentYear}</th>`;
    });

    // Lebar kolom data dibuat tetap supaya posisi kolom menempel (sticky) pas dan tanpa celah.
    const semuaTampil = projectTampilTl(), lebarKol = hitungKolomTl(semuaTampil, ringkasTahapanTl, targetDateStr);
    const KOL_TL = [['PIC Klien', lebarKol[0]], ['Nama Project', lebarKol[1]], ['PIC', lebarKol[2]], ['Status', lebarKol[3]], ['Reminder', lebarKol[4]]];
    const kiriTl = []; KOL_TL.reduce((x, k) => (kiriTl.push(x), x + k[1]), 0);
    const lebarDataTl = KOL_TL.reduce((x, k) => x + k[1], 0);
    document.getElementById('table-cols').innerHTML = KOL_TL.map(k => `<col style="width:${k[1]}px">`).join('') + timelineDates.map(() => '<col style="width:28px">').join('');
    document.getElementById('tabel-timeline').style.width = (lebarDataTl + 28 * timelineDates.length) + 'px';
    let headerRow1 = `<tr class="bg-teal-600 text-white text-[10px] uppercase tracking-wide"><th colspan="5" class="px-4 py-2 text-center border-r-2 border-b border-gray-400 sticky-corner bg-teal-700 z-40 shadow-right shadow-bottom">DATA PROJECT</th>${monthHeadersHtml}</tr>`;
    
    let dateHeadersHtml = '';
    timelineDates.forEach(date => {
        const dStr = date.toISOString().split('T')[0], isToday = (dStr === targetDateStr);
        let classes = `min-w-[28px] w-[28px] max-w-[28px] py-1 text-center font-semibold text-xs border-r border-b border-gray-300 sticky-header-top z-20 shadow-bottom ${isToday ? 'bg-yellow-400 text-black today-highlight-header' : 'bg-gray-200 text-gray-700'}`;
        dateHeadersHtml += `<th class="${classes}">${date.getDate()}</th>`;
    });

    const thTl = (i, extra) => `<th class="px-2 py-1.5 sticky-col-left z-30 shadow-bottom bg-gray-200 whitespace-nowrap ${extra || ''}" style="left:${kiriTl[i]}px; width:${KOL_TL[i][1]}px;">${KOL_TL[i][0]}</th>`;
    let headerRow2 = `<tr class="bg-gray-200 text-gray-600 text-[10px] uppercase font-bold sticky-header-top shadow-bottom z-30">
        ${thTl(0)}${thTl(1)}${thTl(2, 'text-center')}${thTl(3, 'text-center')}${thTl(4, 'text-center shadow-right border-r-2 border-gray-400')}
        ${dateHeadersHtml}</tr>`;
    
    document.getElementById('table-head').innerHTML = headerRow1 + headerRow2;

    let bodyHtml = '';
    const jmlHal = Math.max(1, Math.ceil(semuaTampil.length / BARIS_HAL_TL));
    if (halamanTl > jmlHal) halamanTl = jmlHal; if (halamanTl < 1) halamanTl = 1;
    const activeProjects = semuaTampil.slice((halamanTl - 1) * BARIS_HAL_TL, halamanTl * BARIS_HAL_TL);
    renderPaginasiTl(semuaTampil.length, (halamanTl - 1) * BARIS_HAL_TL + 1, (halamanTl - 1) * BARIS_HAL_TL + activeProjects.length, jmlHal);

    if(activeProjects.length === 0) {
        bodyHtml = `<tr><td colspan="${5 + timelineDates.length}" class="p-6 text-center text-gray-500 italic">${filterPicTl ? 'Tidak ada project untuk PIC ini.' : TAB_TL.find(x => x[0] === tabTl)[3]}</td></tr>`;
    } else {
        activeProjects.forEach(item => {
            const projTimeline = rawTimelineData.filter(t => t.Project_ID === item.Project_ID);
            const daily = {};
            projTimeline.forEach(event => {
                if(!event.Tanggal_Mulai || !event.Tanggal_Selesai) return;
                let dCurr = new Date(event.Tanggal_Mulai.split('T')[0]), dEnd = new Date(event.Tanggal_Selesai.split('T')[0]), isFirst = true;
                while(dCurr <= dEnd) { daily[dCurr.toISOString().split('T')[0]] = { code: parseInt(event.Kode_Tahapan), showNumber: isFirst }; isFirst = false; dCurr.setDate(dCurr.getDate()+1); }
            });

            const { label: currentStageLabel, warna: currentStageColor } = statusTahapTl(item, projTimeline, targetDateStr);

            let tCells = '';
            timelineDates.forEach(date => {
                const dStr = date.toISOString().split('T')[0], sc = daily[dStr];
                let content = '', cClasses = `text-center text-[10px] font-bold border-r border-gray-200 p-0 m-0 w-[28px] max-w-[28px] ${(dStr===targetDateStr && !sc) ? 'bg-yellow-50' : ''}`;
                if(sc) {
                    const l = legendDataTimeline.find(x => x.code === sc.code);
                    cClasses += l ? ` ${l.bgClass} ${l.textClass}` : '';
                    content = sc.showNumber ? date.getDate() : (sc.code===1 ? '<span class="text-yellow-600/70">-</span>' : (sc.code===10 ? '<span class="text-green-900/40">-</span>' : ''));
                }
                tCells += `<td class="${cClasses}" data-p="${escTl(item.Project_ID)}" data-d="${dStr}">${content}</td>`;
            });

            const rm = reminderPackingTl(item, ringkasTahapanTl(projTimeline), targetDateStr);
            bodyHtml += `<tr class="hover:bg-blue-50 text-[11px] bg-white transition-colors">
                <td class="px-2 py-1 font-bold sticky-col-left bg-inherit text-indigo-800 cursor-pointer hover:underline nama-detail-tl" title="Klik untuk melihat rincian hari tiap tahap" onclick="bukaDetailTahapan('${escTl(item.Project_ID)}')" style="left:${kiriTl[0]}px; width:${KOL_TL[0][1]}px; white-space:nowrap; line-height:1.2;">${escTl(item.Nama_PIC_Klien || '-')}</td>
                <td class="px-2 py-1 sticky-col-left bg-inherit" style="left:${kiriTl[1]}px; width:${KOL_TL[1][1]}px; white-space:nowrap; line-height:1.2;">${escTl(item.Nama_Project || '-')}</td>
                <td class="px-1 py-1 text-center sticky-col-left bg-inherit text-gray-400 kolom-pic" style="left:${kiriTl[2]}px; width:${KOL_TL[2][1]}px; white-space:nowrap; line-height:1.2;">${escTl(picProjectTl(item))}</td>
                <td class="px-1 py-1 text-center font-bold sticky-col-left z-10 ${currentStageColor} text-[10px] leading-tight" style="left:${kiriTl[3]}px; width:${KOL_TL[3][1]}px; white-space:nowrap;">${escTl(currentStageLabel)}</td>
                <td class="px-1 py-1 text-center sticky-col-left z-10 shadow-right border-r-2 border-gray-400 bg-inherit text-[10px] leading-tight kolom-reminder" style="left:${kiriTl[4]}px; width:${KOL_TL[4][1]}px; white-space:nowrap;"><div class="${rm.kelas}">${rm.teks}</div><div class="text-[9px] text-gray-400 font-normal">${rm.sub}</div></td>
                ${tCells}
            </tr>`;
        });
    }
    
    document.getElementById('table-body').innerHTML = bodyHtml;
    // Auto Scroll ke Hari Ini
    if (!pertahankanPosisi) setTimeout(() => { const tCell = document.querySelector('.today-highlight-header'); if(tCell) document.getElementById('table-container').scrollLeft = tCell.offsetLeft - 300; }, 100);
}

// ---------- Rincian hari per tahap (klik nama project) ----------
function injectModalDetailTimeline() {
    if (document.getElementById('modal-timeline-detail')) return;
    document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-timeline-detail" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-xl relative max-h-[90vh] flex flex-col">
            <h3 class="text-lg font-bold text-gray-800 mb-1 border-b pb-2"><i class="fas fa-stopwatch text-teal-600 mr-2"></i> Rincian Tahapan</h3>
            <div class="text-sm font-bold text-indigo-700 mb-3" id="detail-tl-nama"></div>
            <div class="flex-1 overflow-y-auto pr-1" id="detail-tl-isi"></div>
            <div class="flex justify-end border-t pt-3 mt-3"><button onclick="document.getElementById('modal-timeline-detail').style.display='none'" class="bg-gray-400 hover:bg-gray-500 text-white px-5 py-2 rounded shadow">Tutup</button></div>
        </div>
    </div>`);
}

function bukaDetailTahapan(pId) {
    const proj = currentProjectData.find(p => p.Project_ID === pId); if (!proj) return;
    const hariIni = hariIniLokalTl(), ringkas = ringkasTahapanTl(rawTimelineData.filter(t => t.Project_ID === pId)), rm = reminderPackingTl(proj, ringkas, hariIni);
    let totalHari = 0, awal = '', akhir = '';
    const baris = legendDataTimeline.map(l => {
        const r = ringkas[l.code];
        const lencana = `<span class="inline-flex w-6 h-6 items-center justify-center rounded text-[11px] font-bold ${l.bgClass} ${l.textClass}">${l.code}</span>`;
        if (!r) return `<tr class="border-b text-gray-400"><td class="p-2">${lencana}</td><td class="p-2">${escTl(l.label)}</td><td class="p-2 text-xs">belum diisi</td><td class="p-2 text-right">-</td><td class="p-2"></td><td class="p-2"></td></tr>`;
        totalHari += r.hari; if (!awal || r.mulai < awal) awal = r.mulai; if (!akhir || r.selesai > akhir) akhir = r.selesai;
        let st = '<span class="text-gray-500">Terjadwal</span>';
        if (r.selesai < hariIni) st = '<span class="text-green-700 font-semibold">Selesai</span>';
        else if (r.mulai <= hariIni) st = `<span class="text-red-600 font-semibold">Berjalan (hari ke-${selisihHariTl(r.mulai, hariIni) + 1})</span>`;
        return `<tr class="border-b"><td class="p-2">${lencana}</td><td class="p-2 font-semibold text-gray-700">${escTl(l.label)}</td><td class="p-2 text-xs text-gray-600">${fmtTglTl(r.mulai)} - ${fmtTglTl(r.selesai)}</td><td class="p-2 text-right font-bold hari-tahap">${r.hari} hari</td><td class="p-2 text-xs">${st}</td><td class="p-2 text-right"><button type="button" class="hapus-tahap text-red-500 hover:text-red-700" title="Hapus warna tahapan ini" onclick="hapusTahapTl('${escTl(pId)}', ${l.code})"><i class="fas fa-trash"></i></button></td></tr>`;
    }).join('');
    const span = awal ? selisihHariTl(awal, akhir) + 1 : 0;
    document.getElementById('detail-tl-nama').innerText = `${proj.Nama_PIC_Klien || ''} - ${proj.Nama_Project || ''}`;
    document.getElementById('detail-tl-isi').innerHTML = `
        <div class="bg-indigo-50 border border-indigo-200 rounded p-2 mb-3 text-sm flex justify-between items-center"><span class="text-gray-600">Target Packing${ringkas[KODE_PACKING_TL] ? ' (' + fmtTglTl(ringkas[KODE_PACKING_TL].selesai) + ')' : ''}</span><span class="font-bold ${rm.kelas}" id="detail-tl-reminder">${rm.teks || (proj.Status === 'Selesai' ? 'Project selesai' : '-')}</span></div>
        <table class="w-full text-sm"><thead><tr class="bg-gray-100 text-xs text-gray-500 uppercase text-left"><th class="p-2 w-10"></th><th class="p-2">Tahap</th><th class="p-2">Tanggal</th><th class="p-2 text-right">Lama</th><th class="p-2">Status</th><th class="p-2"></th></tr></thead><tbody>${baris}</tbody>
        <tfoot><tr class="bg-gray-50 font-bold"><td class="p-2" colspan="3">Total hari yang dijadwalkan</td><td class="p-2 text-right" id="detail-tl-total">${totalHari} hari</td><td></td><td></td></tr>
        ${awal ? `<tr class="text-xs text-gray-500"><td class="p-2" colspan="6">Dari ${fmtTglTl(awal)} sampai ${fmtTglTl(akhir)}: ${span} hari kalender${span !== totalHari ? ' (ada tahap yang berjalan bersamaan atau jeda antar tahap)' : ''}.</td></tr>` : ''}</tfoot></table>
        <p class="text-[11px] text-gray-400 italic mt-2">Lama = jumlah kotak tanggal yang diwarnai pada tahapan tersebut. Tong sampah menghapus semua warna tahapan itu.</p>`;
    const md = document.getElementById('modal-timeline-detail'); md.dataset.p = pId; md.style.display = 'flex';
}
