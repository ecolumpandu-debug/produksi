// =========================================================================
// MENU RAP - BAGIAN BERSAMA (RAP Awal, RAP Belanja, RAP Final)
// Daftar project, pembuka workspace, dan header cetak. Dimuat bersama berkas rap-awal/belanja/final.
// API: getSheetData(Data_Project), getWorkspaceData.
// =========================================================================
// state milik menu RAP
let activeWorkspaceData = null;
// Daftar RAP Awal, RAP Belanja dan RAP Final dipisah 5 tab berdasarkan status project: Masuk (Draft/Perencanaan RAP/kosong), Running (Sedang Produksi), Instalasi, Komplain, Selesai.
// Nama status lama (Perencanaan, Sedang Berjalan, Batal) tetap dikenali sebagai nama baru, supaya data lama aman sebelum SQL migrasi dijalankan.
const normStatusRap = st => ({ 'Perencanaan': 'Perencanaan RAP', 'Sedang Berjalan': 'Sedang Produksi', 'Batal': 'Selesai' }[st] || st || '');
const TAB_RAP_LIST = [['masuk', 'Project Masuk'], ['running', 'Running Project'], ['instalasi', 'Instalasi'], ['komplain', 'Komplain'], ['selesai', 'Project Selesai']];
let tabRapList = 'running', modeRapList = '';
const tabRapPerMenu = {};   // tab terakhir yang dipilih, sendiri-sendiri per menu (RAP_Awal / RAP_Belanja / RAP_Final)
function tabStatusRap(st) { const n = normStatusRap(st); return n === 'Sedang Produksi' ? 'running' : n === 'Instalasi' ? 'instalasi' : n === 'Komplain' ? 'komplain' : n === 'Selesai' ? 'selesai' : 'masuk'; }
const KELAS_TAB_RAP_AKTIF = 'border-indigo-600 text-indigo-700 bg-indigo-50', KELAS_TAB_RAP_BIASA = 'border-transparent text-gray-500 hover:text-gray-700';
function htmlTabRapList(data) {
    return `<div class="flex gap-1 border-b mb-3 overflow-x-auto" id="tab-rap-list">${TAB_RAP_LIST.map(([k, n]) => `<button type="button" data-tab="${k}" onclick="pilihTabRapList('${k}')" class="tab-rap-list whitespace-nowrap px-4 py-2 text-sm font-semibold border-b-2 -mb-px rounded-t ${k === tabRapList ? KELAS_TAB_RAP_AKTIF : KELAS_TAB_RAP_BIASA}">${n} <span class="text-xs font-normal opacity-70">(${data.filter(p => tabStatusRap(p.Status || '') === k).length})</span></button>`).join('')}</div>`;
}
function pilihTabRapList(k) {
    tabRapList = k; if (modeRapList) tabRapPerMenu[modeRapList] = k;
    document.querySelectorAll('.tab-rap-list').forEach(b => { const a = b.dataset.tab === k; b.className = 'tab-rap-list whitespace-nowrap px-4 py-2 text-sm font-semibold border-b-2 -mb-px rounded-t ' + (a ? KELAS_TAB_RAP_AKTIF : KELAS_TAB_RAP_BIASA); });
    filterRapProject();
}

