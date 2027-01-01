// =========================================================================
// MENU DAFTAR PROJECT
// API: getDashboardData, getSheetData(Data_Project), save/update/deleteMasterData.
// =========================================================================
// state milik menu ini
let rawDashboardData = [], filteredDashboardData = [];
let currentPageProj = 1;
// Status project: Draft, Perencanaan RAP, Sedang Produksi, Instalasi, Selesai, Komplain.
// Daftar Project dipisah 5 tab: Masuk (Draft/Perencanaan RAP/kosong), Running (Sedang Produksi), Instalasi, Komplain, Selesai.
// Nama status lama (Perencanaan, Sedang Berjalan, Batal) tetap dikenali dan ditampilkan sebagai nama baru, supaya data lama aman sebelum SQL migrasi dijalankan.
const STATUS_PROJ = ['Draft', 'Perencanaan RAP', 'Sedang Produksi', 'Instalasi', 'Selesai', 'Komplain'];
const normStatusProj = st => ({ 'Perencanaan': 'Perencanaan RAP', 'Sedang Berjalan': 'Sedang Produksi', 'Batal': 'Selesai' }[st] || st || '');
const WARNA_STATUS_PROJ = { 'Perencanaan RAP': 'bg-violet-100 text-violet-700', 'Sedang Produksi': 'bg-blue-100 text-blue-700', 'Instalasi': 'bg-amber-100 text-amber-800', 'Selesai': 'bg-green-100 text-green-700', 'Komplain': 'bg-red-100 text-red-700' };
const TAB_PROJ = [['masuk', 'Project Masuk'], ['running', 'Running Project'], ['instalasi', 'Instalasi'], ['komplain', 'Komplain'], ['selesai', 'Project Selesai']];
let tabProj = 'running';
const tabStatusProj = st => { const n = normStatusProj(st); return n === 'Sedang Produksi' ? 'running' : n === 'Instalasi' ? 'instalasi' : n === 'Komplain' ? 'komplain' : n === 'Selesai' ? 'selesai' : 'masuk'; };
const KELAS_TAB_PROJ_AKTIF = 'border-indigo-600 text-indigo-700 bg-indigo-50', KELAS_TAB_PROJ_BIASA = 'border-transparent text-gray-500 hover:text-gray-700';
function htmlTabProject() {
    return `<div class="flex gap-1 border-b mb-3 overflow-x-auto" id="tab-project">${TAB_PROJ.map(([k, n]) => `<button type="button" data-tab="${k}" onclick="pilihTabProject('${k}')" class="tab-project whitespace-nowrap px-4 py-2 text-sm font-semibold border-b-2 -mb-px rounded-t ${k === tabProj ? KELAS_TAB_PROJ_AKTIF : KELAS_TAB_PROJ_BIASA}">${n} <span class="text-xs font-normal opacity-70">(${rawDashboardData.filter(p => tabStatusProj(p.Status || '') === k).length})</span></button>`).join('')}</div>`;
}
function pilihTabProject(k) {
    tabProj = k;
    document.querySelectorAll('.tab-project').forEach(b => { b.className = 'tab-project whitespace-nowrap px-4 py-2 text-sm font-semibold border-b-2 -mb-px rounded-t ' + (b.dataset.tab === k ? KELAS_TAB_PROJ_AKTIF : KELAS_TAB_PROJ_BIASA); });
    cariProjectList();
}
const ROWS_PROJ = 10;
let daftarPicProject = null;   // isi Master_PIC; null = tabel PIC belum dibuat
const escPrj = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const picById = id => (daftarPicProject || []).find(p => p.PIC_ID === id);
async function muatPicProject() {
    try { const r = await sbKlien().from('Master_PIC').select('PIC_ID,Nama_PIC,Anggota,No_HP,Alamat').order('Nama_PIC', { ascending: true }); daftarPicProject = r.error ? null : (r.data || []); }
    catch (e) { daftarPicProject = null; }
}

