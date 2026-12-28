// =========================================================================
// MENU DATA MASTER (Material, Jasa, Operasional, Supplier)
// Satu kode untuk semua master; bentuk tabel dan formulir ditentukan oleh masterConfig.
// Master baru: tambah satu entri di masterConfig + satu baris di js/core/menus.js + satu tautan sidebar.
// =========================================================================
// state milik menu ini
let rawMasterData = [], filteredMasterData = [];
let currentMasterMenu = '';
let currentPageMaster = 1;
const ROWS_MASTER = 10;
let filterKategoriMaster = '';
// Kolom bertipe pilihan tetap (mis. Kategori Jasa: Harian / Borongan / Vendor): tampil sebagai lencana berwarna, diisi lewat dropdown.
const WARNA_PILIHAN_MASTER = { 'Jasa Harian': 'teal', 'Jasa Borongan': 'indigo', 'Jasa Vendor': 'orange', 'Bahan Utama': 'indigo', 'Aksesoris': 'teal', 'Elektrikal': 'yellow', 'Loose Product': 'orange', 'Cash': 'green', 'Transfer': 'blue', 'Tempo 7 hari': 'orange', 'Tempo 14 hari': 'orange', 'Tempo 30 hari': 'orange' };
// Ikon tab per pilihan
const IKON_PILIHAN_MASTER = { 'Jasa Harian': 'fa-calendar-day', 'Jasa Borongan': 'fa-handshake', 'Jasa Vendor': 'fa-truck', 'Bahan Utama': 'fa-cubes', 'Aksesoris': 'fa-puzzle-piece', 'Elektrikal': 'fa-bolt', 'Loose Product': 'fa-box-open' };
const escMaster = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const masterConfig = {
    'Master_Material': { sheetName: 'Master_Material', title: 'Material', tab: true, cariSupplier: 'Supplier', idOtomatis: { kolom: 'Kategori', awalan: { 'Bahan Utama': 'MATU', 'Aksesoris': 'MATA', 'Elektrikal': 'MATE', 'Loose Product': 'MATL' } }, pilihan: { Kategori: ['Bahan Utama', 'Aksesoris', 'Elektrikal', 'Loose Product'] }, headers: ['Material ID', 'Kategori', 'Nama Material', 'Satuan Standar', 'Harga Estimasi', 'Supplier'], keys: ['Material_ID', 'Kategori', 'Nama_Item', 'Satuan_Standar', 'Harga_Estimasi', 'Supplier'], namaIdx: 2, statusBelanja: true,
        rujukan: [['Data_RAP_Awal', 'Nama_Item', { Kategori: 'Material' }], ['Data_RAP_Tambahan', 'Nama_Item', null, true], ['Data_RAP_Final', 'Nama_Item', { Kategori: 'Material' }], ['Data_Kartu_Stok', 'Nama_Material']] },
    'Master_Jasa': { sheetName: 'Master_Jasa', title: 'Jasa', tab: true, idOtomatis: { kolom: 'Kategori', awalan: { 'Jasa Harian': 'JH', 'Jasa Borongan': 'JB', 'Jasa Vendor': 'JV' } }, pilihan: { Kategori: ['Jasa Harian', 'Jasa Borongan', 'Jasa Vendor'] }, headers: ['Jasa ID', 'Kategori', 'Nama Jasa', 'Satuan', 'Tarif Dasar', 'Tarif Dengan Alat'], keys: ['Jasa_ID', 'Kategori', 'Nama_Jasa', 'Satuan_Standar', 'Tarif_Tanpa_Alat', 'Tarif_Dengan_Alat'], namaIdx: 2,
        rujukan: [['Data_RAP_Awal', 'Nama_Item', { Kategori: 'Jasa' }], ['Data_RAP_Final', 'Nama_Item', { Kategori: 'Jasa' }]] },
    'Master_Operasional': { sheetName: 'Master_Operational', title: 'Operasional', idOtomatis: { awalanTetap: 'OP' }, headers: ['Ops ID', 'Kategori', 'Nama Operasional', 'Satuan', 'Estimasi Biaya', 'Keterangan / Area'], keys: ['Ops_ID', 'Kategori', 'Nama_Operasional', 'Satuan', 'Biaya_Estimasi', 'Keterangan_Area'], namaIdx: 2,
        rujukan: [['Data_RAP_Awal', 'Nama_Item', { Kategori: 'Operasional' }], ['Data_RAP_Final', 'Nama_Item', { Kategori: 'Operasional' }]] },
    'Master_Supplier': { sheetName: 'Master_Supplier', title: 'Supplier', idOtomatis: { awalanTetap: 'SUP-' }, pilihan: { Pembayaran: ['Cash', 'Transfer', 'Tempo 7 hari', 'Tempo 14 hari', 'Tempo 30 hari'] }, opsional: ['Pembayaran'], detailMaterial: true,
        headers: ['Kode Supplier', 'Nama Supplier', 'Telepon', 'Alamat', 'Rekening', 'Nama Bank', 'Pembayaran', 'Sales Kontak'], keys: ['Supplier_ID', 'Nama_Supplier', 'Telepon', 'Alamat', 'Rekening', 'Nama_Bank', 'Pembayaran', 'Sales_Kontak'], namaIdx: 1,
        rujukan: [['Master_Material', 'Supplier']] }
};