async function renderMenuRAP(jenisMenu) {
    modeRapList = jenisMenu; tabRapList = tabRapPerMenu[jenisMenu] || 'running';
    showLoading("Memuat Daftar Project...");
    // Nilai RAP per project untuk daftar: RAP Awal/Belanja = total RAP Awal + premi; RAP Final = total RAP Final + premi (sama dengan kolom di Daftar Project).
    const pakaiFinal = jenisMenu === 'RAP_Final';
    const pakaiProgres = jenisMenu === 'RAP_Belanja' && typeof sbProgresBelanja === 'function' && typeof progresBelanjaRap === 'function';   // RAP Belanja: tambah persentase belanja yang sudah dibeli
    const [res, resNilai, resProgres] = await Promise.all([apiGet('getSheetData', '&sheetName=Data_Project'), pakaiFinal ? apiGet('getDashboardData') : apiGet('getSheetData', '&sheetName=Data_RAP_Awal'),
        pakaiProgres ? sbProgresBelanja().then(x => x, () => null) : null]);
    hideLoading();
    const progres = {};
    if (resProgres && resProgres.success) Object.keys(resProgres.data).forEach(pid => { try { progres[pid] = progresBelanjaRap(resProgres.data[pid]); } catch (e) { /* project ini dilewati: tampil "-" */ } });
    const htmlProgres = pid => {
        if (!pakaiProgres) return '';
        const g = progres[pid], kotak = 'w-24 sm:w-36 shrink-0';
        if (!g || g.persen === null) return `<div class="prog-belanja ${kotak} text-center text-xs text-gray-300" title="${g ? 'Tidak ada material yang perlu dibeli' : 'Data belanja belum tersedia'}">-</div>`;
        const rp = n => 'Rp ' + n.toLocaleString('id-ID'), selesai = g.persen === 100;
        return `<div class="prog-belanja ${kotak}" title="Sudah dibeli ${rp(g.dibeli)} dari anggaran belanja ${rp(g.anggaran)}"><div class="flex justify-between text-[11px] leading-none mb-1"><span class="text-gray-500">Dibeli</span><span class="persen-belanja font-bold ${selesai ? 'text-green-600' : 'text-blue-600'}">${g.persen}%</span></div><div class="w-full bg-gray-200 rounded h-1.5"><div class="${selesai ? 'bg-green-500' : 'bg-blue-500'} h-1.5 rounded" style="width:${g.persen}%"></div></div></div>`;
    };
    const nilaiRap = {};
    if(resNilai && resNilai.success) {
        if(pakaiFinal) resNilai.data.forEach(r => { nilaiRap[r.Project_ID] = parseFloat(r.Total_Final) || 0; });
        else { const prm = (typeof PREMI_RAP === 'number' ? PREMI_RAP : 0.20); resNilai.data.forEach(r => { nilaiRap[r.Project_ID] = (nilaiRap[r.Project_ID] || 0) + (parseFloat(r.Total_Harga) || 0); }); Object.keys(nilaiRap).forEach(k => { nilaiRap[k] = nilaiRap[k] * (1 + prm); }); }
    }
    const tampilNilai = pid => resNilai && resNilai.success ? 'Rp ' + Math.round(nilaiRap[pid] || 0).toLocaleString('id-ID') : '-';
    if(res.success) {
        currentProjectData = res.data;
        let judul = jenisMenu.replace('_', ' ');
        const warna = { 'Perencanaan RAP': 'bg-violet-100 text-violet-700', 'Sedang Produksi': 'bg-blue-100 text-blue-700', 'Instalasi': 'bg-amber-100 text-amber-800', 'Selesai': 'bg-green-100 text-green-700', 'Komplain': 'bg-red-100 text-red-700' };
        let html = `<div class="bg-white rounded p-4 mb-4 shadow border-t-4 border-indigo-600"><div class="flex flex-wrap gap-2 justify-between items-center mb-3"><h2 class="text-xl font-bold text-gray-800">Pilih Project untuk ${judul} <span class="text-sm font-normal text-gray-400">(<span id="jml-rap">${res.data.filter(p => tabStatusRap(p.Status || '') === tabRapList).length}</span> project)</span></h2><div class="relative"><i class="fas fa-search absolute left-3 top-2.5 text-gray-400"></i><input type="text" id="cari-rap" onkeyup="filterRapProject()" placeholder="Cari klien / project..." class="pl-10 border p-2 rounded w-64 text-sm focus:outline-indigo-500"></div></div>${htmlTabRapList(res.data)}<div id="grid-rap-project" class="border rounded divide-y overflow-hidden">`;
        res.data.forEach(p => {
            const st = normStatusRap(p.Status);
            html += `<div class="card-rap flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-indigo-50" onclick="bukaWorkspaceRAP('${jenisMenu}', '${p.Project_ID}')" title="Buka ${judul}" data-nama="${(p.Nama_Project||'').toLowerCase()}" data-klien="${(p.Nama_PIC_Klien||'').toLowerCase()}" data-tab="${tabStatusRap(st)}"${tabStatusRap(st) !== tabRapList ? ' style="display:none"' : ''}><i class="fas fa-user-tag text-indigo-400 w-5 text-center"></i><div class="min-w-0 flex-1"><span class="font-bold text-indigo-900">${p.Nama_PIC_Klien||'-'}</span><span class="text-gray-400 mx-2">&middot;</span><span class="text-sm text-gray-600">${p.Nama_Project||''}</span></div>${htmlProgres(p.Project_ID)}<span class="nilai-rap text-sm font-semibold text-gray-700 whitespace-nowrap" title="Nilai ${judul} (sudah termasuk premi)">${tampilNilai(p.Project_ID)}</span>${st ? `<span class="hidden sm:inline text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${warna[st]||'bg-gray-100 text-gray-600'}">${st}</span>` : ''}<i class="fas fa-chevron-right text-gray-300 text-xs"></i></div>`;
        });
        document.getElementById('main-content').innerHTML = html + `</div><div id="rap-kosong" class="hidden p-4 text-center text-gray-400 italic text-sm">Tidak ada project yang cocok.</div></div>`;
        filterRapProject();   // tab aktif kosong: tampilkan pesan kosong
    } else alert("Gagal muat Project!");
}