async function loadProjectData() {
    showLoading("Memuat Data Project...");
    const [dashRes, projRes] = await Promise.all([ apiGet('getDashboardData'), apiGet('getSheetData', '&sheetName=Data_Project'), muatPicProject() ]);
    hideLoading();
    if(dashRes.success && projRes.success) {
        currentProjectData = projRes.data;
        rawDashboardData = dashRes.data.map(r => {
            let fd = projRes.data.find(x => x.Project_ID === r.Project_ID);
            if(fd) { r.Nama_PIC_Klien = fd.Nama_PIC_Klien; r.rowIndex = fd.rowIndex; r.PIC_ID = fd.PIC_ID; } return r;
        });
        currentPageProj = 1; renderProjectPage(); 
    } else alert("Gagal memuat Project!");
}

function renderProjectPage() {
    document.getElementById('main-content').innerHTML = `<div class="mb-4 flex justify-between items-center"><button onclick="openModalProject(false)" class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded shadow"><i class="fas fa-plus mr-2"></i>Tambah Project</button><div class="relative"><i class="fas fa-search absolute left-3 top-2.5 text-gray-400"></i><input type="text" id="search-project" onkeyup="cariProjectList()" placeholder="Cari Project..." class="pl-10 border border-gray-300 p-2 rounded-lg w-72 text-sm focus:outline-indigo-500"></div></div>${htmlTabProject()}<div class="bg-white rounded-lg shadow overflow-hidden flex flex-col"><div class="overflow-x-auto"><table class="min-w-full text-left border-collapse"><thead><tr class="bg-gray-800 text-white text-sm"><th class="p-3">Project ID</th><th class="p-3 w-1/3">Klien & Detail</th><th class="p-3 whitespace-nowrap">Tanggal PO</th><th class="p-3 text-right">RAP Awal</th><th class="p-3 text-right" title="Total belanja (Barang Masuk) yang dialokasikan ke project ini">Alokasi Stok</th><th class="p-3 text-right border-l border-gray-700">Final</th><th class="p-3 text-center">Status</th><th class="p-3 text-center">Aksi</th></tr></thead><tbody id="tbody-project"></tbody></table></div><div id="pagination-project" class="p-3 bg-white border-t border-gray-200 flex justify-between items-center text-sm"></div></div>`;
    cariProjectList();   // terapkan tab aktif + isi kotak cari
}

function renderTbodyProject() {
    let tbody = document.getElementById('tbody-project'); let html = '';
    const tot = Math.ceil(filteredDashboardData.length / ROWS_PROJ) || 1; if(currentPageProj > tot) currentPageProj = tot;
    const slice = filteredDashboardData.slice((currentPageProj - 1) * ROWS_PROJ, currentPageProj * ROWS_PROJ);
    
    if(slice.length === 0) html = `<tr><td colspan="8" class="p-6 text-center text-gray-500 italic">${rawDashboardData.length && !(document.getElementById('search-project') || {}).value ? 'Tidak ada project di tab ini.' : 'Project tidak ditemukan.'}</td></tr>`; 
    else {
        slice.forEach(r => {
            const sc = WARNA_STATUS_PROJ[normStatusProj(r.Status)] || "bg-gray-200 text-gray-700";
            html += `<tr class="border-b hover:bg-indigo-50 text-sm"><td class="p-3 font-semibold text-gray-600">${r.Project_ID}</td><td class="p-3"><div class="font-bold text-indigo-700 text-base mb-0.5"><i class="fas fa-user-tag text-gray-400 mr-1 text-xs"></i> ${escPrj(r.Nama_PIC_Klien || '-')}</div><div class="text-xs text-gray-500">Proyek: ${escPrj(r.Nama_Project)} | Brand: ${escPrj(r.Brand || '-')}${picNamaProject(r.PIC_ID) ? ' | PIC: ' + escPrj(picNamaProject(r.PIC_ID)) : ''}</div></td><td class="p-3 whitespace-nowrap text-gray-600 tgl-po">${String(r.Tanggal_Mulai || '').split('T')[0].split('-').reverse().join('-') || '-'}</td><td class="p-3 text-right font-medium text-gray-700">Rp ${Number(r.Total_Awal || 0).toLocaleString('id-ID')}</td><td class="p-3 text-right font-medium text-emerald-700">Rp ${Number(r.Alokasi_Stok || 0).toLocaleString('id-ID')}</td><td class="p-3 text-right font-bold text-indigo-700 border-l border-gray-200 bg-indigo-50/30">Rp ${Number(r.Total_Final || 0).toLocaleString('id-ID')}</td><td class="p-3 text-center"><span class="${sc} px-2 py-1 rounded text-xs font-bold shadow-sm">${escPrj(normStatusProj(r.Status) || '-')}</span></td><td class="p-3 text-center whitespace-nowrap"><button class="btn-detail-project bg-blue-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Lihat detail" data-id="${escPrj(r.Project_ID)}" onclick="bukaDetailProject(this.dataset.id)"><i class="fas fa-eye"></i></button><button onclick="openModalProject(true, '${r.Project_ID}')" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5"><i class="fas fa-edit"></i></button><button onclick="hapusProject(${r.rowIndex})" class="bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5"><i class="fas fa-trash"></i></button></td></tr>`;
        });
    }
    tbody.innerHTML = html;
    let pag = document.getElementById('pagination-project');
    if(pag) pag.innerHTML = tot <= 1 ? `<div class="text-gray-500 w-full text-center">Semua data ditampilkan</div>` : `<div>Halaman <span class="font-bold">${currentPageProj}</span> dari ${tot}</div><div class="flex gap-2"><button onclick="changePageProj(-1)" class="px-3 py-1 border rounded bg-white hover:bg-gray-100" ${currentPageProj===1?'disabled':''}>Prev</button><button onclick="changePageProj(1)" class="px-3 py-1 border rounded bg-white hover:bg-gray-100" ${currentPageProj===tot?'disabled':''}>Next</button></div>`;
}