let daftarSupplierMaster = [];   // nama supplier untuk kolom Supplier di form Material (dicari, bukan dropdown)
let materialSupplierMaster = [];   // daftar material (untuk detail supplier)
async function renderMenuMaster(menuName) {
    currentMasterMenu = menuName; let config = masterConfig[menuName];
    showLoading(`Memuat Master ${config.title}...`);
    const res = await apiGet('getSheetData', `&sheetName=${config.sheetName}`);
    materialSupplierMaster = [];
    if (config.detailMaterial && res.success) { const m = await apiGet('getSheetData', '&sheetName=Master_Material'); if (m.success) materialSupplierMaster = m.data; }
    daftarSupplierMaster = [];
    if (config.cariSupplier && res.success) { const sp = await apiGet('getSheetData', '&sheetName=Master_Supplier'); if (sp.success) daftarSupplierMaster = sp.data.map(x => String(x.Nama_Supplier || '').trim()).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id')); }
    hideLoading();
    if(res.success) { rawMasterData = res.data; filteredMasterData = res.data; currentPageMaster = 1; filterKategoriMaster = (masterConfig[currentMasterMenu].tab ? Object.values(masterConfig[currentMasterMenu].pilihan)[0][0] : ''); renderMasterPage(); }
    else alert("Gagal memuat Data Master!");
}

function renderMasterPage() {
    let config = masterConfig[currentMasterMenu];
    const kolTab = config.tab ? Object.keys(config.pilihan)[0] : null;
    if (kolTab) { filteredMasterData = rawMasterData.filter(r => r[kolTab] === filterKategoriMaster); currentPageMaster = 1; }
    let html = `<div class="mb-4 flex justify-between items-center"><button onclick="openModalMaster(false)" class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded shadow"><i class="fas fa-plus mr-2"></i>Tambah ${config.title}</button><div class="relative"><i class="fas fa-search absolute left-3 top-2.5 text-gray-400"></i><input type="text" id="search-master" onkeyup="cariMasterList()" placeholder="Cari data..." class="pl-10 border border-gray-300 p-2 rounded-lg w-72 text-sm focus:outline-indigo-500" autocomplete="off"></div></div>${htmlTabMaster(config)}<div class="bg-white rounded-lg shadow overflow-hidden flex flex-col"><div class="overflow-x-auto"><table class="min-w-full text-left border-collapse"><thead><tr class="bg-gray-800 text-white text-sm">`;
    config.headers.forEach(h => html += `<th class="p-3">${h}</th>`);
    html += `<th class="p-3 text-center">Aksi</th></tr></thead><tbody id="tbody-master"></tbody></table></div><div id="pagination-master" class="p-3 bg-white border-t border-gray-200 flex justify-between items-center text-sm text-gray-600"></div></div>`;
    document.getElementById('main-content').innerHTML = html;
    renderTbodyMaster();
}

function renderTbodyMaster() {
    let tbody = document.getElementById('tbody-master'); let config = masterConfig[currentMasterMenu]; let html = '';
    const totalPages = Math.ceil(filteredMasterData.length / ROWS_MASTER) || 1;
    if(currentPageMaster > totalPages) currentPageMaster = totalPages;
    const slice = filteredMasterData.slice((currentPageMaster - 1) * ROWS_MASTER, currentPageMaster * ROWS_MASTER);
    
    if(slice.length === 0) html = `<tr><td colspan="${config.headers.length + 1}" class="p-6 text-center text-gray-500 italic">Data tidak ditemukan.</td></tr>`; 
    else {
        slice.forEach(row => {
            html += `<tr class="border-b hover:bg-indigo-50 text-sm">`;
            config.keys.forEach((key, index) => {
                let val = escMaster(row[key] || '-'); let hName = config.headers[index].toLowerCase();
                if (hName.includes('harga') || hName.includes('tarif') || hName.includes('biaya')) {
                    val = `<span class="font-bold text-gray-700">Rp ${(parseInt(val.toString().replace(/[^0-9-]/g, ""))||0).toLocaleString('id-ID')}</span>`;
                }
                if (config.pilihan && config.pilihan[key]) { const w = WARNA_PILIHAN_MASTER[row[key]]; val = w ? `<span class="px-2 py-0.5 rounded text-xs font-bold bg-${w}-100 text-${w}-700 lencana-pilihan">${escMaster(row[key])}</span>` : (!row[key] && (config.opsional || []).includes(key)) ? '-' : `<span class="text-red-500 text-xs">${escMaster(row[key] || 'belum dipilih')}</span>`; }
                if (config.detailMaterial && index === config.namaIdx) { const n = materialSupplierDari(row[key]).length; val = `<span class="font-bold text-gray-800">${escMaster(row[key] || '-')}</span><div class="text-xs text-gray-400">${n} material</div>`; }
                html += `<td class="p-3">${val}</td>`;
            });
            html += `<td class="p-3 text-center whitespace-nowrap">${config.detailMaterial ? `<button type="button" class="btn-detail-supplier bg-blue-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Lihat detail & material" data-row="${row.rowIndex}" onclick="bukaDetailSupplier(this.dataset.row)"><i class="fas fa-eye"></i></button>` : ''}<button onclick="openModalMaster(true, ${row.rowIndex})" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5"><i class="fas fa-edit"></i></button><button onclick="hapusMaster(${row.rowIndex})" class="bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5"><i class="fas fa-trash"></i></button></td></tr>`;
        });
    }
    tbody.innerHTML = html;
    let pag = document.getElementById('pagination-master');
    if(pag) pag.innerHTML = totalPages <= 1 ? `<div class="text-gray-500 w-full text-center">Semua data ditampilkan</div>` : `<div>Halaman <span class="font-bold">${currentPageMaster}</span> dari ${totalPages}</div><div class="flex gap-2"><button onclick="changePageMaster(-1)" class="px-3 py-1 border rounded bg-white hover:bg-gray-100" ${currentPageMaster===1?'disabled':''}>Prev</button><button onclick="changePageMaster(1)" class="px-3 py-1 border rounded bg-white hover:bg-gray-100" ${currentPageMaster===totalPages?'disabled':''}>Next</button></div>`;
}

// Kolom bertipe pilihan (Kategori Jasa) ditampilkan sebagai tab: Jasa Harian | Jasa Borongan | Jasa Vendor
function htmlTabMaster(config) {
    if (!config.tab) return '';
    const kol = Object.keys(config.pilihan)[0];
    return `<div id="tab-master" class="flex gap-1 border-b border-gray-200 mb-3 overflow-x-auto">${config.pilihan[kol].map(o => {
        const n = rawMasterData.filter(r => r[kol] === o).length, aktif = o === filterKategoriMaster;
        return `<button type="button" data-tab="${escMaster(o)}" onclick="pilihTabMaster(this.dataset.tab)" class="tab-master px-4 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${aktif ? 'border-indigo-600 text-indigo-700 bg-indigo-50 tab-aktif' : 'border-transparent text-gray-500 hover:text-gray-700'}"><i class="fas ${IKON_PILIHAN_MASTER[o] || 'fa-tag'} mr-1.5"></i>${escMaster(o)} <span class="text-xs font-normal text-gray-400">(${n})</span></button>`;
    }).join('')}</div>`;
}
function pilihTabMaster(v) { filterKategoriMaster = v; const c = document.getElementById('search-master'); if (c) c.value = ''; renderMasterPage(); }
function changePageMaster(dir) { currentPageMaster += dir; renderTbodyMaster(); }
function cariMasterList() {
    const kw = document.getElementById('search-master').value.toLowerCase(); let config = masterConfig[currentMasterMenu];
    const kolomFilter = config.pilihan ? Object.keys(config.pilihan)[0] : null;
    filteredMasterData = rawMasterData.filter(row => config.keys.map(k => (row[k] || '')).join(' ').toLowerCase().includes(kw) && (!kolomFilter || !filterKategoriMaster || row[kolomFilter] === filterKategoriMaster));
    currentPageMaster = 1; renderTbodyMaster();
}

// ID otomatis (Material): awalan per kategori + nomor urut 3 digit, mis. MATU001. ID lama tidak diubah.
function idOtomatisMaster(config, kategori) {
    const aw = config.idOtomatis && (config.idOtomatis.awalanTetap || (config.idOtomatis.awalan || {})[kategori]); if (!aw) return '';
    const pola = new RegExp('^' + aw.replace(/-$/, '') + '-?(\\d+)$', 'i');
    const maks = rawMasterData.reduce((m, r) => { const x = pola.exec(String(r[config.keys[0]] || '').trim()); return x ? Math.max(m, parseInt(x[1], 10)) : m; }, 0);
    return aw + String(maks + 1).padStart(3, '0');
}
function segarkanIdMaster() {
    const config = masterConfig[currentMasterMenu]; if (!config.idOtomatis || document.getElementById('m-rowIndex').value) return;
    const i = config.idOtomatis.kolom ? config.keys.indexOf(config.idOtomatis.kolom) : -1;
    document.getElementById('m-input-0').value = idOtomatisMaster(config, i >= 0 ? document.getElementById('m-input-' + i).value : '');
}
function openModalMaster(isEdit, rowIndex = null) {
    let config = masterConfig[currentMasterMenu];
    document.getElementById('modal-master-title').innerText = isEdit ? `Edit ${config.title}` : `Tambah ${config.title}`;
    document.getElementById('m-rowIndex').value = isEdit ? rowIndex : "";
    let body = document.getElementById('modal-master-body'); body.innerHTML = ''; 
    let rowData = isEdit ? (rawMasterData.find(r => r.rowIndex === rowIndex) || {}) : {};

    config.headers.forEach((header, index) => {
        let val = isEdit ? (rowData[config.keys[index]] || '') : '';
        let type = (header.toLowerCase().includes('harga') || header.toLowerCase().includes('tarif') || header.toLowerCase().includes('biaya')) ? 'number' : 'text';
        if(type === 'number' && val !== '') val = val.toString().replace(/[^0-9-]/g, "");
        const opsi = config.pilihan && config.pilihan[config.keys[index]];
        if (!isEdit && opsi && opsi.includes(filterKategoriMaster)) val = filterKategoriMaster;   // tambah baru: ikut tab yang sedang dibuka
        if (opsi) body.innerHTML += `<div><label class="block text-sm font-semibold text-gray-600 mb-1">${header}</label><select id="m-input-${index}" onchange="segarkanIdMaster()" class="w-full border p-2 rounded focus:outline-blue-500 bg-white"><option value="">-- Pilih ${header.toLowerCase()} --</option>${opsi.map(o => `<option value="${escMaster(o)}" ${o === val ? 'selected' : ''}>${escMaster(o)}</option>`).join('')}</select></div>`;
        else if (config.cariSupplier && config.keys[index] === config.cariSupplier) body.innerHTML += `<div class="relative"><label class="block text-sm font-semibold text-gray-600 mb-1">${header} <span class="text-xs font-normal text-gray-400">(ketik untuk mencari)</span></label><input type="text" id="m-input-${index}" value="${escMaster(val)}" data-awal="${escMaster(val)}" autocomplete="off" placeholder="Cari nama supplier..." oninput="cariSupplierForm()" onfocus="cariSupplierForm()" onblur="setTimeout(tutupSupplierForm, 150)" class="w-full border p-2 rounded focus:outline-blue-500"><ul id="m-sup-list" class="hidden absolute z-10 left-0 right-0 bg-white border rounded shadow-lg max-h-48 overflow-y-auto text-sm"></ul></div>`;
        else if (index === 0 && config.idOtomatis) body.innerHTML += `<div><label class="block text-sm font-semibold text-gray-600 mb-1">${header} <span class="text-xs font-normal text-gray-400">(otomatis)</span></label><input type="text" id="m-input-0" value="${escMaster(val)}" readonly class="w-full border p-2 rounded bg-gray-100 text-gray-600 cursor-not-allowed"></div>`;
        else body.innerHTML += `<div><label class="block text-sm font-semibold text-gray-600 mb-1">${header}</label><input type="${type}" id="m-input-${index}" value="${escMaster(val)}" class="w-full border p-2 rounded focus:outline-blue-500"></div>`;
    });
    if (!isEdit) segarkanIdMaster();
    document.getElementById('modal-master').style.display = 'flex';
}


// =========================================================================
// GANTI NAMA MASTER -> IKUT BERGANTI DI MENU LAIN
// Tabel stok dan RAP menyimpan nama sebagai teks, jadi saat nama di master diubah, nama yang sama di tabel lain ikut diganti
// (Kartu Stok, RAP Awal, Material Tambahan, RAP Final, centang Dibeli). Baris master dicari lewat kodenya (Material_ID dst).
// Tabel opsional (belum dibuat di Supabase) dilewati. Bila ada yang gagal di tengah jalan, yang sudah diganti dikembalikan.
// =========================================================================
const TABEL_KUNCI_BELANJA = [['Status_Belanja', 'ID_Status'], ['Prioritas_Belanja', 'ID_Prioritas']];
const _CEK_NAMA = n => String(n == null ? '' : n).trim().toLowerCase();
function _saring(q, saring) { Object.keys(saring || {}).forEach(k => { q = q.eq(k, saring[k]); }); return q; }

// Hitung baris yang memakai nama lama. Mengembalikan { total, rincian: [{ tabel, jumlah }] }.
async function hitungPemakaianNama(db, cfg, lama) {
    const rincian = [];
    for (const [tabel, kolom, saring, opsional] of cfg.rujukan) {
        const { data, error } = await _saring(db.from(tabel).select(kolom).eq(kolom, lama), saring);
        if (error) { if (opsional) continue; throw new Error(`Gagal membaca ${tabel}: ${error.message}`); }
        if (data.length) rincian.push({ tabel, jumlah: data.length });
    }
    if (cfg.statusBelanja) for (const [tabel, pk] of TABEL_KUNCI_BELANJA) {   // centang Dibeli + Status Belanja (Urgent): kunci berisi nama material
        const { data, error } = await db.from(tabel).select(pk).in('Nama_Item', [lama, '[Tambahan] ' + lama]);
        if (!error && data.length) rincian.push({ tabel, jumlah: data.length });
    }
    return { total: rincian.reduce((t, r) => t + r.jumlah, 0), rincian };
}

// Ganti nama di semua tabel rujukan (urut). Gagal di tengah -> kembalikan yang sudah diganti, lalu lempar galat.
async function gantiNamaDiRujukan(db, cfg, lama, baru) {
    const selesai = [];
    const jalan = async (dari, ke) => {
        for (const [tabel, kolom, saring, opsional] of cfg.rujukan) {
            const { error } = await _saring(db.from(tabel).update({ [kolom]: ke }).eq(kolom, dari), saring);
            if (error) { if (opsional) continue; throw new Error(`Gagal memperbarui ${tabel}: ${error.message}`); }
            if (dari === lama) selesai.push([tabel, kolom, saring]);
        }
        if (cfg.statusBelanja) for (const [tabel, pk] of TABEL_KUNCI_BELANJA) {
            const { data, error } = await db.from(tabel).select(pk + ',Project_ID,Nama_Item').in('Nama_Item', [dari, '[Tambahan] ' + dari]);
            if (error) continue;   // tabel opsional
            for (const r of data) {
                const nama = r.Nama_Item === dari ? ke : '[Tambahan] ' + ke;
                const { error: e2 } = await db.from(tabel).update({ Nama_Item: nama, [pk]: r.Project_ID + '|' + nama }).eq(pk, r[pk]);
                if (e2) throw new Error(`Gagal memperbarui ${tabel}: ${e2.message}`);
            }
        }
    };
    try { await jalan(lama, baru); }
    catch (e) { try { await jalan(baru, lama); } catch (e2) {} throw e; }   // pengembalian: nama baru -> lama (hanya baris yang tadi diganti)
}

async function saveMaster() {
    let config = masterConfig[currentMasterMenu]; let rData = [];
    for(let i = 0; i < config.headers.length; i++) rData.push(document.getElementById(`m-input-${i}`).value);
    if (config.idOtomatis && !document.getElementById('m-rowIndex').value) rData[0] = idOtomatisMaster(config, config.idOtomatis.kolom ? rData[config.keys.indexOf(config.idOtomatis.kolom)] : '') || rData[0];   // ID baru dihitung ulang saat simpan
    if(!rData[0] || !rData[1]) return alert(`Pastikan ${config.headers[0]} dan ${config.headers[1]} terisi!`);
    if (config.pilihan) for (const k of Object.keys(config.pilihan)) { const i = config.keys.indexOf(k); if (!rData[i] && (config.opsional || []).includes(k)) continue; if (!config.pilihan[k].includes(rData[i])) return alert(`${config.headers[i]} harus dipilih dari daftar (${config.pilihan[k].join(', ')}).`); }
    
    if (config.cariSupplier && daftarSupplierMaster.length) {   // supplier harus dari daftar (nama lama yang tidak diubah tetap boleh)
        const i = config.keys.indexOf(config.cariSupplier), inp = document.getElementById('m-input-' + i), v = String(rData[i] || '').trim();
        if (v) {
            const cocok = daftarSupplierMaster.find(n => _CEK_NAMA(n) === _CEK_NAMA(v));
            if (cocok) rData[i] = cocok;
            else if (_CEK_NAMA(v) !== _CEK_NAMA(inp.dataset.awal)) return alert(`Supplier "${v}" tidak ada di daftar. Pilih dari hasil pencarian, atau tambahkan dulu di menu Supplier.`);
            else rData[i] = v;
        } else rData[i] = '';
    }
    const idx = document.getElementById('m-rowIndex').value;
    // Edit nama master: nama yang sama di stok & RAP ikut diganti (baris master dikenali lewat kodenya)
    let ganti = null;
    if (idx && config.rujukan) {
        const lama = String((rawMasterData.find(r => String(r.rowIndex) === String(idx)) || {})[config.keys[config.namaIdx]] || ''), baru = String(rData[config.namaIdx]).trim();
        rData[config.namaIdx] = baru;
        if (lama && baru !== lama) {
            const kembar = rawMasterData.find(r => String(r.rowIndex) !== String(idx) && _CEK_NAMA(r[config.keys[config.namaIdx]]) === _CEK_NAMA(baru));
            if (kembar) return alert(`Nama "${baru}" sudah dipakai ${config.title.toLowerCase()} lain (${kembar[config.keys[0]]}). Gunakan nama yang berbeda agar stok/RAP tidak tergabung.`);
            showLoading('Memeriksa pemakaian nama...');
            let pakai; try { pakai = await hitungPemakaianNama(sbKlien(), config, lama); } catch (e) { hideLoading(); return alert(e.message); }
            hideLoading();
            const uraian = pakai.rincian.map(r => `${r.tabel.replace(/^Data_/, '').replace(/_/g, ' ')}: ${r.jumlah}`).join(', ');
            if (pakai.total && !confirm(`Nama "${lama}" dipakai di ${pakai.total} baris (${uraian}).\n\nGanti menjadi "${baru}" di semua menu tersebut?`)) return;
            ganti = { lama, baru, total: pakai.total };
        }
    }

    closeModal('modal-master'); showLoading("Menyimpan...");
    if (ganti && ganti.total) { try { await gantiNamaDiRujukan(sbKlien(), config, ganti.lama, ganti.baru); } catch (e) { hideLoading(); return alert(e.message + '\nPerubahan nama dibatalkan, data lama tetap utuh.'); } }
    if (typeof bersihkanCacheGudang === 'function') bersihkanCacheGudang();
    const res = idx ? await apiUpdateMaster(config.sheetName, idx, rData) : await apiSaveMaster(config.sheetName, rData);
    if (res.success) {
        if (ganti && typeof masterMaterial !== 'undefined' && currentMasterMenu === 'Master_Material') masterMaterial.forEach(m => { if (m.Nama_Item === ganti.lama) m.Nama_Item = ganti.baru; });
        renderMenuMaster(currentMasterMenu);
    } else {
        if (ganti && ganti.total) { try { await gantiNamaDiRujukan(sbKlien(), config, ganti.baru, ganti.lama); } catch (e) {} }   // master gagal tersimpan: kembalikan nama di tabel lain
        hideLoading(); alert(res.message);
    }
}

async function hapusMaster(rowIndex) {
    const cfg = masterConfig[currentMasterMenu];
    if (cfg.detailMaterial) {   // supplier yang masih dipakai material tidak boleh dihapus (nama di material akan yatim)
        const sup = rawMasterData.find(r => String(r.rowIndex) === String(rowIndex)), n = sup ? materialSupplierDari(sup[cfg.keys[cfg.namaIdx]]).length : 0;
        if (n) return alert(`Supplier "${sup[cfg.keys[cfg.namaIdx]]}" masih dipakai ${n} material.\n\nGanti supplier di material tersebut dulu (menu Material), baru supplier ini bisa dihapus.`);
    }
    if(confirm("Yakin hapus permanen?")) {
        showLoading("Menghapus...");
        const res = await apiDeleteMaster(masterConfig[currentMasterMenu].sheetName, rowIndex);
        if(res.success) renderMenuMaster(currentMasterMenu); else { hideLoading(); alert(res.message); }
    }
}

// Modal Data Master: disisipkan ke halaman sekali, saat berkas ini dimuat.
(function () {
    if (document.getElementById('modal-master')) return;
    document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-master" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-50 overflow-y-auto no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl my-8">
            <h3 id="modal-master-title" class="text-xl font-bold text-gray-800 mb-4 border-b pb-2">Form Data Master</h3>
            <input type="hidden" id="m-rowIndex">
            <div id="modal-master-body" class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"></div>
            <div class="flex justify-end gap-2 border-t pt-4">
                <button onclick="closeModal('modal-master')" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button>
                <button onclick="saveMaster()" class="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded shadow">Simpan Data</button>
            </div>
        </div>
    </div>
    `);
})();

// ---------------------------------------------------------------- Detail supplier: daftar material yang disuplai
const materialSupplierDari = nama => { const k = _CEK_NAMA(nama); return k ? materialSupplierMaster.filter(m => _CEK_NAMA(m.Supplier) === k) : []; };
let supplierDetailMaster = null;
function bukaDetailSupplier(rowIndex) {
    const sup = rawMasterData.find(r => String(r.rowIndex) === String(rowIndex)); if (!sup) return;
    supplierDetailMaster = sup;
    const b = (l, v) => `<div class="flex gap-2 py-0.5"><div class="w-32 shrink-0 text-gray-500">${l}</div><div class="font-medium text-gray-800 break-words">${v ? escMaster(v) : '<span class="text-gray-300">-</span>'}</div></div>`;
    document.getElementById('main-content').innerHTML = `
    <div class="mb-4"><button type="button" id="btn-kembali-supplier" onclick="kembaliDariDetailSupplier()" class="bg-gray-500 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded shadow"><i class="fas fa-arrow-left mr-2"></i>Kembali</button></div>
    <div class="bg-white rounded-lg shadow p-5 mb-4">
        <h3 id="detail-supplier-judul" class="text-xl font-bold text-gray-800 mb-3 border-b pb-2"><i class="fas fa-store text-indigo-500 mr-2"></i>${escMaster(sup.Nama_Supplier)}</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 text-sm">${b('Kode', sup.Supplier_ID)}${b('Telepon', sup.Telepon)}${b('Alamat', sup.Alamat)}${b('Sales kontak', sup.Sales_Kontak)}${b('Pembayaran', sup.Pembayaran)}${b('Nama bank', sup.Nama_Bank)}${b('Rekening', sup.Rekening)}</div>
    </div>
    <div class="bg-white rounded-lg shadow p-5">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-3"><h4 class="font-bold text-teal-700">Material tersedia <span id="jml-material-supplier" class="text-gray-400 font-normal"></span></h4>
        <div class="relative w-full sm:w-72"><i class="fas fa-search absolute left-3 top-3 text-gray-400"></i><input type="text" id="cari-material-supplier" oninput="isiMaterialSupplier()" placeholder="Cari material..." class="border p-2 pl-9 rounded w-full text-sm focus:outline-teal-500" autocomplete="off"></div></div>
        <div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="bg-gray-100 text-gray-600 text-xs uppercase"><tr><th class="p-2">ID</th><th class="p-2">Kategori</th><th class="p-2">Nama material</th><th class="p-2">Satuan</th><th class="p-2 text-right">Harga estimasi</th></tr></thead><tbody id="tbody-material-supplier"></tbody></table></div>
    </div>`;
    isiMaterialSupplier();
}
function isiMaterialSupplier() {
    const sup = supplierDetailMaster, tb = document.getElementById('tbody-material-supplier'); if (!sup || !tb) return;
    const semua = materialSupplierDari(sup.Nama_Supplier), kw = _CEK_NAMA((document.getElementById('cari-material-supplier') || {}).value);
    const mats = semua.filter(m => !kw || [m.Nama_Item, m.Material_ID, m.Kategori, m.Satuan_Standar].join(' ').toLowerCase().includes(kw))
        .sort((a, c) => String(a.Kategori || '').localeCompare(String(c.Kategori || ''), 'id') || String(a.Nama_Item).localeCompare(String(c.Nama_Item), 'id'));
    const rp = v => 'Rp ' + (parseInt(String(v || '').replace(/[^0-9-]/g, '')) || 0).toLocaleString('id-ID');
    document.getElementById('jml-material-supplier').textContent = kw ? `(${mats.length} dari ${semua.length})` : `(${semua.length})`;
    tb.innerHTML = mats.length ? mats.map(m => `<tr class="border-b hover:bg-indigo-50"><td class="p-2 text-gray-400 text-xs">${escMaster(m.Material_ID)}</td><td class="p-2">${escMaster(m.Kategori || '-')}</td><td class="p-2 font-medium">${escMaster(m.Nama_Item)}</td><td class="p-2">${escMaster(m.Satuan_Standar)}</td><td class="p-2 text-right font-bold text-gray-700">${rp(m.Harga_Estimasi)}</td></tr>`).join('')
        : `<tr><td colspan="5" class="p-4 text-center text-gray-500 italic">${semua.length ? 'Material tidak ditemukan.' : 'Belum ada material yang memakai supplier ini. Isi kolom Supplier di menu Material.'}</td></tr>`;
}
function kembaliDariDetailSupplier() { supplierDetailMaster = null; renderMasterPage(); if (typeof cariMasterList === 'function') cariMasterList(); }

// ---------------------------------------------------------------- Kolom Supplier di form Material: cari dari daftar supplier
function cariSupplierForm() {
    const config = masterConfig[currentMasterMenu], inp = document.getElementById('m-input-' + config.keys.indexOf(config.cariSupplier)), ul = document.getElementById('m-sup-list'); if (!inp || !ul) return;
    const kw = _CEK_NAMA(inp.value), hasil = daftarSupplierMaster.filter(n => !kw || n.toLowerCase().includes(kw)).slice(0, 30);
    ul.classList.remove('hidden');
    ul.innerHTML = hasil.length ? hasil.map(n => `<li class="p-2 border-b cursor-pointer hover:bg-indigo-100 item-supplier" data-nama="${escMaster(n)}" onmousedown="pilihSupplierForm(this.dataset.nama)">${escMaster(n)}</li>`).join('')
        : `<li class="p-2 text-gray-500">${daftarSupplierMaster.length ? 'Supplier tidak ditemukan.' : 'Belum ada supplier.'} Tambah dulu di menu Supplier.</li>`;
}
function pilihSupplierForm(nama) {
    const config = masterConfig[currentMasterMenu], inp = document.getElementById('m-input-' + config.keys.indexOf(config.cariSupplier)); if (inp) inp.value = nama; tutupSupplierForm();
}
function tutupSupplierForm() { const ul = document.getElementById('m-sup-list'); if (ul) ul.classList.add('hidden'); }