function filterRapProject() {
    const kw = document.getElementById('cari-rap').value.toLowerCase();
    const pakaiTab = !!document.getElementById('tab-rap-list');
    let n = 0; document.querySelectorAll('.card-rap').forEach(c => { const cocok = (c.getAttribute('data-nama').includes(kw) || c.getAttribute('data-klien').includes(kw)) && (!pakaiTab || c.getAttribute('data-tab') === tabRapList); c.style.display = cocok ? '' : 'none'; if (cocok) n++; });
    const jml = document.getElementById('jml-rap'), kosong = document.getElementById('rap-kosong'); if (jml) jml.textContent = n; if (kosong) kosong.classList.toggle('hidden', n > 0);
}

async function bukaWorkspaceRAP(jenisMenu, pId) {
    showLoading(`Membuka Data ${jenisMenu.replace('_', ' ')}...`);
    const res = await apiGet('getWorkspaceData', `&projectId=${pId}`);
    hideLoading();
    if(res.success) {
        activeWorkspaceData = res.data;
        if(jenisMenu === 'RAP_Awal') renderWSAwal(); else if(jenisMenu === 'RAP_Belanja') renderWSBelanja(); else if(jenisMenu === 'RAP_Final') renderWSFinal();
    } else alert("Gagal buka Workspace!");
}

// ---- Bantuan supplier & approval (dipakai RAP Awal dan RAP Belanja) ----
const SUPPLIER_KOSONG_RAP = 'Belum ada supplier';