function changePageProj(dir) { currentPageProj += dir; renderTbodyProject(); }
function cariProjectList() {
    const kw = document.getElementById('search-project').value.toLowerCase();
    filteredDashboardData = rawDashboardData.filter(p => tabStatusProj(p.Status || '') === tabProj && ((p.Nama_Project||'').toLowerCase().includes(kw) || (p.Brand||'').toLowerCase().includes(kw) || (p.Nama_PIC_Klien||'').toLowerCase().includes(kw) || (p.Project_ID||'').toLowerCase().includes(kw) || picNamaProject(p.PIC_ID).toLowerCase().includes(kw)));
    currentPageProj = 1; renderTbodyProject();
}

async function hapusProject(rowIndex) {
    if(confirm("Hapus Project ini beserta RAP Awal, RAP Final, dan Timeline-nya? Tidak bisa dibatalkan. (Riwayat kartu stok tidak ikut terhapus.)")) {
        showLoading("Menghapus Project...");
        const res = await apiDeleteMaster('Data_Project', rowIndex);
        if(res.success) loadProjectData(); else { hideLoading(); alert(res.message); }
    }
}

// ---------- Project ID otomatis: PRJ-<tahun 2 digit>-<nomor>. Tahun = tanggal pembuatan (WIB); nomor melanjutkan nomor tertinggi lintas tahun. ----------
function tahunDuaDigitProject(tgl) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: '2-digit' }).format(tgl || new Date()); }
function idProjectBerikut(daftar, tgl) {
    let maks = 0; (daftar || []).forEach(p => { const m = /^PRJ-\d{2}-(\d+)$/.exec(String((p && p.Project_ID) || '').trim()); if (m) maks = Math.max(maks, parseInt(m[1], 10)); });
    return 'PRJ-' + tahunDuaDigitProject(tgl) + '-' + String(maks + 1).padStart(3, '0');
}
function openModalProject(isEdit, pId) {
    if(isEdit) {
        let d = currentProjectData.find(x => x.Project_ID === pId);
        document.getElementById('p-rowIndex').value = d.rowIndex; document.getElementById('p-id').value = d.Project_ID; 
        document.getElementById('p-brand').value = d.Brand; document.getElementById('p-pic').value = d.Nama_PIC_Klien; 
        document.getElementById('p-kontak').value = d.Kontak_Klien; document.getElementById('p-nama').value = d.Nama_Project; 
        document.getElementById('p-alamat').value = d.Alamat_Project; document.getElementById('p-status').value = normStatusProj(d.Status) || "Draft";
        pilihPicProject(d.PIC_ID || '');
        try { document.getElementById('p-mulai').value = (d.Tanggal_Mulai||'').split('T')[0]; document.getElementById('p-selesai').value = (d.Tanggal_Target||'').split('T')[0]; } catch(e){}
    } else {
        ['p-rowIndex','p-id','p-brand','p-pic','p-kontak','p-nama','p-alamat','p-mulai','p-selesai'].forEach(id => document.getElementById(id).value = "");
        document.getElementById('p-id').value = idProjectBerikut(currentProjectData);
        pilihPicProject('');
        document.getElementById('p-status').value = "Draft";
    }
    document.getElementById('modal-Project').style.display = 'flex';
}

