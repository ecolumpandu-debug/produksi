// =========================================================================
// LAPISAN DATA SUPABASE
// Menjaga bentuk lama: getSheetData mengembalikan {success, data:[{kolom..., rowIndex}]}, nilai berupa teks seperti
// tampilan sheet, dan save/update/delete memakai rowIndex (urutan baris mulai 2). Dengan begitu menu lama tidak perlu diubah.
// rowIndex diterjemahkan ke primary key lewat nomor tetap (lihat sbNo).
// =========================================================================
const SB_TABEL = {
    Master_Supplier:    { pk: 'Supplier_ID', kolom: ['Supplier_ID', 'Nama_Supplier', 'Telepon', 'Alamat', 'Rekening', 'Nama_Bank', 'Pembayaran', 'Sales_Kontak'] },
    Master_Material:    { pk: 'Material_ID', kolom: ['Material_ID', 'Kategori', 'Nama_Item', 'Satuan_Standar', 'Harga_Estimasi', 'Supplier'], angka: ['Harga_Estimasi'] },
    Master_Jasa:        { pk: 'Jasa_ID', kolom: ['Jasa_ID', 'Kategori', 'Nama_Jasa', 'Satuan_Standar', 'Tarif_Tanpa_Alat', 'Tarif_Dengan_Alat'], angka: ['Tarif_Tanpa_Alat', 'Tarif_Dengan_Alat'] },
    Data_Project:       { pk: 'Project_ID', kolom: ['Project_ID', 'Brand', 'Nama_PIC_Klien', 'Kontak_Klien', 'Nama_Project', 'Alamat_Project', 'Tanggal_Mulai', 'Tanggal_Target', 'Status', 'PIC_ID'] },
    Data_RAP_Tambahan:  { pk: 'ID_Tambahan', kolom: ['ID_Tambahan', 'Project_ID', 'Nama_Item', 'Satuan', 'Harga_Satuan', 'Qty', 'Total_Harga'], angka: ['Harga_Satuan', 'Qty', 'Total_Harga'] },
    Data_RAP_Awal:      { pk: 'ID_RAP', kolom: ['ID_RAP', 'Project_ID', 'Kategori', 'Nama_Item', 'Satuan', 'Harga_Satuan', 'Qty', 'Total_Harga', 'Jenis_Jasa', 'PIC_ID', 'Vendor_ID'], angka: ['Harga_Satuan', 'Qty', 'Total_Harga'] },
    Data_RAP_Final:     { pk: 'ID_Final', kolom: ['ID_Final', 'Project_ID', 'Kategori', 'Nama_Item', 'Satuan', 'Harga_Satuan', 'Qty', 'Total_Harga', 'Jenis_Jasa', 'PIC_ID', 'Vendor_ID'], angka: ['Harga_Satuan', 'Qty', 'Total_Harga'] },
    Data_Timeline:      { pk: 'ID_Timeline', kolom: ['ID_Timeline', 'Project_ID', 'Kode_Tahapan', 'Tanggal_Mulai', 'Tanggal_Selesai'], angka: ['Kode_Tahapan'] },
    Data_Kartu_Stok:    { pk: 'Log_ID', kolom: ['Log_ID', 'Tanggal', 'Nama_Material', 'Jenis_Transaksi', 'Kategori_Alokasi', 'Project_ID', 'Qty_Masuk', 'Qty_Keluar', 'Satuan', 'Harga_Satuan', 'Total_Nilai', 'Referensi'], angka: ['Qty_Masuk', 'Qty_Keluar', 'Harga_Satuan', 'Total_Nilai'], urut: 'Urutan' },   // urut: kolom nomor urut pencatatan; hitungan stok bergantung pada urutan ini
    Data_Surat_Jalan:   { pk: 'Surat_Jalan_ID', kolom: ['Surat_Jalan_ID', 'Tanggal', 'Project_ID', 'Brand', 'Nama_Klien', 'Nama_Project', 'Alamat_Project', 'Nama_Supir', 'No_Kendaraan', 'Catatan', 'Ringkasan_Item', 'Items_JSON'] },
    Data_Aset:          { pk: 'Aset_ID', kolom: ['Aset_ID', 'Nama_Item', 'Kategori', 'Merk', 'Qty', 'Kondisi', 'Tanggal_Beli', 'Nilai_Beli', 'Keterangan'], angka: ['Qty', 'Nilai_Beli'] },
    Master_Operational: { pk: 'Ops_ID', kolom: ['Ops_ID', 'Kategori', 'Nama_Operasional', 'Satuan', 'Biaya_Estimasi', 'Keterangan_Area'], angka: ['Biaya_Estimasi'] }
};
// rowIndex = nomor tetap per primary key selama halaman dibuka (bukan urutan baris). Jadi bila ada pembacaan ulang atau
// pengguna lain menambah/menghapus data, tombol Edit/Hapus di layar yang sudah terbuka tetap menunjuk data yang sama.
let _sbKlien = null; const sbNomor = {};   // sbNomor[tabel] = { pk -> nomor, balik: { nomor -> pk }, berikut }
function sbNo(tabel, pk) {
    const m = sbNomor[tabel] || (sbNomor[tabel] = { ke: {}, balik: {}, berikut: 2 });
    if (m.ke[pk] === undefined) { m.ke[pk] = m.berikut; m.balik[m.berikut] = pk; m.berikut++; }
    return m.ke[pk];
}