function escRap(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Supplier diambil dari Master_Material.Supplier (dicocokkan lewat nama item, tanpa beda huruf besar/kecil).
function petaSupplierRap() {
    const peta = {};
    (masterMaterial || []).forEach(m => {
        const k = String(m.Nama_Item || '').trim().toLowerCase();
        const s = String(m.Supplier || '').trim();
        if (k && s && !peta[k]) peta[k] = s;
    });
    return peta;
}
function supplierItemRap(peta, nama) {
    return peta[String(nama || '').trim().toLowerCase()] || SUPPLIER_KOSONG_RAP;
}
// Urutan kelompok: nama supplier A-Z, "Belum ada supplier" paling bawah.
function bandingSupplierRap(a, b) {
    if (a === b) return 0;
    if (a === SUPPLIER_KOSONG_RAP) return 1;
    if (b === SUPPLIER_KOSONG_RAP) return -1;
    return a.localeCompare(b, 'id');
}

// Kotak persetujuan: jabatan sebagai judul, ruang tanda tangan, lalu garis nama dan jabatan (diisi saat dicetak).
function renderApprovalRap(daftarJabatan) {
    return `<div class="mt-10 grid grid-cols-2 gap-8 text-sm" style="break-inside:avoid;page-break-inside:avoid">` + daftarJabatan.map(j =>
        `<div class="text-center"><p class="font-semibold mb-20">${escRap(j)}</p><div class="border-t border-gray-800 pt-2 text-left"><p>Nama : ..............................</p><p>Jabatan : ${escRap(j)}</p></div></div>`
    ).join('') + `</div>`;
}

function renderHeaderWS(title, kembaliKe) {
    const p = activeWorkspaceData.projectInfo;
    return `<div class="flex justify-between items-center mb-4 no-print"><button onclick="renderMenuRAP('${kembaliKe}')" class="bg-gray-500 text-white px-4 py-2 rounded"><i class="fas fa-arrow-left mr-2"></i>Kembali</button><button onclick="window.print()" class="bg-green-600 text-white px-4 py-2 rounded"><i class="fas fa-print mr-2"></i>Cetak</button></div><div class="print-area bg-white p-8 rounded-lg shadow-lg"><div class="border-b-2 border-gray-800 pb-4 mb-6"><h2 class="text-2xl font-bold uppercase text-center mb-6">${title}</h2><div class="grid grid-cols-2 text-sm text-gray-700"><div><p class="text-xl font-bold text-indigo-900 mb-1"><i class="fas fa-user-tag text-indigo-400 mr-2"></i>${p.Nama_PIC_Klien}</p><p>Project: ${p.Nama_Project}</p></div><div class="text-right"><p><strong>ID:</strong> ${p.Project_ID}</p><p><strong>Alamat:</strong> ${p.Alamat_Project}</p></div></div></div>`;
}

// =========================================================================
// JASA + PIC (dipakai RAP Awal dan RAP Final)
// Jenis Jasa: Harian / Borongan / Vendor. Borongan memakai PIC project (otomatis, tidak disimpan per baris);
// Harian dan Vendor menyimpan PIC_ID per baris jasa. Material dan Operasional tidak punya jenis maupun PIC.
// =========================================================================
const JENIS_JASA_RAP = ['Jasa Harian', 'Jasa Borongan', 'Jasa Vendor'];
const PIHAK_JENIS_RAP = { 'Jasa Harian': 'PIC', 'Jasa Vendor': 'Vendor' };   // Harian memilih PIC (tim), Vendor memilih Vendor, Borongan mengikuti PIC project
const WARNA_JENIS_RAP = { 'Jasa Harian': 'bg-teal-100 text-teal-800', 'Jasa Borongan': 'bg-indigo-100 text-indigo-800', 'Jasa Vendor': 'bg-orange-100 text-orange-800' };
const jenisJasaRap = r => JENIS_JASA_RAP.indexOf(r.Jenis_Jasa) !== -1 ? r.Jenis_Jasa : 'Jasa Borongan';   // data tanpa jenis dianggap Borongan
const picListRap = () => (activeWorkspaceData && activeWorkspaceData.picList) || [];
const picByIdRap = id => picListRap().find(p => p.PIC_ID === id) || null;
const vendorListRap = () => (activeWorkspaceData && activeWorkspaceData.vendorList) || [];
const vendorByIdRap = id => vendorListRap().find(v => v.Vendor_ID === id) || null;
// ID pihak yang tersimpan di baris jasa: Vendor_ID untuk Jasa Vendor, PIC_ID untuk Jasa Harian.
const refPihakRap = r => jenisJasaRap(r) === 'Jasa Vendor' ? r.Vendor_ID : r.PIC_ID;
function picProjectRap() { const p = activeWorkspaceData && activeWorkspaceData.projectInfo; return p && p.PIC_ID ? picByIdRap(p.PIC_ID) : null; }
// Nama PIC untuk satu baris jasa: Borongan = PIC project (kategori apa pun); Harian/Vendor = PIC pada baris. '' bila belum ada.
function picNamaRap(r) {
    const jenis = jenisJasaRap(r);
    if (jenis === 'Jasa Vendor') { const v = vendorByIdRap(r.Vendor_ID); return v ? v.Nama_Lengkap : ''; }
    const p = jenis === 'Jasa Borongan' ? picProjectRap() : picByIdRap(r.PIC_ID);
    return p ? p.Nama_PIC : '';
}
function badgeJenisRap(jenis) { return `<span class="inline-block px-2 py-0.5 rounded text-xs font-semibold ${WARNA_JENIS_RAP[jenis] || ''}">${escRap(jenis)}</span>`; }
// Kelompokkan baris jasa per jenis (urutan tetap Harian, Borongan, Vendor); kelompok kosong dilewati.
function kelompokJasaRap(rows) {
    return JENIS_JASA_RAP.map(j => ({ jenis: j, rows: rows.filter(r => jenisJasaRap(r) === j) })).filter(g => g.rows.length);
}
// Jenis jasa dari master berdasarkan nama persis; null bila nama tidak ada di Master Jasa.
function jenisDariMasterRap(nama) {
    const m = (typeof masterJasa !== 'undefined' ? masterJasa : []).find(x => x.Nama_Jasa === nama);
    return m ? (JENIS_JASA_RAP.indexOf(m.Kategori) !== -1 ? m.Kategori : 'Jasa Borongan') : null;
}
// Isi hasil bagian PIC pada form: prefix 'ra' (RAP Awal) atau 'jo' (RAP Final). Id yang dipakai: <p>-jenis, <p>-pic-id, <p>-pic-cari, <p>-pic-list, <p>-pic-kotak, <p>-pic-info.
function htmlBagianPicRap(p) {
    return `<input type="hidden" id="${p}-jenis"><input type="hidden" id="${p}-pic-id"><div id="${p}-pic-kotak" class="hidden relative"><label class="block text-xs font-semibold mb-1" id="${p}-pic-label">PIC</label><input type="text" id="${p}-pic-cari" onkeyup="cariPicRap('${p}')" onfocus="cariPicRap('${p}')" class="w-full border p-2 rounded text-sm" placeholder="Ketik nama PIC..." autocomplete="off"><ul id="${p}-pic-list" class="hidden absolute z-50 w-full bg-white border shadow-xl rounded max-h-40 overflow-y-auto text-sm"></ul></div><div id="${p}-pic-info" class="hidden text-xs"></div>`;
}
// Dipanggil saat jenis jasa berubah (pilih dari master / buka edit / reset). jenis null = bukan jasa.
function aturPicRap(p, jenis, picId) {
    const g = id => document.getElementById(id); if (!g(p + '-jenis')) return;
    g(p + '-jenis').value = jenis || ''; g(p + '-pic-id').value = ''; g(p + '-pic-cari').value = '';
    g(p + '-pic-list').classList.add('hidden'); g(p + '-pic-list').innerHTML = '';
    const kotak = g(p + '-pic-kotak'), info = g(p + '-pic-info');
    kotak.classList.add('hidden'); info.classList.add('hidden'); info.innerHTML = '';
    if (!jenis) return;
    if (jenis === 'Jasa Borongan') {
        const pb = picProjectRap(); info.classList.remove('hidden');
        info.innerHTML = pb ? `${badgeJenisRap(jenis)} <span class="ml-1">PIC project: <b>${escRap(pb.Nama_PIC)}</b> (otomatis)</span>`
            : `${badgeJenisRap(jenis)} <span class="ml-1 text-amber-700"><i class="fas fa-exclamation-triangle"></i> Project ini belum punya PIC. Isi dulu di menu Project agar PIC muncul.</span>`;
        return;
    }
    kotak.classList.remove('hidden'); g(p + '-pic-label').innerHTML = `${badgeJenisRap(jenis)} <span class="text-red-600">Pilih ${PIHAK_JENIS_RAP[jenis]}</span>`;
    if (picId) { const pc = jenis === 'Jasa Vendor' ? vendorByIdRap(picId) : picByIdRap(picId); if (pc) { g(p + '-pic-id').value = picId; g(p + '-pic-cari').value = pc.Nama_PIC || pc.Nama_Lengkap; } }
}
function cariPicRap(p) {
    const jenis = document.getElementById(p + '-jenis').value, ul = document.getElementById(p + '-pic-list'), kw = document.getElementById(p + '-pic-cari').value.trim().toLowerCase();
    document.getElementById(p + '-pic-id').value = '';   // mengetik ulang membatalkan pilihan sebelumnya
    ul.innerHTML = ''; if (!jenis || jenis === 'Jasa Borongan') { ul.classList.add('hidden'); return; }
    const vendor = jenis === 'Jasa Vendor', semua = vendor ? vendorListRap() : picListRap(), nm = x => vendor ? x.Nama_Lengkap : x.Nama_PIC, kode = x => vendor ? x.Vendor_ID : x.PIC_ID;
    const fil = semua.filter(x => !kw || String(nm(x) || '').toLowerCase().includes(kw)), pihak = PIHAK_JENIS_RAP[jenis];
    ul.classList.remove('hidden');
    if (!fil.length) { ul.innerHTML = `<li class="p-2 text-gray-500">${semua.length ? 'Tidak ada ' + pihak + ' yang cocok.' : 'Belum ada ' + pihak + '. Tambah dulu di Data Master > PIC.'}</li>`; return; }
    fil.forEach(x => { const li = document.createElement('li'); li.className = 'p-2 border-b cursor-pointer hover:bg-indigo-100'; li.innerHTML = `<strong>${escRap(nm(x))}</strong> <span class="text-xs text-gray-500">${escRap(vendor ? (x.No_HP || '') : (x.Anggota ? '+ ' + x.Anggota : (x.No_HP || '')))}</span>`;
        li.onclick = () => { document.getElementById(p + '-pic-id').value = kode(x); document.getElementById(p + '-pic-cari').value = nm(x); ul.classList.add('hidden'); }; ul.appendChild(li); });
}
// Hasil: { jenis, picId, vendorId } untuk baris yang disimpan, atau { error } bila belum lengkap. kat = kategori baris ('Jasa' / lainnya).
function ambilJasaPicRap(p, kat, nama) {
    if (kat !== 'Jasa') return { jenis: '', picId: '', vendorId: '' };
    const jenis = document.getElementById(p + '-jenis').value || jenisDariMasterRap(nama);
    if (!jenis) return { error: 'Silakan pilih dari daftar jasa. Jika tidak ada, silakan hubungi Kepala Produksi.' };
    if (jenis === 'Jasa Borongan') return picProjectRap() ? { jenis, picId: '', vendorId: '' } : { error: 'Project ini belum punya PIC. Isi PIC di menu Project dulu, baru tambah Jasa Borongan.' };
    const id = document.getElementById(p + '-pic-id').value;
    if (jenis === 'Jasa Vendor') return id && vendorByIdRap(id) ? { jenis, picId: '', vendorId: id } : { error: 'Pilih Vendor dari daftar (ketik nama lalu klik).' };
    return id && picByIdRap(id) ? { jenis, picId: id, vendorId: '' } : { error: 'Pilih PIC dari daftar (ketik nama lalu klik).' };
}