async function saveProject() {
    const r = [ document.getElementById('p-id').value, document.getElementById('p-brand').value, document.getElementById('p-pic').value, document.getElementById('p-kontak').value, document.getElementById('p-nama').value, document.getElementById('p-alamat').value, document.getElementById('p-mulai').value, document.getElementById('p-selesai').value, document.getElementById('p-status').value, document.getElementById('p-pic-id').value ];
    if(!r[0] || !r[4]) return alert("Project ID dan Nama wajib diisi!");
    if(document.getElementById('p-pic-cari').value.trim() && !r[9]) return alert("PIC belum dipilih. Ketik nama PIC lalu klik hasil pencariannya, atau kosongkan kolom PIC.");
    closeModal('modal-Project'); showLoading("Menyimpan...");
    const idx = document.getElementById('p-rowIndex').value;
    if (!idx) {   // project baru: hitung ulang nomor dari data terbaru agar tidak bentrok bila orang lain baru menambah project
        try { const baru = await apiGet('getSheetData', '&sheetName=Data_Project'); if (baru && baru.success) r[0] = idProjectBerikut(baru.data); } catch (e) { /* pakai nomor dari form */ }
    }
    const res = idx ? await apiUpdateMaster('Data_Project', idx, r) : await apiSaveMaster('Data_Project', r);
    if(res.success) loadProjectData(); else { hideLoading(); alert(/duplicate|sudah ada|23505/i.test(String(res.message || '')) ? 'Nomor Project ID bentrok dengan project lain yang baru ditambahkan. Klik Tambah Project lagi untuk mendapat nomor baru.' : res.message); }
}


// ---------- Kolom PIC di form: kotak pencarian (ketik, lalu pilih dari hasil) ----------
function picNamaProject(id) { const p = picById(id); return p ? p.Nama_PIC : ''; }
function labelPicProject(p) { return p.Nama_PIC; }
function pilihPicProject(id) {
    const p = id ? picById(id) : null, cari = document.getElementById('p-pic-cari'), hasil = document.getElementById('p-pic-hasil');
    document.getElementById('p-pic-id').value = id || '';
    cari.value = p ? labelPicProject(p) : (id ? id : '');
    cari.disabled = daftarPicProject === null;
    cari.placeholder = daftarPicProject === null ? 'Tabel PIC belum siap (jalankan supabase-tukang-vendor-pic.sql)' : 'Ketik nama PIC untuk mencari...';
    document.getElementById('p-pic-hapus').style.display = id ? '' : 'none';
    hasil.style.display = 'none'; hasil.innerHTML = '';
}
function cariPicProject() {
    const cari = document.getElementById('p-pic-cari'), hasil = document.getElementById('p-pic-hasil');
    document.getElementById('p-pic-id').value = '';   // mengetik membatalkan pilihan sebelumnya
    document.getElementById('p-pic-hapus').style.display = 'none';
    const kw = cari.value.trim().toLowerCase();
    if (!kw || !daftarPicProject) { hasil.style.display = 'none'; hasil.innerHTML = ''; return; }
    const cocok = daftarPicProject.filter(p => [p.Nama_PIC, p.Anggota, p.No_HP, p.PIC_ID].join(' ').toLowerCase().includes(kw)).slice(0, 8);
    hasil.innerHTML = cocok.length ? cocok.map(p => `<div class="p-2 hover:bg-indigo-50 cursor-pointer border-b last:border-0 pic-hasil-item" data-id="${escPrj(p.PIC_ID)}" onmousedown="event.preventDefault(); pilihPicProject(this.dataset.id)"><span class="font-semibold text-gray-800">${escPrj(p.Nama_PIC)}</span> ${p.Anggota ? `<span class="text-xs text-gray-500">+ ${escPrj(p.Anggota)}</span>` : ''}${p.No_HP ? `<div class="text-xs text-gray-500">${escPrj(p.No_HP)}</div>` : ''}</div>`).join('') : '<div class="p-2 text-sm text-gray-500 italic">PIC tidak ditemukan. Tambahkan dulu di menu Data Master &gt; PIC.</div>';
    hasil.style.display = 'block';
}
function tutupHasilPicProject() { const h = document.getElementById('p-pic-hasil'); if (h) h.style.display = 'none'; }