function sbKlien() {
    if (!_sbKlien) _sbKlien = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ecolum-sesi' } });
    return _sbKlien;
}
function sbMigrasi(sheet) { return SB_MIGRASI.indexOf(sheet) !== -1 && !!SB_TABEL[sheet]; }
function sbPesan(err) { return (err && err.message) ? err.message : 'Gagal menghubungi database.'; }

async function sbBacaSheet(sheet) {
    try {
        const t = SB_TABEL[sheet], semua = [], BATCH = 1000;
        for (let dari = 0; ; dari += BATCH) {
            const baca = kolomUrut => sbKlien().from(sheet).select('*').order(kolomUrut, { ascending: true }).order(t.pk, { ascending: true }).range(dari, dari + BATCH - 1);
            let { data, error } = await baca(t.urut || t.pk);
            if (error && t.urut && /Urutan/i.test(error.message || '')) ({ data, error } = await baca(t.pk));   // kolom Urutan belum dibuat: urutkan menurut ID
            if (error) return { success: false, message: sbPesan(error) };
            semua.push(...data); if (data.length < BATCH) break;
        }
        return { success: true, data: semua.map((r, i) => { const o = {}; t.kolom.forEach(k => { o[k] = r[k] == null ? '' : String(r[k]); }); o.rowIndex = sbNo(sheet, r[t.pk]); return o; }) };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}
// Array rowData (urutan kolom sama seperti sheet) -> objek kolom; angka kosong/bukan angka jadi null.
function sbObjek(sheet, rowData, tanpaPk) {
    const t = SB_TABEL[sheet], o = {};
    t.kolom.forEach((k, i) => {
        if (tanpaPk && k === t.pk) return;
        let v = rowData[i]; v = (v == null) ? '' : String(v).trim();
        if (t.angka && t.angka.indexOf(k) !== -1) o[k] = (v === '' || isNaN(Number(v))) ? null : Number(v); else o[k] = v === '' ? null : v;
    });
    return o;
}
async function sbSimpan(sheet, rowData) {
    try { const { error } = await sbKlien().from(sheet).insert(sbObjek(sheet, rowData, false)); return error ? { success: false, message: sbPesan(error) } : { success: true, message: 'Tersimpan' }; }
    catch (e) { return { success: false, message: sbPesan(e) }; }
}
function sbPk(sheet, rowIndex) { const m = sbNomor[sheet]; return m ? m.balik[parseInt(rowIndex)] : undefined; }
async function sbUbah(sheet, rowIndex, rowData) {
    try {
        const pk = sbPk(sheet, rowIndex); if (pk === undefined) return { success: false, message: 'Data sudah berubah. Muat ulang menu ini lalu coba lagi.' };
        const { data, error } = await sbKlien().from(sheet).update(sbObjek(sheet, rowData, true)).eq(SB_TABEL[sheet].pk, pk).select();
        if (error) return { success: false, message: sbPesan(error) };
        if (!data || data.length === 0) return { success: false, message: 'Data tidak ditemukan atau Anda tidak punya izin mengubahnya.' };
        return { success: true, message: 'Diperbarui' };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}
async function sbHapus(sheet, rowIndex) {
    try {
        const pk = sbPk(sheet, rowIndex); if (pk === undefined) return { success: false, message: 'Data sudah berubah. Muat ulang menu ini lalu coba lagi.' };
        const { data, error } = await sbKlien().from(sheet).delete().eq(SB_TABEL[sheet].pk, pk).select();
        if (error) return { success: false, message: sbPesan(error) };
        if (!data || data.length === 0) return { success: false, message: 'Data tidak ditemukan atau Anda tidak punya izin menghapusnya.' };
        return { success: true, message: 'Dihapus' };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}

// Login: username -> email, lalu peran dari tabel Profil.
async function sbLogin(username, password) {
    try {
        const u = String(username).trim().toLowerCase(), email = u.indexOf('@') !== -1 ? u : u + LOGIN_DOMAIN;   // boleh ketik username saja atau email lengkap
        const { data, error } = await sbKlien().auth.signInWithPassword({ email, password });
        if (error || !data || !data.user) return { success: false, message: 'Username atau Password salah!' };
        const pr = await sbKlien().from('Profil').select('Username,Role').eq('id', data.user.id).maybeSingle();
        const p = (pr && pr.data) || {};
        return { success: true, data: { nama: p.Username || u.split('@')[0], jabatan: p.Role || 'Staff' } };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}
// Pulihkan sesi login yang tersimpan di browser (agar muat ulang halaman tidak keluar sendiri). Mengembalikan data yang sama seperti sbLogin, atau null bila belum login.
async function sbPulihSesi() {
    try {
        const { data } = await sbKlien().auth.getSession(); const user = data && data.session && data.session.user; if (!user) return null;
        const pr = await sbKlien().from('Profil').select('Username,Role').eq('id', user.id).maybeSingle();
        if (pr && pr.error && /JWT|expired|invalid/i.test(pr.error.message || '')) { await sbKlien().auth.signOut(); return null; }
        const p = (pr && pr.data) || {};
        return { success: true, data: { nama: p.Username || String(user.email || '').split('@')[0], jabatan: p.Role || 'Staff' } };
    } catch (e) { return null; }
}
async function sbLogout() { try { await sbKlien().auth.signOut(); } catch (e) {} }

// ---------- GABUNGAN: data project (Supabase) + kartu stok (masih Apps Script sampai Manajemen Stok dipindah) ----------
const PREMI_RAP = 0.20;   // premi 20%, sama dengan Workspace RAP
const KAT_PEMAKAIAN = 'Dipakai Project';
// Belanja (Barang Masuk) yang dialokasikan khusus ke satu project. Pindah/Koreksi Alokasi sengaja tidak dihitung.
function belanjaProject(r) { return (parseFloat(r.Qty_Masuk) > 0) && String(r.Project_ID || '').trim() !== '' && String(r.Kategori_Alokasi || '').indexOf('Pembelian Project') === 0; }
function pemakaianProject(r) { return (parseFloat(r.Qty_Keluar) > 0) && String(r.Project_ID || '').trim() !== '' && String(r.Kategori_Alokasi || '').indexOf(KAT_PEMAKAIAN) === 0; }
function jumlahPer(rows, kolom, syarat) { const h = {}; rows.forEach(r => { if (syarat && !syarat(r)) return; h[r.Project_ID] = (h[r.Project_ID] || 0) + (parseFloat(r[kolom]) || 0); }); return h; }
async function sbBacaBanyak(daftar) {
    const hasil = await Promise.all(daftar.map(sbBacaSheet)), gagal = hasil.find(r => !r.success);
    return gagal ? { success: false, message: gagal.message } : { success: true, data: hasil.map(r => r.data) };
}

// Pengganti GET getDashboardData: daftar project + Total_Awal + Total_Final.
async function sbDashboard() {
    const [tabel, gud] = await Promise.all([sbBacaBanyak(['Data_Project', 'Data_RAP_Awal', 'Data_RAP_Final']), apiGudang()]);
    if (!tabel.success) return tabel; if (!gud.success) return gud;
    const [projects, awal, fin] = tabel.data;
    const tBelanja = jumlahPer(gud.data.logs, 'Total_Nilai', belanjaProject), tAwal = jumlahPer(awal, 'Total_Harga'), tMat = jumlahPer(gud.data.logs.slice().reverse(), 'Total_Nilai', pemakaianProject), tJasa = jumlahPer(fin, 'Total_Harga');
    projects.forEach(p => {
        const a = tAwal[p.Project_ID] || 0; p.Total_Awal = a + a * PREMI_RAP; p.Alokasi_Stok = tBelanja[p.Project_ID] || 0;
        const dasar = (tMat[p.Project_ID] || 0) + (tJasa[p.Project_ID] || 0); p.Total_Final = dasar + dasar * PREMI_RAP;
    });
    return { success: true, data: projects };
}

// Stok Umum dibagi FIFO antar project: project dengan Project_ID lebih awal mengklaim stok umum lebih dulu sesuai sisa kebutuhan RAP-nya
// (RAP Awal + Material Tambahan, dikurangi alokasi miliknya dan yang sudah dipakai). Project berikutnya hanya kebagian sisanya.
// Yang ikut mengklaim: project aktif (bukan Draft/Selesai/Batal). Project selesai/batal yang dibuka diperlakukan seolah antre sesudah project aktif yang ID-nya lebih awal.
// Hasil: fungsi (pId) -> { Nama_Item: { Umum: tersedia untuk project itu, total: stok umum seluruhnya, klaim: [{ nama, qty }] } }
function sbPetaFifo(projects, rapAwal, tambahan, kolam, logsUrut) {
    const bulat = n => Math.round(n * 100) / 100, urut = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true });
    const aktif = projects.filter(p => ['Draft', 'Selesai', 'Batal'].indexOf(p.Status) === -1).sort((a, b) => urut(a.Project_ID, b.Project_ID));
    const butuh = {}, alok = {}, pakai = {}, umum = {};
    const tambah = (peta, pid, n, v) => { const o = peta[pid] || (peta[pid] = {}); o[n] = (o[n] || 0) + v; };
    rapAwal.forEach(r => { if (r.Kategori === 'Material') tambah(butuh, r.Project_ID, r.Nama_Item, parseFloat(r.Qty) || 0); });
    (tambahan || []).forEach(r => tambah(butuh, r.Project_ID, r.Nama_Item, parseFloat(r.Qty) || 0));
    kolam.forEach(k => { if (k.Kolam === 'Umum') umum[k.Nama_Item] = Math.max(0, parseFloat(k.Stok) || 0); else tambah(alok, k.Project_ID, k.Nama_Item, parseFloat(k.Stok) || 0); });
    logsUrut.forEach(r => { if (pemakaianProject(r)) tambah(pakai, r.Project_ID, r.Nama_Material || r.Nama_Item, parseFloat(r.Qty_Keluar) || 0); });
    const label = p => p.Nama_PIC_Klien || p.Nama_Project || p.Project_ID;
    return function (pId) {
        const hasil = {}, item = Object.keys(butuh[pId] || {});
        item.forEach(n => {
            if (!(umum[n] > 0)) return;
            let sisa = umum[n]; const klaim = [];
            for (const q of aktif) {
                if (urut(q.Project_ID, pId) >= 0) break;
                const kebutuhan = (butuh[q.Project_ID] || {})[n] || 0; if (kebutuhan <= 0) continue;
                const ambil = Math.min(sisa, Math.max(0, kebutuhan - ((pakai[q.Project_ID] || {})[n] || 0) - ((alok[q.Project_ID] || {})[n] || 0)));
                if (ambil > 0.00005) { sisa -= ambil; klaim.push({ nama: label(q), qty: bulat(ambil) }); }
            }
            hasil[n] = { Umum: bulat(Math.max(0, sisa)), total: bulat(umum[n]), klaim };
        });
        return hasil;
    };
}

// Pengganti GET getWorkspaceData.
async function sbWorkspace(pId) {
    const [tabel, gud, dibeliRes] = await Promise.all([sbBacaBanyak(['Data_Project', 'Data_RAP_Awal', 'Data_RAP_Final']), apiGudang(),
        Promise.resolve(sbKlien().from('Status_Belanja').select('*').eq('Project_ID', pId)).then(x => x, () => ({ error: true }))]);   // tabel opsional: null bila SQL-nya belum dijalankan
    const tambRes = await sbBacaSheet('Data_RAP_Tambahan').then(x => x, () => ({ success: false }));   // tabel opsional: null bila SQL-nya belum dijalankan
    const rapTambahan = tambRes && tambRes.success ? tambRes.data.filter(r => r.Project_ID === pId) : null;
    const picRes = await Promise.resolve(sbKlien().from('Master_PIC').select('*').order('Nama_PIC')).then(x => x, () => ({ error: true }));   // daftar PIC untuk kolom PIC di RAP
    const picList = picRes && !picRes.error ? (picRes.data || []) : [];
    const venRes = await Promise.resolve(sbKlien().from('Vendor_Ringkas').select('*').order('Nama_Lengkap')).then(x => x, () => ({ error: true }));   // daftar Vendor untuk baris Jasa Vendor
    const vendorList = venRes && !venRes.error ? (venRes.data || []) : [];
    const priRes = await Promise.resolve(sbKlien().from('Prioritas_Belanja').select('*').eq('Project_ID', pId)).then(x => x, () => ({ error: true }));   // tabel opsional: null bila SQL-nya belum dijalankan
    const prioritas = priRes && !priRes.error ? (priRes.data || []).reduce((o, x) => { o[x.Nama_Item] = { Tanggal: x.Tanggal, Oleh: x.Oleh }; return o; }, {}) : null;
    const statusDibeli = dibeliRes && !dibeliRes.error ? (dibeliRes.data || []).reduce((o, x) => { o[x.Nama_Item] = { Tanggal: x.Tanggal, Oleh: x.Oleh }; return o; }, {}) : null;
    if (!tabel.success) return tabel; if (!gud.success) return gud;
    const [semuaProject, semuaRapAwal, semuaFinal] = tabel.data, logs = gud.data.logs, kolam = gud.data.kolam || [];
    const stokUrut = logs.slice().reverse();   // lama -> baru
    const gudangMap = {}; stokUrut.forEach(r => { const n = r.Nama_Material; if (n) gudangMap[n] = (gudangMap[n] || 0) + (parseFloat(r.Qty_Masuk) || 0) - (parseFloat(r.Qty_Keluar) || 0); });
    const stokFifo = sbPetaFifo(semuaProject, semuaRapAwal, tambRes && tambRes.success ? tambRes.data : [], kolam, stokUrut)(pId);
    const stokProject = {};
    kolam.forEach(k => { const o = stokProject[k.Nama_Item] || (stokProject[k.Nama_Item] = { Umum: 0, Alokasi: 0 }); if (k.Kolam === 'Umum') o.Umum = k.Stok; else if (k.Project_ID === pId) o.Alokasi = k.Stok; });
    const aktif = {}; semuaProject.forEach(p => { if (p.Status !== 'Selesai' && p.Status !== 'Batal') aktif[p.Project_ID] = p.Nama_PIC_Klien || p.Nama_Project || p.Project_ID; });
    const pemakaiBersama = {};
    semuaRapAwal.forEach(r => { if (r.Kategori === 'Material' && r.Project_ID !== pId && aktif[r.Project_ID]) { const dft = pemakaiBersama[r.Nama_Item] || (pemakaiBersama[r.Nama_Item] = []); if (dft.indexOf(aktif[r.Project_ID]) < 0) dft.push(aktif[r.Project_ID]); } });
    return { success: true, data: {
        projectInfo: semuaProject.find(r => r.Project_ID === pId) || {},
        rapAwal: semuaRapAwal.filter(r => r.Project_ID === pId),
        rapFinalManual: semuaFinal.filter(r => r.Project_ID === pId),
        stokMaterialFinal: stokUrut.filter(r => r.Project_ID === pId && pemakaianProject(r)),
        belanjaMaterial: stokUrut.filter(r => r.Project_ID === pId && belanjaProject(r)).reduce((o, r) => { const n = r.Nama_Material || r.Nama_Item; o[n] = Math.round(((o[n] || 0) + (parseFloat(r.Qty_Masuk) || 0)) * 100) / 100; return o; }, {}),   // qty yang sudah dibeli (Barang Masuk 'Untuk Project') per material
        gudangStock: Object.keys(gudangMap).map(n => ({ Nama_Item: n, Total_Stok: gudangMap[n] })),
        stokProject: stokProject, stokFifo: stokFifo, pemakaiBersama: pemakaiBersama, statusDibeli: statusDibeli, rapTambahan: rapTambahan, prioritas: prioritas, picList: picList, vendorList: vendorList
    } };
}
// Data ringkas untuk persentase belanja di daftar RAP Belanja: satu kali baca tabel, lalu dibentuk "workspace" mini per project
// (hanya bagian yang dipakai hitungBelanjaRap). Hasil: { Project_ID: workspace }.
async function sbProgresBelanja() {
    const [tabel, gud, dibeliRes, tambRes] = await Promise.all([sbBacaBanyak(['Data_Project', 'Data_RAP_Awal']), apiGudang(),
        Promise.resolve(sbKlien().from('Status_Belanja').select('*')).then(x => x, () => ({ error: true })),
        sbBacaSheet('Data_RAP_Tambahan').then(x => x, () => ({ success: false }))]);
    if (!tabel.success) return tabel; if (!gud.success) return gud;
    const [projects, rapAwal] = tabel.data, stokUrut = gud.data.logs.slice().reverse(), kolam = gud.data.kolam || [];
    const umum = {}, alok = {}; kolam.forEach(k => { if (k.Kolam === 'Umum') umum[k.Nama_Item] = k.Stok; else (alok[k.Project_ID] = alok[k.Project_ID] || {})[k.Nama_Item] = k.Stok; });
    const beli = {}, pakai = {};
    stokUrut.forEach(r => {
        const pid = r.Project_ID, n = r.Nama_Material || r.Nama_Item;
        if (belanjaProject(r)) { const o = beli[pid] || (beli[pid] = {}); o[n] = Math.round(((o[n] || 0) + (parseFloat(r.Qty_Masuk) || 0)) * 100) / 100; }
        if (pemakaianProject(r)) (pakai[pid] = pakai[pid] || []).push(r);
    });
    const dibeliPer = dibeliRes && !dibeliRes.error ? (dibeliRes.data || []).reduce((o, x) => { (o[x.Project_ID] = o[x.Project_ID] || {})[x.Nama_Item] = { Tanggal: x.Tanggal, Oleh: x.Oleh }; return o; }, {}) : null;
    const tamb = tambRes && tambRes.success ? tambRes.data : null;
    const fifoDari = sbPetaFifo(projects, rapAwal, tamb, kolam, stokUrut), hasil = {};
    projects.forEach(p => {
        const pid = p.Project_ID, rap = rapAwal.filter(r => r.Project_ID === pid), stokProject = {};
        Object.keys(umum).forEach(n => { (stokProject[n] = stokProject[n] || { Umum: 0, Alokasi: 0 }).Umum = umum[n]; });
        Object.keys(alok[pid] || {}).forEach(n => { (stokProject[n] = stokProject[n] || { Umum: 0, Alokasi: 0 }).Alokasi = alok[pid][n]; });
        hasil[pid] = { projectInfo: p, rapAwal: rap, rapTambahan: tamb ? tamb.filter(r => r.Project_ID === pid) : null, stokProject, stokFifo: fifoDari(pid), gudangStock: [], belanjaMaterial: beli[pid] || {},
            stokMaterialFinal: pakai[pid] || [], statusDibeli: dibeliPer ? (dibeliPer[pid] || {}) : null, prioritas: {}, pemakaiBersama: {} };
    });
    return { success: true, data: hasil };
}
// Centang/lepas "Dibeli" di RAP Belanja (Purchasing). Satu baris per project + material; melepas centang = menghapus barisnya.
async function sbCentangDibeli(pId, nama, nilai) {
    try {
        const id = pId + '|' + nama, el = document.getElementById('user-name');
        const q = nilai ? sbKlien().from('Status_Belanja').upsert({ ID_Status: id, Project_ID: pId, Nama_Item: nama, Tanggal: new Date().toISOString(), Oleh: el ? el.innerText : '' }, { onConflict: 'ID_Status' }).select()
                        : sbKlien().from('Status_Belanja').delete().eq('ID_Status', id).select();
        const { data, error } = await q;
        if (error) return { success: false, message: sbPesan(error) };
        if (nilai && (!data || data.length === 0)) return { success: false, message: 'Tidak tersimpan. Anda mungkin tidak punya izin mengubah status belanja.' };
        return { success: true, data: data && data[0] };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}

// Ubah Status Belanja (Urgent / Normal) satu material. Urgent = satu baris; Normal = baris dihapus. Hanya Administrator & Kepala Produksi (dijaga juga di database).
async function sbSetPrioritas(pId, nama, urgent) {
    try {
        const id = pId + '|' + nama, el = document.getElementById('user-name');
        const q = urgent ? sbKlien().from('Prioritas_Belanja').upsert({ ID_Prioritas: id, Project_ID: pId, Nama_Item: nama, Prioritas: 'Urgent', Tanggal: new Date().toISOString(), Oleh: el ? el.innerText : '' }, { onConflict: 'ID_Prioritas' }).select()
                        : sbKlien().from('Prioritas_Belanja').delete().eq('ID_Prioritas', id).select();
        const { data, error } = await q;
        if (error) return { success: false, message: sbPesan(error) };
        if (urgent && (!data || data.length === 0)) return { success: false, message: 'Tidak tersimpan. Hanya Administrator dan Kepala Produksi yang boleh mengubah Status Belanja.' };
        if (!urgent && (!data || data.length === 0)) { const cek = await sbKlien().from('Prioritas_Belanja').select('ID_Prioritas').eq('ID_Prioritas', id); if (cek.data && cek.data.length) return { success: false, message: 'Tidak tersimpan. Hanya Administrator dan Kepala Produksi yang boleh mengubah Status Belanja.' }; }
        return { success: true, data: data && data[0] };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}

// Pengganti POST saveTimelineBatch: ganti seluruh jadwal satu project. Baris baru ditulis dulu, baru baris lama dihapus,
// sehingga jadwal lama tidak hilang bila penyimpanan gagal di tengah jalan.
async function sbTimelineBatch(pId, rows) {
    try {
        const t = SB_TABEL.Data_Timeline, baru = (rows || []).map(r => sbObjek('Data_Timeline', r, false));
        if (baru.length) { const { error } = await sbKlien().from('Data_Timeline').upsert(baru, { onConflict: t.pk }); if (error) return { success: false, message: sbPesan(error) }; }
        let q = sbKlien().from('Data_Timeline').delete().eq('Project_ID', pId);
        if (baru.length) q = q.not(t.pk, 'in', '(' + baru.map(b => '"' + String(b[t.pk]).replace(/"/g, '') + '"').join(',') + ')');
        const { error } = await q; if (error) return { success: false, message: sbPesan(error) };
        return { success: true, message: 'Jadwal Timeline Tersimpan' };
    } catch (e) { return { success: false, message: sbPesan(e) }; }
}


// ---------- KARTU STOK: hitungan kolam stok (umum + alokasi per project) di front-end ----------
// Port persis dari Apps Script (hitungKolamStok_). rows harus berurutan dari lama ke baru.
const KAT_LEPAS = 'Lepas Alokasi', KAT_PINDAH = 'Pindah Alokasi', KAT_KOREKSI_ALOKASI = 'Koreksi Alokasi';
function awalKategori(row, awalan) { return String(row.Kategori_Alokasi || '').indexOf(awalan) === 0; }
function hitungKolamStok(rows, kurang) {   // kurang (opsional): diisi baris pemakaian/penyesuaian yang saat dicatat stoknya belum cukup
    const items = {}, urutan = [];
    const kolamBaru = () => ({ q: 0, v: 0 });
    const kolamAlok = (it, pid) => { if (!it.alok[pid]) { it.alok[pid] = kolamBaru(); it.urutAlok.push(pid); } return it.alok[pid]; };
    const ambil = (k, qty) => { const a = Math.min(Math.max(k.q, 0), qty); if (a > 0) { const avg = k.v / k.q; k.v -= a * avg; k.q -= a; } return qty - a; };
    rows.forEach(row => {
        const nama = row.Nama_Material || row.Nama_Item; if (!nama) return;
        let it = items[nama]; if (!it) { it = items[nama] = { satuan: row.Satuan, umum: kolamBaru(), alok: {}, urutAlok: [], hargaTerakhir: 0 }; urutan.push(nama); }
        const qIn = parseFloat(row.Qty_Masuk) || 0, qOut = parseFloat(row.Qty_Keluar) || 0, h = parseFloat(row.Harga_Satuan) || 0, pid = String(row.Project_ID || '').trim();
        if (qIn > 0) { if (h > 0) it.hargaTerakhir = h; const k = pid ? kolamAlok(it, pid) : it.umum; k.q += qIn; k.v += qIn * h; }
        if (qOut > 0) {
            let sisa = qOut;
            const khusus = pid && (awalKategori(row, KAT_LEPAS) || awalKategori(row, KAT_PINDAH) || awalKategori(row, KAT_KOREKSI_ALOKASI));
            if (khusus) { const ka = kolamAlok(it, pid); sisa = ambil(ka, sisa); if (sisa > 0) ka.q -= sisa; }
            else if (pid && awalKategori(row, KAT_PEMAKAIAN)) { sisa = ambil(kolamAlok(it, pid), sisa); sisa = ambil(it.umum, sisa); if (sisa > 0) { it.umum.q -= sisa; if (kurang) kurang.push(row); } }
            else { sisa = ambil(it.umum, sisa); for (let i = 0; i < it.urutAlok.length && sisa > 0; i++) sisa = ambil(it.alok[it.urutAlok[i]], sisa); if (sisa > 0) { it.umum.q -= sisa; if (kurang) kurang.push(row); } }
        }
    });
    const bulat = n => Math.round(n * 10000) / 10000;
    const baris = (nama, it, k, pid) => { const positif = k.q > 0; return { Nama_Item: nama, Satuan: it.satuan, Kolam: pid ? 'Project' : 'Umum', Project_ID: pid, Stok: bulat(k.q), Harga: positif ? Math.round(k.v / k.q * 100) / 100 : it.hargaTerakhir, Nilai: positif ? Math.round(k.v * 100) / 100 : 0 }; };
    const hasil = [];
    urutan.forEach(nama => { const it = items[nama]; hasil.push(baris(nama, it, it.umum, '')); it.urutAlok.forEach(pid => { if (Math.abs(it.alok[pid].q) > 0.00005) hasil.push(baris(nama, it, it.alok[pid], pid)); }); });
    return hasil;
}
// Stok total per nama material (masuk - keluar), dengan satuan dari baris pertama.
function hitungStokPerItem(rows) {
    const peta = {};
    rows.forEach(r => { const n = r.Nama_Material || r.Nama_Item; if (!n) return; const o = peta[n] || (peta[n] = { Nama_Item: n, Satuan: r.Satuan, Total_Stok: 0 }); o.Total_Stok += (parseFloat(r.Qty_Masuk) || 0) - (parseFloat(r.Qty_Keluar) || 0); });
    return Object.keys(peta).map(k => peta[k]);
}
// Pengganti GET getGudangData: { currentStock, logs (terbaru di atas), kolam }.
async function sbGudang() {
    const r = await sbBacaSheet('Data_Kartu_Stok'); if (!r.success) return r;
    const urut = r.data;   // lama -> baru (urut Log_ID = urut waktu pencatatan)
    return { success: true, data: { currentStock: hitungStokPerItem(urut.slice().reverse()), logs: urut.slice().reverse(), kolam: hitungKolamStok(urut) } };
}