// ---------- Detail project (klik nama klien di daftar) ----------
function bukaDetailProject(pId) {
    const r = rawDashboardData.find(x => x.Project_ID === pId) || currentProjectData.find(x => x.Project_ID === pId); if (!r) return;
    const tgl = v => { const t = String(v || '').split('T')[0]; return t ? t.split('-').reverse().join('-') : '-'; };
    const rp = v => 'Rp ' + Number(v || 0).toLocaleString('id-ID');
    const baris = (judul, isi) => `<div class="py-1.5 border-b border-gray-100 flex gap-3"><div class="w-36 shrink-0 text-xs text-gray-500">${judul}</div><div class="text-sm text-gray-800 font-medium break-words min-w-0">${isi}</div></div>`;
    const wa = String(r.Kontak_Klien || '').replace(/[^0-9]/g, ''), waUrl = wa.length >= 8 ? 'https://wa.me/' + (wa.startsWith('0') ? '62' + wa.slice(1) : wa) : '';
    const pic = r.PIC_ID ? picById(r.PIC_ID) : null;
    let picHtml;
    if (!r.PIC_ID) picHtml = '<div class="text-sm text-gray-400 italic">Belum ada PIC. Pilih lewat tombol Edit project.</div>';
    else if (!pic) picHtml = `<div class="text-sm text-gray-500">${escPrj(r.PIC_ID)} (data PIC tidak ditemukan)</div>`;
    else picHtml = baris('Nama', escPrj(pic.Nama_PIC)) + baris('Kenek', pic.Anggota ? escPrj(pic.Anggota) : '-') + baris('No. HP', pic.No_HP ? escPrj(pic.No_HP) : '-') + baris('Alamat', pic.Alamat ? escPrj(pic.Alamat) : '-');
    document.getElementById('detail-project-isi').innerHTML = `
        <div class="text-lg font-bold text-indigo-700 mb-0.5">${escPrj(r.Nama_PIC_Klien || '-')}</div>
        <div class="text-sm text-gray-500 mb-3">${escPrj(r.Project_ID)} &middot; ${escPrj(r.Nama_Project || '-')}</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            <div><div class="text-xs font-bold text-teal-700 uppercase mb-1">Data Project</div>
                ${baris('Brand', escPrj(r.Brand || '-'))}${baris('Kontak Klien (WA)', r.Kontak_Klien ? escPrj(r.Kontak_Klien) + (waUrl ? ` <a href="${waUrl}" target="_blank" rel="noopener" class="text-green-600 text-xs ml-1"><i class="fab fa-whatsapp"></i> Chat</a>` : '') : '-')}
                ${baris('Alamat Project', escPrj(r.Alamat_Project || '-'))}${baris('Tanggal PO', tgl(r.Tanggal_Mulai))}${baris('Target Selesai', tgl(r.Tanggal_Target))}${baris('Status', escPrj(normStatusProj(r.Status) || '-'))}</div>
            <div><div class="text-xs font-bold text-teal-700 uppercase mb-1 mt-3 md:mt-0">PIC</div>${picHtml}
                <div class="text-xs font-bold text-teal-700 uppercase mb-1 mt-3">Nilai</div>
                ${baris('RAP Awal', rp(r.Total_Awal))}${baris('Alokasi Stok', rp(r.Alokasi_Stok))}${baris('Final', rp(r.Total_Final))}</div>
        </div>`;
    document.getElementById('modal-detail-project').style.display = 'flex';
}

// Modal Project: disisipkan ke halaman sekali, saat berkas ini dimuat.
(function () {
    if (document.getElementById('modal-Project')) return;
    document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-Project" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-50 overflow-y-auto no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl my-8">
            <h3 id="modal-title-project" class="text-xl font-bold text-gray-800 mb-4 border-b pb-2">Form Project</h3>
            <input type="hidden" id="p-rowIndex">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div><label class="block text-sm text-gray-600 mb-1">Project ID</label><input type="text" id="p-id" readonly title="Project ID dibuat otomatis" class="w-full border p-2 rounded bg-gray-100 text-gray-600 cursor-not-allowed"></div>
                <div><label class="block text-sm text-gray-600 mb-1">Brand</label><input type="text" id="p-brand" class="w-full border p-2 rounded focus:outline-blue-500"></div>
                <div><label class="block text-sm text-gray-600 mb-1">Nama PIC Klien</label><input type="text" id="p-pic" class="w-full border p-2 rounded focus:outline-blue-500"></div>
                <div><label class="block text-sm text-gray-600 mb-1">Kontak Klien (WA)</label><input type="text" id="p-kontak" class="w-full border p-2 rounded focus:outline-blue-500"></div>
            </div>
            <div class="mb-4"><label class="block text-sm text-gray-600 mb-1">Nama Project</label><input type="text" id="p-nama" class="w-full border p-2 rounded focus:outline-blue-500"></div>
            <div class="mb-4 relative"><label class="block text-sm text-gray-600 mb-1">PIC</label>
                <input type="hidden" id="p-pic-id">
                <div class="relative"><input type="text" id="p-pic-cari" autocomplete="off" oninput="cariPicProject()" onblur="tutupHasilPicProject()" placeholder="Ketik nama PIC untuk mencari..." class="w-full border p-2 pr-8 rounded focus:outline-blue-500"><button type="button" id="p-pic-hapus" onclick="pilihPicProject('')" class="absolute right-2 top-2 text-gray-400 hover:text-red-500" style="display:none" title="Kosongkan PIC"><i class="fas fa-times"></i></button></div>
                <div id="p-pic-hasil" class="absolute left-0 right-0 z-10 bg-white border rounded shadow-lg max-h-56 overflow-y-auto" style="display:none"></div>
            </div>
            <div class="mb-4"><label class="block text-sm text-gray-600 mb-1">Alamat Project</label><textarea id="p-alamat" rows="2" class="w-full border p-2 rounded focus:outline-blue-500"></textarea></div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div><label class="block text-sm text-gray-600 mb-1">Mulai</label><input type="date" id="p-mulai" class="w-full border p-2 rounded focus:outline-blue-500"></div>
                <div><label class="block text-sm text-gray-600 mb-1">Selesai</label><input type="date" id="p-selesai" class="w-full border p-2 rounded focus:outline-blue-500"></div>
                <div><label class="block text-sm text-gray-600 mb-1">Status</label><select id="p-status" class="w-full border p-2 rounded focus:outline-blue-500 bg-white"><option>Draft</option><option>Perencanaan RAP</option><option>Sedang Produksi</option><option>Instalasi</option><option>Selesai</option><option>Komplain</option></select></div>
            </div>
            <div class="flex justify-end gap-2 border-t pt-4">
                <button onclick="closeModal('modal-Project')" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button>
                <button onclick="saveProject()" class="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded shadow">Simpan Data</button>
            </div>
        </div>
    </div>
    <div id="modal-detail-project" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-50 overflow-y-auto no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl my-8">
            <h3 class="text-xl font-bold text-gray-800 mb-3 border-b pb-2"><i class="fas fa-info-circle text-teal-600 mr-2"></i>Detail Project</h3>
            <div id="detail-project-isi"></div>
            <div class="flex justify-end border-t pt-3 mt-4"><button onclick="closeModal('modal-detail-project')" class="bg-gray-400 hover:bg-gray-500 text-white px-5 py-2 rounded shadow">Tutup</button></div>
        </div>
    </div>
    `);
})();
