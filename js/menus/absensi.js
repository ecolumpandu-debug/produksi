// =========================================================================
// MENU ABSENSI (Administrator & Kepala Produksi): Absensi, Lembur, Slip Gaji, Laporan Absen, Rekap Proyek
//   Data: Absensi_Tukang, Lembur_Tukang, Periode_Gaji, Slip_Gaji, Pengaturan_Absensi (lihat supabase-absensi.sql)
//   Relasi: Master_Tukang (nama, jabatan, gaji harian, tarif lembur) dan Data_Project (proyek).
//   Tukang mengisi absensinya sendiri lewat halaman /absensi (folder absensi/ di repo ini).
// Diakses langsung lewat sbKlien().
// =========================================================================
const BLN_ABS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], HARI_ABS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const escAbs = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parseAbs = s => { const p = String(s).split('T')[0].split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
const isoAbs = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
const tambahHariAbs = (s, n) => { const d = parseAbs(s); d.setDate(d.getDate() + n); return isoAbs(d); };
const tglPanjangAbs = s => { const d = parseAbs(s); return HARI_ABS[d.getDay()] + ', ' + d.getDate() + ' ' + BLN_ABS[d.getMonth()] + ' ' + d.getFullYear(); };
const tglPendekAbs = s => { const d = parseAbs(s); return d.getDate() + ' ' + BLN_ABS[d.getMonth()]; };
const tglLengkapAbs = s => { const d = parseAbs(s); return d.getDate() + ' ' + BLN_ABS[d.getMonth()] + ' ' + d.getFullYear(); };
const rpAbs = n => 'Rp ' + Math.round(+n || 0).toLocaleString('id-ID');
const jamAbs = n => String(+n || 0).replace('.', ',');
const hrAbs = n => String(+(+n || 0).toFixed(2)).replace('.', ',');
const hariIniAbs = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const mulaiPeriodeAbs = s => { const d = parseAbs(s); return tambahHariAbs(s, -((d.getDay() - 5 + 7) % 7)); };            // Jumat terakhir
const jumatSetelahAbs = s => { const w = parseAbs(s).getDay(); return tambahHariAbs(s, w === 5 ? 7 : (5 - w + 7) % 7); };
const selisihAbs = (a, b) => Math.round((parseAbs(b) - parseAbs(a)) / 86400000);
const bolehAbs = () => ['administrator', 'kepala produksi'].includes(String((document.getElementById('user-role') || {}).textContent || '').trim().toLowerCase());
// 1 proyek = 1 klien: proyek ditampilkan dengan NAMA KLIEN saja (bila klien kosong: nama proyek). Workshop tetap "Workshop".
const klienAbs = p => !p ? '' : p.Project_ID === 'WORKSHOP' ? 'Workshop' : (String(p.Nama_PIC_Klien || '').trim() || p.Nama_Project || '');
const labelProyekAbs = klienAbs;
const KELAS_INPUT_ABS = 'w-full border p-2 rounded focus:outline-indigo-500 bg-white text-sm';
let abs = { tukang: [], proyek: [], usaha: { Nama_Usaha: 'PT. Ecolum Pandu Aluvia', Alamat_Usaha: '' }, f: null, g: null, rk: null, baris: [], slip: null, rekapHtml: '', laporanHtml: '', pjDaftar: [], simpanFn: null };
// pilihan khusus untuk pekerjaan di workshop (bukan proyek); kodenya sama dengan yang dipakai database
// Status project yang dianggap aktif (tidak diberi keterangan status di daftar proyek). Nama lama Perencanaan / Sedang Berjalan tetap dikenali.
const STATUS_AKTIF_ABS = ['Perencanaan RAP', 'Sedang Produksi', 'Instalasi', 'Komplain', 'Perencanaan', 'Sedang Berjalan'];
const PROYEK_WORKSHOP_ABS = { Project_ID: 'WORKSHOP', Nama_Project: 'Workshop', Nama_PIC_Klien: '', Status: 'Sedang Produksi' };
const tukangAbs = id => abs.tukang.find(t => t.Tukang_ID === id);
const proyekAbs = id => abs.proyek.find(p => p.Project_ID === id);
const namaTukangAbs = id => (tukangAbs(id) || { Nama_Lengkap: '(dihapus)' }).Nama_Lengkap;
const namaProyekAbs = id => proyekAbs(id) ? klienAbs(proyekAbs(id)) : '(dihapus)';

// ---------- kerangka & data dasar ----------
const pesanSiapAbs = html => { document.getElementById('main-content').innerHTML = `<div class="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded">${html}</div>`; return false; };
async function siapAbs() {
    if (!bolehAbs()) return pesanSiapAbs('<b>Menu Absensi hanya untuk Administrator dan Kepala Produksi.</b>');
    showLoading('Memuat data absensi...');
    const k = sbKlien();
    const baca = q => Promise.resolve(q).catch(e => ({ error: e }));
    const [t, p, u] = await Promise.all([
        baca(k.from('Master_Tukang').select('Tukang_ID,Nama_Lengkap,Jabatan,Gaji_Harian,Tarif_Lembur,Aktif_Absen,Bank_Nama,Bank_Rekening,Bank_Pemilik').order('Nama_Lengkap')),
        baca(k.from('Data_Project').select('Project_ID,Nama_Project,Nama_PIC_Klien,Status').order('Nama_Project')),
        baca(k.from('Pengaturan_Absensi').select('*').eq('id', 1).maybeSingle())]);
    hideLoading();
    if (t.error || p.error || u.error) return pesanSiapAbs('<b>Tabel absensi belum siap.</b> Jalankan file <code>supabase-absensi.sql</code> di Supabase &gt; SQL Editor, lalu muat ulang halaman.<div class="text-xs mt-2">' + escAbs(sbPesan(t.error || p.error || u.error)) + '</div>');
    abs.tukang = t.data || []; abs.proyek = [PROYEK_WORKSHOP_ABS].concat((p.data || []).slice().sort((a, b) => klienAbs(a).localeCompare(klienAbs(b), 'id'))); if (u.data) abs.usaha = u.data;
    injectModalAbs();
    return true;
}
function kepalaAbs(judul, ikon, tombol) {
    return `<div class="flex flex-wrap justify-between items-center gap-2 mb-3"><h2 class="text-xl font-bold text-gray-800"><i class="fas ${ikon} text-indigo-600 mr-2"></i>${judul}</h2><div class="flex gap-2">${tombol || ''}</div></div>`;
}
const tombolAbs = (teks, fn, warna, ikon) => `<button type="button" onclick="${fn}" class="bg-${warna || 'indigo'}-600 hover:bg-${warna || 'indigo'}-700 text-white px-3 py-2 rounded shadow text-sm">${ikon ? `<i class="fas ${ikon} mr-1"></i>` : ''}${teks}</button>`;
const kosongAbs = (kolom, teks) => `<tr><td colspan="${kolom}" class="p-6 text-center text-gray-500">${teks || 'Tidak ada data'}</td></tr>`;
async function ambilSemuaAbs(buat) {
    let hasil = [], dari = 0;
    for (;;) {
        const r = await buat().range(dari, dari + 999);
        if (r.error) throw r.error;
        hasil = hasil.concat(r.data || []);
        if ((r.data || []).length < 1000 || hasil.length >= 20000) return hasil;
        dari += 1000;
    }
}

// ---------- modal umum ----------
function injectModalAbs() {
    if (document.getElementById('modal-abs')) return;
    document.body.insertAdjacentHTML('beforeend', `<div id="modal-abs" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print"><div class="bg-white rounded-lg shadow-xl w-full mx-4 p-5 max-h-[92vh] overflow-y-auto" id="modal-abs-kotak" style="max-width:28rem">
        <h3 id="modal-abs-judul" class="text-lg font-bold text-gray-800 mb-3 border-b pb-2"></h3><div id="modal-abs-isi"></div>
        <p id="modal-abs-err" class="hidden bg-red-50 text-red-700 text-sm p-2 rounded mt-2"></p>
        <div class="flex justify-end gap-2 mt-4"><button type="button" onclick="tutupModalAbs()" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button><button type="button" id="modal-abs-ok" onclick="simpanModalAbs()" class="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded shadow">Simpan</button></div></div></div>`);
}
function bukaModalAbs(o) {
    document.getElementById('modal-abs-judul').textContent = o.judul;
    document.getElementById('modal-abs-isi').innerHTML = o.isi;
    document.getElementById('modal-abs-ok').textContent = o.ok || 'Simpan';
    document.getElementById('modal-abs-kotak').style.maxWidth = o.lebar || '28rem';
    document.getElementById('modal-abs-err').classList.add('hidden');
    abs.simpanFn = o.simpan; document.getElementById('modal-abs').style.display = 'flex';
}
const tutupModalAbs = () => { const m = document.getElementById('modal-abs'); if (m) m.style.display = 'none'; abs.simpanFn = null; };
async function simpanModalAbs() {
    const ok = document.getElementById('modal-abs-ok'), err = document.getElementById('modal-abs-err');
    if (!abs.simpanFn || ok.disabled) return;
    err.classList.add('hidden'); ok.disabled = true;
    try { await abs.simpanFn(); tutupModalAbs(); }
    catch (e) { err.textContent = (e && e.message) || 'Gagal'; err.classList.remove('hidden'); }
    ok.disabled = false;
}
const labelAbs = (teks, isi) => `<div class="mb-3"><label class="block text-sm text-gray-600 mb-1">${teks}</label>${isi}</div>`;
const pilihTukangAbs = (id, semua) => `<select id="abf-tukang" class="${KELAS_INPUT_ABS}"><option value="">— pilih —</option>${abs.tukang.filter(t => semua || t.Aktif_Absen || t.Tukang_ID === id).map(t => `<option value="${escAbs(t.Tukang_ID)}"${t.Tukang_ID === id ? ' selected' : ''}>${escAbs(t.Nama_Lengkap)}${t.Aktif_Absen ? '' : ' (nonaktif)'}</option>`).join('')}</select>`;
// kolom proyek: dicari dengan mengetik (mengambil dari Data_Project), bukan dropdown
function kolomProyekAbs(selId) {
    const cur = proyekAbs(selId);
    return labelAbs('Proyek', `<div class="relative"><input type="text" id="abf-pq" autocomplete="off" spellcheck="false" placeholder="Ketik untuk mencari proyek" value="${escAbs(labelProyekAbs(cur))}" oninput="cariProyekAbs(true)" onfocus="this.select();cariProyekAbs(false,true)" onblur="tutupProyekAbs()" class="${KELAS_INPUT_ABS}"><input type="hidden" id="abf-pid" value="${cur ? escAbs(cur.Project_ID) : ''}"><div id="abf-psugg" class="hidden absolute left-0 right-0 bg-white border rounded shadow-lg z-10 max-h-52 overflow-auto"></div></div>`);
}
function cariProyekAbs(ketik, semua) {
    const inp = document.getElementById('abf-pq'), hid = document.getElementById('abf-pid'), box = document.getElementById('abf-psugg'); if (!inp || !box) return;
    const q = semua ? '' : inp.value.trim().toLowerCase();
    if (ketik) { const sama = abs.proyek.filter(p => labelProyekAbs(p).toLowerCase() === q); hid.value = sama.length === 1 ? sama[0].Project_ID : ''; }
    const h = abs.proyek.filter(p => !q || (labelProyekAbs(p) + ' ' + p.Project_ID).toLowerCase().includes(q)).slice(0, 30);
    box.innerHTML = h.length ? h.map(p => `<button type="button" data-id="${escAbs(p.Project_ID)}" onmousedown="pilihProyekAbs(this.dataset.id)" class="block w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 border-b">${escAbs(labelProyekAbs(p))}${STATUS_AKTIF_ABS.includes(p.Status) ? '' : ` <span class="text-xs text-gray-400">(${escAbs(p.Status || '-')})</span>`}</button>`).join('') : '<div class="px-3 py-2 text-sm text-gray-500">Proyek tidak ditemukan di Daftar Project</div>';
    box.classList.remove('hidden');
}
function pilihProyekAbs(id) { const p = proyekAbs(id); if (!p) return; document.getElementById('abf-pq').value = labelProyekAbs(p); document.getElementById('abf-pid').value = id; tutupProyekAbs(); }
function tutupProyekAbs() { const b = document.getElementById('abf-psugg'); if (b) b.classList.add('hidden'); }
const nilaiAbs = id => (document.getElementById(id) || {}).value || '';
function pesanDbAbs(e, dobel) { return e && e.code === '23505' ? dobel : sbPesan(e); }

// ---------- filter bersama ----------
function filterAwalAbs() { const m = mulaiPeriodeAbs(hariIniAbs()); return { dari: m, sampai: tambahHariAbs(m, 6), tukang: '', proyek: '' }; }
function barFilterAbs(menu, denganProyek) {
    const f = abs.f, pilih = (list, sel, id, nama) => `<option value="">Semua</option>${list.map(x => `<option value="${escAbs(x[id])}"${x[id] === sel ? ' selected' : ''}>${escAbs(nama(x))}</option>`).join('')}`;
    return `<div class="bg-white p-3 rounded-lg shadow mb-3 flex flex-wrap gap-3 items-end text-sm">
        <div><label class="block text-xs text-gray-500 mb-1">Dari</label><input type="date" id="abf-dari" value="${f.dari}" onchange="ubahFilterAbs('${menu}')" class="border p-2 rounded"></div>
        <div><label class="block text-xs text-gray-500 mb-1">Sampai</label><input type="date" id="abf-sampai" value="${f.sampai}" onchange="ubahFilterAbs('${menu}')" class="border p-2 rounded"></div>
        <div><label class="block text-xs text-gray-500 mb-1">Tukang</label><select id="abf-ftukang" onchange="ubahFilterAbs('${menu}')" class="border p-2 rounded bg-white">${pilih(abs.tukang, f.tukang, 'Tukang_ID', t => t.Nama_Lengkap)}</select></div>
        ${denganProyek ? `<div><label class="block text-xs text-gray-500 mb-1">Proyek</label><select id="abf-fproyek" onchange="ubahFilterAbs('${menu}')" class="border p-2 rounded bg-white max-w-xs">${pilih(abs.proyek, f.proyek, 'Project_ID', labelProyekAbs)}</select></div>` : ''}</div>`;
}
function ubahFilterAbs(menu) {
    const f = abs.f;
    f.dari = nilaiAbs('abf-dari') || f.dari; f.sampai = nilaiAbs('abf-sampai') || f.sampai; f.tukang = nilaiAbs('abf-ftukang');
    if (document.getElementById('abf-fproyek')) f.proyek = nilaiAbs('abf-fproyek');
    if (f.sampai < f.dari) f.sampai = f.dari;
    ({ Absensi: renderAbsensi, Lembur: renderLembur, Laporan: renderLaporanAbs })[menu]();
}
function kueriAbs(tabel, kolom) {
    const f = abs.f;
    return () => { let q = sbKlien().from(tabel).select(kolom).gte('Tanggal', f.dari).lte('Tanggal', f.sampai).order('Tanggal', { ascending: false }).order('id', { ascending: false }); if (f.tukang) q = q.eq('Tukang_ID', f.tukang); if (f.proyek) q = q.eq('Project_ID', f.proyek); return q; };
}

// =========================================================================
// ABSENSI
// =========================================================================
async function renderAbsensi() {
    if (!(await siapAbs())) return;
    if (!abs.f) abs.f = filterAwalAbs();
    document.getElementById('main-content').innerHTML = kepalaAbs('Absensi', 'fa-user-check', tombolAbs('Tambah Absensi', 'bukaAbsensiAbs()', 'green', 'fa-plus')) + barFilterAbs('Absensi', true) + '<div id="abs-hasil"><div class="p-6 text-center text-gray-500">Memuat...</div></div>';
    try { abs.baris = await ambilSemuaAbs(kueriAbs('Absensi_Tukang', 'id,Tanggal,Kegiatan,Tukang_ID,Project_ID')); } catch (e) { return void (document.getElementById('abs-hasil').innerHTML = `<div class="bg-red-50 text-red-700 p-3 rounded">${escAbs(sbPesan(e))}</div>`); }
    const hari = new Set(abs.baris.map(x => x.Tukang_ID + '|' + x.Tanggal));
    document.getElementById('abs-hasil').innerHTML = `<div class="flex gap-3 mb-3 flex-wrap"><div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${abs.baris.length}</div><div class="text-xs text-gray-500">catatan masuk</div></div><div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${hari.size}</div><div class="text-xs text-gray-500">hari kerja (gaji)</div></div></div>
        <div class="bg-white rounded-lg shadow overflow-x-auto"><table class="min-w-full text-left border-collapse text-sm"><thead><tr class="bg-gray-800 text-white"><th class="p-3">Tanggal</th><th class="p-3">Tukang</th><th class="p-3">Proyek</th><th class="p-3">Kegiatan</th><th class="p-3 text-center">Aksi</th></tr></thead><tbody>
        ${abs.baris.map(x => `<tr class="border-b hover:bg-indigo-50"><td class="p-3 whitespace-nowrap">${tglPanjangAbs(x.Tanggal)}</td><td class="p-3 font-semibold">${escAbs(namaTukangAbs(x.Tukang_ID))}</td><td class="p-3">${escAbs(namaProyekAbs(x.Project_ID))}</td><td class="p-3 min-w-[14rem]">${escAbs(x.Kegiatan)}</td><td class="p-3 text-center whitespace-nowrap"><button type="button" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Edit" data-id="${x.id}" onclick="bukaAbsensiAbs(this.dataset.id)"><i class="fas fa-edit"></i></button><button type="button" class="bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Hapus" data-id="${x.id}" onclick="hapusAbsensiAbs(this.dataset.id)"><i class="fas fa-trash"></i></button></td></tr>`).join('') || kosongAbs(5)}</tbody></table></div>`;
}
function bukaAbsensiAbs(id) {
    const x = id ? abs.baris.find(b => String(b.id) === String(id)) : null; if (id && !x) return;
    const lama = x ? { t: x.Tukang_ID, d: x.Tanggal, p: x.Project_ID } : null;
    bukaModalAbs({ judul: x ? 'Edit Absensi' : 'Tambah Absensi', ok: x ? 'Simpan Perubahan' : 'Simpan',
        isi: labelAbs('Tukang', pilihTukangAbs(x ? x.Tukang_ID : '')) + labelAbs('Tanggal', `<input type="date" id="abf-tgl" value="${x ? x.Tanggal : hariIniAbs()}" class="${KELAS_INPUT_ABS}">`) + kolomProyekAbs(x ? x.Project_ID : '') +
            labelAbs('Kegiatan', `<textarea id="abf-keg" rows="2" maxlength="200" class="${KELAS_INPUT_ABS}">${escAbs(x ? x.Kegiatan : '')}</textarea>`) + (x ? '<p class="text-xs text-gray-500">Jika tukang, tanggal, atau proyek diubah, lembur yang menempel ikut dipindahkan.</p>' : ''),
        simpan: async () => {
            const v = { Tukang_ID: nilaiAbs('abf-tukang'), Tanggal: nilaiAbs('abf-tgl'), Project_ID: nilaiAbs('abf-pid'), Kegiatan: nilaiAbs('abf-keg').trim() };
            if (!v.Project_ID) throw new Error('Pilih proyek dari daftar yang muncul saat mengetik');
            if (!v.Tukang_ID || !v.Tanggal) throw new Error('Lengkapi semua isian');
            if (v.Kegiatan.length < 3) throw new Error('Kegiatan harus diisi');
            const k = sbKlien().from('Absensi_Tukang'), r = x ? await k.update(v).eq('id', x.id) : await k.insert(v);
            if (r.error) throw new Error(pesanDbAbs(r.error, 'Tukang ini sudah punya absensi di proyek dan tanggal tersebut'));
            renderAbsensi();
        } });
}
async function hapusAbsensiAbs(id) {
    const x = abs.baris.find(b => String(b.id) === String(id)); if (!x) return;
    if (!confirm(`Hapus catatan masuk ${namaTukangAbs(x.Tukang_ID)} pada ${tglLengkapAbs(x.Tanggal)}?\n(Lembur di hari dan proyek yang sama ikut terhapus.)`)) return;
    const r = await sbKlien().from('Absensi_Tukang').delete().eq('id', x.id);
    if (r.error) return void alert('Gagal menghapus: ' + sbPesan(r.error));
    renderAbsensi();
}

// =========================================================================
// LEMBUR
// =========================================================================
async function renderLembur() {
    if (!(await siapAbs())) return;
    if (!abs.f) abs.f = filterAwalAbs();
    document.getElementById('main-content').innerHTML = kepalaAbs('Lembur', 'fa-moon', tombolAbs('Tambah Lembur', 'bukaLemburAbs()', 'green', 'fa-plus')) + barFilterAbs('Lembur', true) + '<div id="abs-hasil"><div class="p-6 text-center text-gray-500">Memuat...</div></div>';
    try { abs.baris = await ambilSemuaAbs(kueriAbs('Lembur_Tukang', 'id,Tanggal,Jam,Kegiatan,Tukang_ID,Project_ID')); } catch (e) { return void (document.getElementById('abs-hasil').innerHTML = `<div class="bg-red-50 text-red-700 p-3 rounded">${escAbs(sbPesan(e))}</div>`); }
    const tot = abs.baris.reduce((a, x) => a + +x.Jam, 0);
    document.getElementById('abs-hasil').innerHTML = `<div class="flex gap-3 mb-3"><div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${jamAbs(tot)} jam</div><div class="text-xs text-gray-500">total lembur</div></div></div>
        <div class="bg-white rounded-lg shadow overflow-x-auto"><table class="min-w-full text-left border-collapse text-sm"><thead><tr class="bg-gray-800 text-white"><th class="p-3">Tanggal</th><th class="p-3">Tukang</th><th class="p-3">Proyek</th><th class="p-3">Kegiatan</th><th class="p-3 text-right">Jam</th><th class="p-3 text-center">Aksi</th></tr></thead><tbody>
        ${abs.baris.map(x => `<tr class="border-b hover:bg-indigo-50"><td class="p-3 whitespace-nowrap">${tglPanjangAbs(x.Tanggal)}</td><td class="p-3 font-semibold">${escAbs(namaTukangAbs(x.Tukang_ID))}</td><td class="p-3">${escAbs(namaProyekAbs(x.Project_ID))}</td><td class="p-3 min-w-[14rem]">${escAbs(x.Kegiatan)}</td><td class="p-3 text-right">${jamAbs(x.Jam)}</td><td class="p-3 text-center whitespace-nowrap"><button type="button" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Ubah" data-id="${x.id}" onclick="bukaLemburAbs(this.dataset.id)"><i class="fas fa-edit"></i></button><button type="button" class="bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Hapus" data-id="${x.id}" onclick="hapusLemburAbs(this.dataset.id)"><i class="fas fa-trash"></i></button></td></tr>`).join('') || kosongAbs(6)}</tbody></table></div>`;
}
function bukaLemburAbs(id) {
    const x = id ? abs.baris.find(b => String(b.id) === String(id)) : null; if (id && !x) return;
    const infoUbah = x ? `<div class="bg-gray-50 border rounded p-2 text-sm mb-3"><b>${escAbs(namaTukangAbs(x.Tukang_ID))}</b> · ${tglPanjangAbs(x.Tanggal)}</div>` : '';
    bukaModalAbs({ judul: x ? 'Ubah Lembur' : 'Tambah / Ganti Lembur',
        isi: infoUbah + (x ? kolomProyekAbs(x.Project_ID) : labelAbs('Tukang', pilihTukangAbs('')) + labelAbs('Tanggal', `<input type="date" id="abf-tgl" value="${hariIniAbs()}" class="${KELAS_INPUT_ABS}">`) + kolomProyekAbs('')) +
            labelAbs('Jam lembur', `<input type="number" id="abf-jam" min="0.5" max="12" step="0.5" value="${x ? x.Jam : ''}" class="${KELAS_INPUT_ABS}">`) + labelAbs('Kegiatan', `<textarea id="abf-keg" rows="2" maxlength="200" class="${KELAS_INPUT_ABS}">${escAbs(x ? x.Kegiatan : '')}</textarea>`) + (x ? '<p class="text-xs text-gray-500">Mengganti proyek hanya memindahkan lembur ini. Hari kerja dan gaji harian tidak berubah.</p>' : '<p class="text-xs text-gray-500">Jika lembur tukang di hari dan proyek yang sama sudah ada, jamnya diganti.</p>'),
        simpan: async () => {
            const jam = parseFloat(nilaiAbs('abf-jam')), keg = nilaiAbs('abf-keg').trim();
            if (!(jam >= 0.5 && jam <= 12) || Math.round(jam * 2) !== jam * 2) throw new Error('Jam lembur 0,5 sampai 12 (kelipatan 0,5)');
            if (keg.length < 3) throw new Error('Kegiatan harus diisi');
            let r;
            if (x) {
                const pid = nilaiAbs('abf-pid');
                if (!pid) throw new Error('Pilih proyek dari daftar yang muncul saat mengetik');
                r = await sbKlien().from('Lembur_Tukang').update({ Project_ID: pid, Jam: jam, Kegiatan: keg }).eq('id', x.id);
                if (r.error) throw new Error(pesanDbAbs(r.error, 'Lembur tukang ini di proyek tujuan pada tanggal tersebut sudah ada. Ubah atau hapus salah satunya dulu.'));
            }
            else {
                const v = { Tukang_ID: nilaiAbs('abf-tukang'), Tanggal: nilaiAbs('abf-tgl'), Project_ID: nilaiAbs('abf-pid'), Jam: jam, Kegiatan: keg };
                if (!v.Project_ID) throw new Error('Pilih proyek dari daftar yang muncul saat mengetik');
                if (!v.Tukang_ID || !v.Tanggal) throw new Error('Lengkapi semua isian');
                r = await sbKlien().from('Lembur_Tukang').upsert(v, { onConflict: 'Tukang_ID,Tanggal,Project_ID' });
            }
            if (r.error) throw new Error(sbPesan(r.error));
            renderLembur();
        } });
}
async function hapusLemburAbs(id) {
    const x = abs.baris.find(b => String(b.id) === String(id)); if (!x) return;
    if (!confirm(`Hapus lembur ${namaTukangAbs(x.Tukang_ID)} pada ${tglLengkapAbs(x.Tanggal)}?`)) return;
    const r = await sbKlien().from('Lembur_Tukang').delete().eq('id', x.id);
    if (r.error) return void alert('Gagal menghapus: ' + sbPesan(r.error));
    renderLembur();
}

// =========================================================================
// CETAK (memakai iframe tersembunyi supaya tidak bentrok dengan css cetak menu lain)
// =========================================================================
const CSS_CETAK_ABS = `body{font-family:Arial,Helvetica,sans-serif;color:#000;font-size:12px;line-height:1.35;margin:0}h1{font-size:17px;margin:0;letter-spacing:.04em}h2{font-size:14px;margin:0}
.kop{display:flex;align-items:center;gap:14px;border-bottom:2.5px solid #000;padding-bottom:10px;margin-bottom:14px}.kop img{height:46px}
table{border-collapse:collapse;width:100%;font-size:11.5px;margin-bottom:6px}th,td{border:1px solid #333;padding:5px 7px;text-align:left;vertical-align:middle}th{background:#e9e9e9;font-size:11px;text-transform:uppercase}
.n{text-align:right}.c{text-align:center}tr{page-break-inside:avoid}.slip{page-break-after:always;border:1.5px solid #000;padding:18px 20px;margin:0 0 10px}.slip:last-child{page-break-after:auto}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:3px 24px;margin-bottom:12px;padding:8px 10px;border:1px solid #bbb;background:#fafafa}.ttd{display:flex;justify-content:space-between;margin-top:30px;text-align:center}.ttd div{width:38%}
.total td{font-weight:700;font-size:13px;background:#f1f1f1;border-top:2px solid #000}.sub{margin:14px 0 6px;font-weight:700}.catatan{font-size:10px;margin-top:6px}`;
function cetakAbs(html, landscape) {
    const lama = document.getElementById('abs-cetak-frame'); if (lama) lama.remove();
    const f = document.createElement('iframe'); f.id = 'abs-cetak-frame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    f.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Absensi</title><style>${CSS_CETAK_ABS}@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:10mm}</style></head><body>${html}</body></html>`;
    f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { alert('Gagal membuka cetak: ' + e.message); } }, 400);
    document.body.appendChild(f);
}
function kopAbs(judul, sub, logoSaja) {
    const logo = new URL('img/logo.png', location.href).href;
    return `<div class="kop"><img src="${logo}" alt="">${logoSaja || !abs.usaha.Alamat_Usaha ? '' : `<div>${escAbs(abs.usaha.Alamat_Usaha)}</div>`}<div style="flex:1;text-align:right"><h1>${judul}</h1><div>${sub}</div></div></div>`;
}

// =========================================================================
// SLIP GAJI
// =========================================================================
async function renderGaji() {
    if (!(await siapAbs())) return;
    if (!abs.g) { const m = mulaiPeriodeAbs(hariIniAbs()); abs.g = { dari: m, sampai: tambahHariAbs(m, 6), bayar: tambahHariAbs(m, 7), manual: false }; }
    const g = abs.g, salah = g.sampai < g.dari ? 'Tanggal sampai tidak boleh sebelum tanggal dari.' : (selisihAbs(g.dari, g.sampai) > 30 ? 'Rentang maksimal 31 hari.' : '');
    const k = sbKlien(), main = document.getElementById('main-content');
    const tombolTarif = tombolAbs('Tarif & Jabatan Tukang', 'aturTarifAbs()', 'gray', 'fa-coins');
    let per = null, slips = [], absR = [], lemR = [];
    const daftarR = await k.from('Periode_Gaji').select('id,Tanggal_Mulai,Tanggal_Selesai,Tanggal_Bayar,Status').order('Tanggal_Mulai', { ascending: false }).limit(8);
    if (!salah) {
        const pr = await k.from('Periode_Gaji').select('*').eq('Tanggal_Mulai', g.dari).eq('Tanggal_Selesai', g.sampai).maybeSingle();
        if (pr.error) return void alert('Gagal memuat periode: ' + sbPesan(pr.error));
        per = pr.data;
        if (per && !g.manual) g.bayar = per.Tanggal_Bayar;
        if (per) {
            try {
                [slips, absR, lemR] = await Promise.all([
                    ambilSemuaAbs(() => k.from('Slip_Gaji').select('*').eq('Periode_ID', per.id).order('Nama_Tukang').order('id')),
                    ambilSemuaAbs(() => k.from('Absensi_Tukang').select('id,Tukang_ID,Tanggal,Kegiatan,Project_ID').gte('Tanggal', g.dari).lte('Tanggal', g.sampai).order('Tanggal').order('id')),
                    ambilSemuaAbs(() => k.from('Lembur_Tukang').select('id,Tukang_ID,Tanggal,Jam,Kegiatan,Project_ID').gte('Tanggal', g.dari).lte('Tanggal', g.sampai).order('Tanggal').order('id'))]);
            } catch (e) { return void alert('Gagal memuat slip: ' + sbPesan(e)); }
        }
    }
    abs.slip = { per, slips, abs: absR, lem: lemR, kasbon: per && slips.length ? await muatSisaKasbonAbs(per, slips) : null };
    const tersimpan = (daftarR.data || []).length ? `<div class="flex flex-wrap gap-2 items-center mb-3 text-sm"><span class="text-gray-500">Periode tersimpan:</span>${daftarR.data.map(p => `<button type="button" data-d="${p.Tanggal_Mulai}" data-s="${p.Tanggal_Selesai}" data-b="${p.Tanggal_Bayar}" onclick="pilihPeriodeAbs(this)" class="px-2 py-1 rounded border bg-white hover:bg-indigo-50">${tglPendekAbs(p.Tanggal_Mulai)} – ${tglPendekAbs(p.Tanggal_Selesai)}${p.Status === 'final' ? ' ✓' : ''}</button>`).join('')}</div>` : '';
    const total = slips.reduce((a, s) => a + +s.Total_Dibayar, 0), final = per && per.Status === 'final';
    const status = per ? `<span class="px-2 py-0.5 rounded text-xs font-bold ${final ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-800'}">${per.Status}</span>` : '<span class="px-2 py-0.5 rounded text-xs font-bold bg-yellow-100 text-yellow-800">belum dihitung</span>';
    const aksi = salah ? '' : `<div class="flex flex-wrap gap-2 mb-3">${!per || !final ? tombolAbs(per ? 'Hitung ulang slip' : 'Hitung slip', 'hitungSlipAbs()', 'indigo', 'fa-calculator') : ''}${per && !final ? tombolAbs('Finalkan periode', `statusPeriodeAbs(${per.id},'final')`, 'green', 'fa-lock') + tombolAbs('Hapus periode', `hapusPeriodeAbs(${per.id})`, 'red', 'fa-trash') : ''}${final ? tombolAbs('Buka kembali', `statusPeriodeAbs(${per.id},'terbuka')`, 'gray', 'fa-lock-open') : ''}</div>`;
    main.innerHTML = kepalaAbs('Slip Gaji', 'fa-file-invoice-dollar', tombolTarif) + tersimpan +
        `<div class="bg-white p-3 rounded-lg shadow mb-3 flex flex-wrap gap-3 items-end text-sm"><div><label class="block text-xs text-gray-500 mb-1">Dari tanggal</label><input type="date" id="g-dari" value="${g.dari}" onchange="ubahTglGajiAbs('dari')" class="border p-2 rounded"></div><div><label class="block text-xs text-gray-500 mb-1">Sampai tanggal</label><input type="date" id="g-sampai" value="${g.sampai}" onchange="ubahTglGajiAbs('sampai')" class="border p-2 rounded"></div><div><label class="block text-xs text-gray-500 mb-1">Tanggal bayar</label><input type="date" id="g-bayar" value="${g.bayar}" onchange="ubahTglGajiAbs('bayar')" class="border p-2 rounded"></div></div>` +
        (salah ? `<p class="bg-red-50 text-red-700 p-3 rounded">${salah}</p>` : `<div class="bg-white rounded-lg shadow p-3 mb-3 text-sm"><b>${tglPanjangAbs(g.dari)} – ${tglPanjangAbs(g.sampai)}</b> <span class="text-gray-500">(${selisihAbs(g.dari, g.sampai) + 1} hari)</span><br><span class="text-gray-500">Dibayar ${tglPanjangAbs(g.bayar)} · Status: </span>${status}</div>`) + aksi +
        (!salah && !per ? '<p class="text-gray-500 text-sm">Tekan “Hitung slip” untuk membuat slip dari data absensi dan lembur pada rentang ini.</p>' : '') +
        (per ? `<div class="flex gap-3 mb-3 flex-wrap"><div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${slips.length}</div><div class="text-xs text-gray-500">slip</div></div><div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${rpAbs(total)}</div><div class="text-xs text-gray-500">total dibayarkan</div></div></div>
            ${slips.length ? `<div class="flex gap-2 mb-3">${tombolAbs('Cetak semua slip', 'cetakSlipAbs()', 'gray', 'fa-print')}${tombolAbs('Cetak rekap gaji', 'cetakRekapGajiAbs()', 'gray', 'fa-print')}</div>` : ''}
            <div class="bg-white rounded-lg shadow overflow-x-auto"><table class="min-w-full text-left border-collapse text-sm"><thead><tr class="bg-gray-800 text-white"><th class="p-3">Tukang</th><th class="p-3 text-right">Hari</th><th class="p-3 text-right">Jam lembur</th><th class="p-3 text-right">Upah pokok</th><th class="p-3 text-right">Upah lembur</th><th class="p-3 text-right">Bonus</th><th class="p-3 text-right">Potongan</th><th class="p-3 text-right">Total</th><th class="p-3 text-center">Aksi</th></tr></thead><tbody>
            ${slips.map(s => `<tr class="border-b hover:bg-indigo-50"><td class="p-3"><b>${escAbs(s.Nama_Tukang)}</b><div class="text-xs text-gray-500">${escAbs(s.Jabatan)}</div></td><td class="p-3 text-right">${s.Jumlah_Hari}</td><td class="p-3 text-right">${jamAbs(s.Jam_Lembur)}</td><td class="p-3 text-right">${rpAbs(s.Upah_Pokok)}</td><td class="p-3 text-right">${rpAbs(s.Upah_Lembur)}</td><td class="p-3 text-right">${rpAbs(s.Bonus)}</td><td class="p-3 text-right">${rpAbs(s.Potongan)}</td><td class="p-3 text-right font-bold">${rpAbs(s.Total_Dibayar)}</td><td class="p-3 text-center whitespace-nowrap">${final ? '' : `<button type="button" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Bonus / potongan" data-id="${s.id}" onclick="ubahSlipAbs(this.dataset.id)"><i class="fas fa-edit"></i></button>`}<button type="button" class="bg-blue-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Cetak slip" data-id="${s.id}" onclick="cetakSlipAbs(this.dataset.id)"><i class="fas fa-print"></i></button></td></tr>`).join('') || kosongAbs(9, 'Tidak ada absensi di periode ini')}</tbody></table></div>
            ${slips.some(s => !+s.Gaji_Harian) ? '<p class="text-xs text-red-600 mt-2"><i class="fas fa-exclamation-triangle mr-1"></i>Ada tukang dengan gaji harian Rp 0. Isi lewat tombol “Tarif &amp; Jabatan Tukang”, lalu hitung ulang slip.</p>' : ''}` : '');
}
function ubahTglGajiAbs(mana) {
    const g = abs.g, v = nilaiAbs('g-' + mana); if (!v) return;
    g[mana] = v;
    if (mana === 'dari') g.sampai = tambahHariAbs(v, 6);
    if (mana === 'bayar') g.manual = true; else if (!g.manual) g.bayar = jumatSetelahAbs(g.sampai);
    renderGaji();
}
function pilihPeriodeAbs(el) { abs.g = { dari: el.dataset.d, sampai: el.dataset.s, bayar: el.dataset.b, manual: false }; renderGaji(); }
async function hitungSlipAbs() {
    const g = abs.g, r = await sbKlien().rpc('admin_buat_slip', { p_mulai: g.dari, p_selesai: g.sampai, p_bayar: g.bayar });
    if (r.error) return void alert('Gagal menghitung slip: ' + sbPesan(r.error));
    g.manual = false; renderGaji();
}
async function statusPeriodeAbs(id, status) {
    if (!confirm(status === 'final' ? 'Finalkan periode ini? Absensi dan lembur di periode ini akan terkunci.' : 'Buka kembali periode ini untuk diedit?')) return;
    const r = await sbKlien().rpc('admin_status_periode', { p_id: id, p_status: status });
    if (r.error) return void alert('Gagal: ' + sbPesan(r.error));
    renderGaji();
}
async function hapusPeriodeAbs(id) {
    if (!confirm('Hapus periode ini beserta slipnya? Data absensi dan lembur tidak terhapus.')) return;
    const r = await sbKlien().from('Periode_Gaji').delete().eq('id', id);
    if (r.error) return void alert('Gagal menghapus: ' + sbPesan(r.error));
    renderGaji();
}
// Kasbon tukang yang bisa dicicil dari slip ini: sisa (tanpa cicilan slip ini) > 0, atau sudah punya cicilan di slip ini.
// Mengembalikan null bila tabel kasbon belum dibuat (supabase-kasbon.sql belum dijalankan): form tampil seperti biasa.
async function kasbonUntukSlipAbs(s) {
    try {
        const k = await sbKlien().from('Kasbon_Tukang').select('id,Tanggal,Keterangan,Jumlah').eq('Tukang_ID', s.Tukang_ID).order('Tanggal').order('id');
        if (k.error) return null;
        const ids = (k.data || []).map(x => x.id); if (!ids.length) return [];
        const c = await sbKlien().from('Cicilan_Kasbon').select('Kasbon_ID,Slip_ID,Jumlah').in('Kasbon_ID', ids);
        if (c.error) return null;
        return (k.data || []).map(x => {
            const semua = (c.data || []).filter(y => y.Kasbon_ID === x.id), ini = semua.filter(y => String(y.Slip_ID) === String(s.id)).reduce((t, y) => t + +y.Jumlah, 0);
            return { id: x.id, Tanggal: x.Tanggal, Keterangan: x.Keterangan, Jumlah: +x.Jumlah, ini, sisa: +x.Jumlah - (semua.reduce((t, y) => t + +y.Jumlah, 0) - ini) };
        }).filter(x => x.sisa > 0 || x.ini > 0);
    } catch (e) { return null; }
}
function selaraskanPotonganKb() {   // potongan minimal sama dengan total cicilan kasbon
    const sum = Array.from(document.querySelectorAll('.kb-cic')).reduce((t, i) => t + (parseFloat(i.value) || 0), 0), pot = document.getElementById('abf-pot');
    if (pot && (parseFloat(pot.value) || 0) < sum) pot.value = sum;
}
async function ubahSlipAbs(id) {
    const s = abs.slip.slips.find(x => String(x.id) === String(id)); if (!s) return;
    showLoading('Memuat...'); const daftar = await kasbonUntukSlipAbs(s); hideLoading();
    const blokKasbon = daftar && daftar.length ? `<div class="mb-3 bg-amber-50 border border-amber-200 rounded p-3"><div class="text-sm font-semibold text-amber-900 mb-1"><i class="fas fa-hand-holding-usd mr-1"></i>Cicilan kasbon (termasuk dalam potongan)</div>${daftar.map(k => `<div class="flex items-center justify-between gap-2 mb-2 text-sm"><div class="min-w-0"><div class="truncate">${escAbs(k.Keterangan)}</div><div class="text-xs text-gray-500">${tglLengkapAbs(k.Tanggal)} · sisa ${rpAbs(k.sisa)}</div></div><input type="number" class="kb-cic border p-1.5 rounded w-28 text-sm text-right" min="0" max="${k.sisa}" step="1000" data-id="${k.id}" data-max="${k.sisa}" data-ket="${escAbs(k.Keterangan)}" value="${k.ini || ''}" placeholder="0" oninput="selaraskanPotonganKb()"></div>`).join('')}<div class="text-xs text-gray-500">Kosongkan bila bulan ini tidak dicicil.</div></div>` : '';
    bukaModalAbs({ judul: 'Bonus / Potongan — ' + s.Nama_Tukang,
        isi: labelAbs('Bonus (Rp)', `<input type="number" id="abf-bonus" min="0" step="1000" value="${s.Bonus}" class="${KELAS_INPUT_ABS}">`) + labelAbs('Potongan (Rp)', `<input type="number" id="abf-pot" min="0" step="1000" value="${s.Potongan}" class="${KELAS_INPUT_ABS}">`) + blokKasbon + labelAbs('Catatan (tampil di slip)', `<input type="text" id="abf-cat" value="${escAbs(s.Catatan)}" placeholder="contoh: kasbon" class="${KELAS_INPUT_ABS}">`),
        simpan: async () => {
            const b = parseFloat(nilaiAbs('abf-bonus')) || 0, p = parseFloat(nilaiAbs('abf-pot')) || 0;
            if (b < 0 || p < 0) throw new Error('Bonus dan potongan tidak boleh negatif');
            const cic = Array.from(document.querySelectorAll('.kb-cic')).map(i => ({ kasbon: +i.dataset.id, jumlah: Math.round(parseFloat(i.value) || 0), max: +i.dataset.max, ket: i.dataset.ket }));
            for (const c of cic) {
                if (c.jumlah < 0) throw new Error('Cicilan tidak boleh negatif');
                if (c.jumlah > c.max) throw new Error(`Cicilan "${c.ket}" melebihi sisa kasbon (${rpAbs(c.max)})`);
            }
            const total = cic.reduce((t, c) => t + c.jumlah, 0);
            if (total > p) throw new Error(`Total cicilan kasbon (${rpAbs(total)}) melebihi potongan (${rpAbs(p)}). Naikkan potongan.`);
            const par = { p_id: s.id, p_bonus: b, p_potongan: p, p_catatan: nilaiAbs('abf-cat').trim() };
            if (cic.length) par.p_cicilan = cic.map(c => ({ kasbon: c.kasbon, jumlah: c.jumlah }));
            const r = await sbKlien().rpc('admin_ubah_slip', par);
            if (r.error) throw new Error(sbPesan(r.error));
            renderGaji();
        } });
}
function bankSlipAbs(tid) {
    const t = tukangAbs(tid) || {}, v = x => x ? escAbs(x) : '<i>Belum diisi</i>';
    return `<div style="grid-column:1/-1;border-top:1px solid #ddd;padding-top:4px"><b>Pembayaran</b></div><div style="grid-column:1/-1">Nama bank: <b>${v(t.Bank_Nama)}</b></div><div style="grid-column:1/-1">Nomor rekening: <b>${v(t.Bank_Rekening)}</b></div><div style="grid-column:1/-1">Atas nama: <b>${v(t.Bank_Pemilik)}</b></div>`;
}
// Per tukang: total kasbon sebelum cicilan periode ini, cicilan di slip periode ini, dan sisa setelahnya (kasbon bertanggal s/d akhir periode, dikurangi cicilan di slip periode ini dan sebelumnya).
// null bila tabel kasbon belum dibuat (slip tampil tanpa baris Kasbon).
async function muatSisaKasbonAbs(per, slips) {
    try {
        const k = sbKlien(), tids = Array.from(new Set(slips.map(x => x.Tukang_ID)));
        const kr = await k.from('Kasbon_Tukang').select('id,Tukang_ID,Tanggal,Jumlah').in('Tukang_ID', tids); if (kr.error) return null;
        const kas = kr.data || [], hasil = {}; tids.forEach(t => { hasil[t] = { total: 0, cicilan: 0, sisa: 0 }; });
        if (!kas.length) return hasil;
        const cr = await k.from('Cicilan_Kasbon').select('Kasbon_ID,Slip_ID,Jumlah').in('Kasbon_ID', kas.map(x => x.id)); if (cr.error) return null;
        const cic = cr.data || [], sid = Array.from(new Set(cic.map(x => x.Slip_ID))), selesai = {};
        if (sid.length) {
            const sr = await k.from('Slip_Gaji').select('id,Periode_ID').in('id', sid); if (sr.error) return null;
            const pid = Array.from(new Set((sr.data || []).map(x => x.Periode_ID)));
            const pr = pid.length ? await k.from('Periode_Gaji').select('id,Tanggal_Selesai').in('id', pid) : { data: [] }; if (pr.error) return null;
            (sr.data || []).forEach(x => { const p = (pr.data || []).find(y => y.id === x.Periode_ID); if (p) selesai[x.id] = p.Tanggal_Selesai; });
        }
        const slipTukang = {}; slips.forEach(x => { slipTukang[x.id] = x.Tukang_ID; });
        const dihitung = c => selesai[c.Slip_ID] && selesai[c.Slip_ID] <= per.Tanggal_Selesai;   // cicilan sampai dengan slip ini
        kas.forEach(x => {
            const cc = cic.filter(c => c.Kasbon_ID === x.id && dihitung(c)); if (!(x.Tanggal <= per.Tanggal_Selesai || cc.length)) return;
            const h = hasil[x.Tukang_ID], ini = cc.filter(c => slipTukang[c.Slip_ID] === x.Tukang_ID).reduce((t, c) => t + +c.Jumlah, 0);   // cicilan di slip periode ini
            h.cicilan += ini; h.sisa += +x.Jumlah - cc.reduce((t, c) => t + +c.Jumlah, 0);
        });
        Object.keys(hasil).forEach(t => { hasil[t].total = hasil[t].sisa + hasil[t].cicilan; });   // total kasbon sebelum cicilan periode ini
        return hasil;
    } catch (e) { return null; }
}
// Baris di bawah Lembur: Total kasbon, Cicilan, Sisa Kasbon (+ Potongan lain bila potongan melebihi cicilan kasbon).
// Tanpa data kasbon (tabel belum dibuat): satu baris Potongan saja.
function bagianKasbonSlipAbs(s, c) {
    const bar = (l, v) => `<tr><td colspan="3">${l}</td><td class="n">${v}</td></tr>`, pot = +s.Potongan || 0, cat = s.Catatan && !+s.Bonus && pot ? ' (' + escAbs(s.Catatan) + ')' : '';
    if (!c.kasbon) return pot ? bar('Potongan' + cat, '- ' + rpAbs(pot)) : '';
    const k = c.kasbon[s.Tukang_ID] || { total: 0, cicilan: 0, sisa: 0 }, lain = Math.max(0, pot - k.cicilan);
    return bar('Total kasbon :', rpAbs(Math.max(0, k.total))) + bar('Cicilan' + (lain ? '' : cat) + ' :', (k.cicilan ? '- ' : '') + rpAbs(k.cicilan)) + bar('Sisa kasbon :', rpAbs(Math.max(0, k.sisa))) + (lain ? bar('Potongan lain' + cat + ' :', '- ' + rpAbs(lain)) : '');
}
function slipHtmlAbs(s, c) {
    const per = c.per, by = {};
    const itm = (t, pid) => { const kk = t + '|' + pid; return by[kk] = by[kk] || { t, p: namaProyekAbs(pid), k: '', l: 0, kl: '' }; };
    c.abs.filter(a => a.Tukang_ID === s.Tukang_ID).forEach(a => { itm(a.Tanggal, a.Project_ID).k = a.Kegiatan || ''; });
    c.lem.filter(l => l.Tukang_ID === s.Tukang_ID).forEach(l => { const x = itm(l.Tanggal, l.Project_ID); x.l += +l.Jam; x.kl = l.Kegiatan || ''; });
    const rinci = Object.keys(by).sort().map((kk, i) => { const x = by[kk]; return `<tr><td>${i + 1}</td><td>${tglPanjangAbs(x.t)}</td><td>${escAbs(x.p)}</td><td>${escAbs(x.k)}${x.kl ? `<br><i>Lembur: ${escAbs(x.kl)}</i>` : ''}</td><td class="n">${x.l ? jamAbs(x.l) + ' jam' : '-'}</td></tr>`; }).join('');
    return `<div class="slip">${kopAbs('SLIP GAJI', 'Periode ' + tglLengkapAbs(per.Tanggal_Mulai) + ' – ' + tglLengkapAbs(per.Tanggal_Selesai), true)}
      <div class="meta"><div>Nama: <b>${escAbs(s.Nama_Tukang)}</b></div><div>Tanggal bayar: <b>${tglLengkapAbs(per.Tanggal_Bayar)}</b></div><div>Jabatan: ${escAbs(s.Jabatan || '-')}</div><div>Jumlah hari kerja: ${s.Jumlah_Hari} hari</div>${bankSlipAbs(s.Tukang_ID)}</div>
      <table><thead><tr><th>Keterangan</th><th class="n">Jumlah</th><th class="n">Tarif</th><th class="n">Nilai</th></tr></thead><tbody>
      <tr><td>Gaji harian</td><td class="n">${s.Jumlah_Hari} hari</td><td class="n">${rpAbs(s.Gaji_Harian)}</td><td class="n">${rpAbs(s.Upah_Pokok)}</td></tr>
      <tr><td>Lembur</td><td class="n">${jamAbs(s.Jam_Lembur)} jam</td><td class="n">${rpAbs(s.Tarif_Lembur)}</td><td class="n">${rpAbs(s.Upah_Lembur)}</td></tr>
      ${+s.Bonus ? `<tr><td colspan="3">Bonus${s.Catatan ? ' (' + escAbs(s.Catatan) + ')' : ''}</td><td class="n">${rpAbs(s.Bonus)}</td></tr>` : ''}
      ${bagianKasbonSlipAbs(s, c)}
      <tr class="total"><td colspan="3">Total Diterima :</td><td class="n">${rpAbs(s.Total_Dibayar)}</td></tr></tbody></table>
      ${rinci ? `<p class="sub">Rincian kehadiran</p><table><thead><tr><th style="width:28px">No</th><th>Tanggal</th><th>Proyek</th><th>Kegiatan</th><th class="n">Lembur</th></tr></thead><tbody>${rinci}</tbody></table>` : ''}
      <div class="ttd"><div>Penerima<br><br><br><br>( ${escAbs(s.Nama_Tukang)} )</div><div>Admin<br><br><br><br>( ................ )</div></div></div>`;
}
function cetakSlipAbs(id) {
    const c = abs.slip; if (!c || !c.per) return;
    const daftar = id ? c.slips.filter(s => String(s.id) === String(id)) : c.slips; if (!daftar.length) return;
    cetakAbs(daftar.map(s => slipHtmlAbs(s, c)).join(''), false);
}
function cetakRekapGajiAbs() {
    const c = abs.slip; if (!c || !c.per) return; let tot = 0;
    cetakAbs(kopAbs('REKAP GAJI', 'Periode ' + tglLengkapAbs(c.per.Tanggal_Mulai) + ' – ' + tglLengkapAbs(c.per.Tanggal_Selesai) + ' · Dibayar ' + tglLengkapAbs(c.per.Tanggal_Bayar)) +
        `<table><thead><tr><th>No</th><th>Nama</th><th>Jabatan</th><th>Hari</th><th>Lembur (jam)</th><th>Upah pokok</th><th>Upah lembur</th><th>Bonus</th><th>Potongan</th><th>Total</th><th>TTD</th></tr></thead><tbody>${c.slips.map((s, i) => { tot += +s.Total_Dibayar; return `<tr><td>${i + 1}</td><td>${escAbs(s.Nama_Tukang)}</td><td>${escAbs(s.Jabatan)}</td><td>${s.Jumlah_Hari}</td><td>${jamAbs(s.Jam_Lembur)}</td><td class="n">${rpAbs(s.Upah_Pokok)}</td><td class="n">${rpAbs(s.Upah_Lembur)}</td><td class="n">${rpAbs(s.Bonus)}</td><td class="n">${rpAbs(s.Potongan)}</td><td class="n"><b>${rpAbs(s.Total_Dibayar)}</b></td><td style="width:70px"></td></tr>`; }).join('')}<tr><td colspan="9" class="n"><b>TOTAL</b></td><td class="n"><b>${rpAbs(tot)}</b></td><td></td></tr></tbody></table>`, true);
}
// Tarif & jabatan tukang (disimpan di Master_Tukang)
function aturTarifAbs() {
    const baris = abs.tukang.map(t => `<tr class="border-b" data-id="${escAbs(t.Tukang_ID)}"><td class="p-2 font-semibold whitespace-nowrap">${escAbs(t.Nama_Lengkap)}</td><td class="p-2"><input type="text" class="tf-jab border p-1.5 rounded w-36 text-sm" value="${escAbs(t.Jabatan)}" placeholder="Tukang Besi"></td><td class="p-2"><input type="number" class="tf-gaji border p-1.5 rounded w-28 text-sm" min="0" step="1000" value="${+t.Gaji_Harian}"></td><td class="p-2"><input type="number" class="tf-lembur border p-1.5 rounded w-24 text-sm" min="0" step="500" value="${+t.Tarif_Lembur}"></td><td class="p-2 text-center"><input type="checkbox" class="tf-aktif" ${t.Aktif_Absen ? 'checked' : ''}></td></tr>`).join('');
    bukaModalAbs({ judul: 'Tarif & Jabatan Tukang', lebar: '52rem', ok: 'Simpan Semua',
        isi: `<p class="text-xs text-gray-500 mb-2">Gaji dan tarif dipakai saat slip dihitung. Slip yang sudah dihitung baru berubah setelah “Hitung ulang”. Tukang yang tidak dicentang tidak bisa masuk lewat halaman absensi.</p><div class="overflow-x-auto"><table class="min-w-full text-sm"><thead><tr class="bg-gray-100 text-left"><th class="p-2">Nama</th><th class="p-2">Jabatan</th><th class="p-2">Gaji harian (Rp)</th><th class="p-2">Lembur / jam (Rp)</th><th class="p-2 text-center">Boleh absen</th></tr></thead><tbody id="tf-body">${baris || kosongAbs(5, 'Belum ada tukang. Tambahkan di Data Master &gt; PIC &gt; Tukang.')}</tbody></table></div>`,
        simpan: async () => {
            const ubah = [];
            document.querySelectorAll('#tf-body tr[data-id]').forEach(tr => {
                const t = tukangAbs(tr.dataset.id); if (!t) return;
                const v = { Jabatan: tr.querySelector('.tf-jab').value.trim(), Gaji_Harian: parseFloat(tr.querySelector('.tf-gaji').value) || 0, Tarif_Lembur: parseFloat(tr.querySelector('.tf-lembur').value) || 0, Aktif_Absen: tr.querySelector('.tf-aktif').checked };
                if (v.Gaji_Harian < 0 || v.Tarif_Lembur < 0) throw new Error('Gaji dan tarif tidak boleh negatif (' + t.Nama_Lengkap + ')');
                if (v.Jabatan !== (t.Jabatan || '') || v.Gaji_Harian !== +t.Gaji_Harian || v.Tarif_Lembur !== +t.Tarif_Lembur || v.Aktif_Absen !== !!t.Aktif_Absen) ubah.push([t.Tukang_ID, v]);
            });
            for (const [id, v] of ubah) { const r = await sbKlien().from('Master_Tukang').update(v).eq('Tukang_ID', id); if (r.error) throw new Error(sbPesan(r.error)); }
            renderGaji();
        } });
}

// =========================================================================
// LAPORAN ABSEN (grid per tukang per tanggal)
// =========================================================================
async function renderLaporanAbs() {
    if (!(await siapAbs())) return;
    if (!abs.f) abs.f = filterAwalAbs();
    const f = abs.f;
    document.getElementById('main-content').innerHTML = kepalaAbs('Laporan Absen', 'fa-clipboard-list', tombolAbs('Cetak laporan', 'cetakLaporanAbs()', 'gray', 'fa-print')) + '<p class="text-xs text-gray-500 mb-2">Rekap per tukang untuk rentang tanggal (maksimal 31 hari).</p>' + barFilterAbs('Laporan', false) + '<div id="abs-hasil"><div class="p-6 text-center text-gray-500">Memuat...</div></div>';
    const tanggal = []; for (let d = f.dari, n = 0; d <= f.sampai && n < 31; d = tambahHariAbs(d, 1), n++) tanggal.push(d);
    let a, l;
    try {
        const buat = (tabel, kol) => () => { let q = sbKlien().from(tabel).select(kol).gte('Tanggal', f.dari).lte('Tanggal', f.sampai).order('id'); if (f.tukang) q = q.eq('Tukang_ID', f.tukang); return q; };
        [a, l] = await Promise.all([ambilSemuaAbs(buat('Absensi_Tukang', 'id,Tukang_ID,Tanggal,Project_ID')), ambilSemuaAbs(buat('Lembur_Tukang', 'id,Tukang_ID,Tanggal,Jam'))]);
    } catch (e) { return void (document.getElementById('abs-hasil').innerHTML = `<div class="bg-red-50 text-red-700 p-3 rounded">${escAbs(sbPesan(e))}</div>`); }
    const cell = {}, lj = {};
    a.forEach(x => { const k = x.Tukang_ID + '|' + x.Tanggal; (cell[k] = cell[k] || []).push(namaProyekAbs(x.Project_ID)); });
    l.forEach(x => { const k = x.Tukang_ID + '|' + x.Tanggal; lj[k] = (lj[k] || 0) + +x.Jam; });
    const baris = abs.tukang.filter(t => !f.tukang || t.Tukang_ID === f.tukang).map(t => {
        let hari = 0, jam = 0;
        const tds = tanggal.map(d => { const k = t.Tukang_ID + '|' + d, c = cell[k], j = lj[k]; if (c) hari++; if (j) jam += j; return `<td class="c">${c ? escAbs(c.join(' / ')) : ''}${j ? `<br><i>lembur ${jamAbs(j)}j</i>` : ''}</td>`; }).join('');
        return { hari, jam, t, tds };
    }).filter(x => x.hari || x.jam || f.tukang);
    const ths = tanggal.map(d => `<th class="c">${HARI_ABS[parseAbs(d).getDay()]}<br>${tglPendekAbs(d)}</th>`).join('');
    const tabel = `<table><thead><tr><th>No</th><th>Tukang</th>${ths}<th>Hari</th><th>Lembur (jam)</th></tr></thead><tbody>${baris.map((x, i) => `<tr><td>${i + 1}</td><td><b>${escAbs(x.t.Nama_Lengkap)}</b><br>${escAbs(x.t.Jabatan)}</td>${x.tds}<td class="c"><b>${x.hari}</b></td><td class="c"><b>${jamAbs(x.jam)}</b></td></tr>`).join('') || `<tr><td colspan="${tanggal.length + 4}" class="c">Tidak ada data</td></tr>`}</tbody></table>`;
    abs.laporanHtml = kopAbs('LAPORAN ABSENSI', tglLengkapAbs(f.dari) + ' – ' + tglLengkapAbs(f.sampai)) + tabel + `<p class="catatan">Dicetak ${tglLengkapAbs(hariIniAbs())}. Gaji harian dihitung satu kali per tanggal masuk.</p>`;
    document.getElementById('abs-hasil').innerHTML = `<div class="bg-white rounded-lg shadow overflow-x-auto p-2 laporan-abs"><style>.laporan-abs table{border-collapse:collapse;font-size:12px}.laporan-abs th,.laporan-abs td{border:1px solid #d1d5db;padding:4px 8px;white-space:nowrap}.laporan-abs th{background:#1f2937;color:#fff}.laporan-abs .c{text-align:center}</style>${tabel}</div>`;
}
function cetakLaporanAbs() { if (abs.laporanHtml) cetakAbs(abs.laporanHtml, true); }

// =========================================================================
// REKAP PROYEK (berapa tukang dan upah per proyek pada rentang tanggal)
// =========================================================================
async function renderRekapAbs() {
    if (!(await siapAbs())) return;
    if (!abs.rk) { const h = hariIniAbs(); abs.rk = { dari: h.slice(0, 8) + '01', sampai: h, q: '', ran: false }; }
    const r = abs.rk;
    document.getElementById('main-content').innerHTML = kepalaAbs('Rekap Proyek', 'fa-chart-bar') + `<p class="text-xs text-gray-500 mb-2">Hitung berapa tukang dan berapa upah yang dihabiskan sebuah proyek pada rentang tanggal tertentu. Kosongkan nama proyek untuk melihat semua proyek.</p>
        <div class="bg-white p-3 rounded-lg shadow mb-3 flex flex-wrap gap-3 items-end text-sm"><div><label class="block text-xs text-gray-500 mb-1">Dari tanggal</label><input type="date" id="rk-dari" value="${r.dari}" class="border p-2 rounded"></div><div><label class="block text-xs text-gray-500 mb-1">Sampai tanggal</label><input type="date" id="rk-sampai" value="${r.sampai}" class="border p-2 rounded"></div>
        <div class="relative flex-1 min-w-[14rem]"><label class="block text-xs text-gray-500 mb-1">Cari proyek</label><input type="text" id="abf-pq" autocomplete="off" spellcheck="false" placeholder="Ketik nama proyek (kosong = semua)" value="${escAbs(r.q)}" oninput="cariProyekAbs(false)" onfocus="cariProyekAbs(false)" onblur="tutupProyekAbs()" onkeydown="if(event.key==='Enter'){tutupProyekAbs();hitungRekapAbs()}" class="${KELAS_INPUT_ABS}"><input type="hidden" id="abf-pid" value=""><div id="abf-psugg" class="hidden absolute left-0 right-0 bg-white border rounded shadow-lg z-10 max-h-64 overflow-auto"></div></div>
        ${tombolAbs('Hitung rekap', 'hitungRekapAbs()', 'indigo', 'fa-calculator')}</div><div id="abs-hasil"></div>`;
    if (r.ran) hitungRekapAbs();
}
async function hitungRekapAbs() {
    const r = abs.rk, box = document.getElementById('abs-hasil');
    r.dari = nilaiAbs('rk-dari') || r.dari; r.sampai = nilaiAbs('rk-sampai') || r.sampai; r.q = nilaiAbs('abf-pq'); r.ran = true;
    if (r.sampai < r.dari) return void (box.innerHTML = '<p class="bg-red-50 text-red-700 p-3 rounded">Tanggal sampai tidak boleh sebelum tanggal dari.</p>');
    box.innerHTML = '<div class="p-6 text-center text-gray-500">Menghitung...</div>';
    let a, l;
    try {
        const buat = (tabel, kol) => () => sbKlien().from(tabel).select(kol).gte('Tanggal', r.dari).lte('Tanggal', r.sampai).order('id');
        [a, l] = await Promise.all([ambilSemuaAbs(buat('Absensi_Tukang', 'id,Tukang_ID,Tanggal,Project_ID,Kegiatan')), ambilSemuaAbs(buat('Lembur_Tukang', 'id,Tukang_ID,Tanggal,Project_ID,Jam,Kegiatan'))]);
    } catch (e) { return void (box.innerHTML = `<div class="bg-red-50 text-red-700 p-3 rounded">${escAbs(sbPesan(e))}</div>`); }
    const q = r.q.trim().toLowerCase();
    // jika tukang bekerja di >1 proyek pada hari yang sama, gaji harian dibagi rata antar proyek
    const jml = {}; a.forEach(x => { (jml[x.Tukang_ID + '|' + x.Tanggal] = jml[x.Tukang_ID + '|' + x.Tanggal] || {})[x.Project_ID] = 1; });
    const P = {}, ent = (pid, tid) => { const p = P[pid] = P[pid] || {}; return p[tid] = p[tid] || { hari: 0, jam: 0 }; };
    a.forEach(x => { ent(x.Project_ID, x.Tukang_ID).hari += 1 / Object.keys(jml[x.Tukang_ID + '|' + x.Tanggal]).length; });
    l.forEach(x => { ent(x.Project_ID, x.Tukang_ID).jam += +x.Jam; });
    const R = {}, rr = (pid, tid, tgl) => { const m = R[pid] = R[pid] || {}, k = tgl + '|' + tid; return m[k] = m[k] || { tgl, tid, keg: '', jam: 0, kegL: '' }; };
    a.forEach(x => { rr(x.Project_ID, x.Tukang_ID, x.Tanggal).keg = x.Kegiatan || ''; });
    l.forEach(x => { const e = rr(x.Project_ID, x.Tukang_ID, x.Tanggal); e.jam += +x.Jam; e.kegL = x.Kegiatan || ''; });
    const cocok = abs.proyek.filter(p => !q || (labelProyekAbs(p) + ' ' + p.Project_ID).toLowerCase().includes(q));
    const ringkas = cocok.map(p => {
        const baris = Object.keys(P[p.Project_ID] || {}).map(tid => {
            const e = P[p.Project_ID][tid], t = tukangAbs(tid) || { Nama_Lengkap: '(dihapus)', Jabatan: '', Gaji_Harian: 0, Tarif_Lembur: 0 };
            const uh = Math.round(e.hari * t.Gaji_Harian), ul = Math.round(e.jam * t.Tarif_Lembur);
            return { t, hari: e.hari, jam: e.jam, uh, ul, total: uh + ul };
        }).sort((x, y) => x.t.Nama_Lengkap.localeCompare(y.t.Nama_Lengkap));
        const sum = baris.reduce((s, b) => { s.hari += b.hari; s.jam += b.jam; s.uh += b.uh; s.ul += b.ul; s.total += b.total; return s; }, { hari: 0, jam: 0, uh: 0, ul: 0, total: 0 });
        return { p, baris, n: baris.length, sum };
    }).filter(x => x.n > 0 || cocok.length === 1);
    const periode = tglLengkapAbs(r.dari) + ' – ' + tglLengkapAbs(r.sampai);
    const catatan = '<p class="text-xs text-gray-500 mt-2">Upah dihitung dari gaji harian dan tarif lembur tukang saat ini. Jika seorang tukang bekerja di 2 proyek pada hari yang sama, gaji harian dibagi rata. Bonus dan potongan tidak ikut dihitung.</p>';
    if (!cocok.length) { abs.rekapHtml = ''; return void (box.innerHTML = `<p class="bg-red-50 text-red-700 p-3 rounded">Proyek “${escAbs(r.q)}” tidak ditemukan.</p>`); }
    const stat = (nilai, teks) => `<div class="bg-white rounded-lg shadow p-3 min-w-[9rem]"><div class="text-xl font-bold">${nilai}</div><div class="text-xs text-gray-500">${teks}</div></div>`;
    const judulKartu = (teks, fn) => `<div class="flex justify-between items-center mb-3"><h3 class="font-bold text-gray-800">${teks} <span class="text-sm text-gray-500 font-normal">· ${periode}</span></h3>${tombolAbs('Cetak rekap', fn, 'gray', 'fa-print')}</div>`;
    if (cocok.length === 1 || (ringkas.length === 1 && q)) {
        const d = ringkas[0] || { p: cocok[0], baris: [], n: 0, sum: { hari: 0, jam: 0, uh: 0, ul: 0, total: 0 } };
        const tabel = (cetak) => `<table><thead><tr><th>No</th><th>Tukang</th><th>Jabatan</th><th class="n">Hari kerja</th><th class="n">Gaji harian</th><th class="n">Upah harian</th><th class="n">Jam lembur</th><th class="n">Tarif lembur</th><th class="n">Upah lembur</th><th class="n">Total</th></tr></thead><tbody>${d.baris.map((b, i) => `<tr><td>${i + 1}</td><td><b>${escAbs(b.t.Nama_Lengkap)}</b></td><td>${escAbs(b.t.Jabatan)}</td><td class="n">${hrAbs(b.hari)}</td><td class="n">${rpAbs(b.t.Gaji_Harian)}</td><td class="n">${rpAbs(b.uh)}</td><td class="n">${jamAbs(b.jam)}</td><td class="n">${rpAbs(b.t.Tarif_Lembur)}</td><td class="n">${rpAbs(b.ul)}</td><td class="n"><b>${rpAbs(b.total)}</b></td></tr>`).join('') || `<tr><td colspan="10" class="c">Tidak ada absensi pada rentang ini</td></tr>`}<tr class="total"><td colspan="3"><b>TOTAL</b></td><td class="n"><b>${hrAbs(d.sum.hari)}</b></td><td></td><td class="n"><b>${rpAbs(d.sum.uh)}</b></td><td class="n"><b>${jamAbs(d.sum.jam)}</b></td><td></td><td class="n"><b>${rpAbs(d.sum.ul)}</b></td><td class="n"><b>${rpAbs(d.sum.total)}</b></td></tr></tbody></table>`;
        const rows = Object.values(R[d.p.Project_ID] || {}).sort((x, y) => x.tgl < y.tgl ? -1 : x.tgl > y.tgl ? 1 : namaTukangAbs(x.tid).localeCompare(namaTukangAbs(y.tid)));
        const rincian = `<table><thead><tr><th style="width:34px">No</th><th>Tanggal</th><th>Tukang</th><th>Kegiatan</th><th class="n">Lembur</th></tr></thead><tbody>${rows.map((x, i) => `<tr><td>${i + 1}</td><td>${tglPanjangAbs(x.tgl)}</td><td><b>${escAbs(namaTukangAbs(x.tid))}</b></td><td>${escAbs(x.keg)}${x.kegL ? `<br><i>Lembur: ${escAbs(x.kegL)}</i>` : ''}</td><td class="n">${x.jam ? jamAbs(x.jam) + ' jam' : '-'}</td></tr>`).join('') || '<tr><td colspan="5" class="c">Tidak ada data</td></tr>'}</tbody></table>`;
        const nama = d.baris.map(b => escAbs(b.t.Nama_Lengkap)).join(', ');
        abs.rekapHtml = kopAbs('REKAP PROYEK', escAbs(labelProyekAbs(d.p)) + '<br>' + periode) + `<p style="margin-bottom:8px">Jumlah tukang: <b>${d.n} orang</b>${nama ? ' (' + nama + ')' : ''} · Total hari kerja: <b>${hrAbs(d.sum.hari)}</b> · Total upah: <b>${rpAbs(d.sum.total)}</b></p>${tabel()}<p class="sub">Rincian per tanggal</p>${rincian}`;
        box.innerHTML = judulKartu(escAbs(labelProyekAbs(d.p)), 'cetakRekapAbs()') + `<div class="flex gap-3 mb-3 flex-wrap">${stat(d.n + ' tukang', 'jumlah tukang')}${stat(hrAbs(d.sum.hari), 'total hari kerja')}${stat(jamAbs(d.sum.jam) + ' jam', 'total lembur')}${stat(rpAbs(d.sum.total), 'total upah semua tukang')}</div><p class="text-sm text-gray-600 mb-3">Dikerjakan oleh: <b>${nama || '-'}</b></p>
            <div class="rekap-abs bg-white rounded-lg shadow overflow-x-auto p-2 mb-4">${tabel()}</div>${catatan}<h3 class="font-bold text-gray-800 mt-4 mb-2">Rincian per tanggal</h3><div class="rekap-abs bg-white rounded-lg shadow overflow-x-auto p-2">${rincian}</div>${CSS_REKAP_ABS}`;
    } else {
        const tot = ringkas.reduce((s, b) => { s.n += b.n; s.hari += b.sum.hari; s.uh += b.sum.uh; s.ul += b.sum.ul; s.total += b.sum.total; return s; }, { n: 0, hari: 0, uh: 0, ul: 0, total: 0 });
        const tb = det => `<table><thead><tr><th>Proyek</th><th class="n">Jumlah tukang</th><th class="n">Hari kerja</th><th class="n">Upah harian</th><th class="n">Upah lembur</th><th class="n">Total upah</th>${det ? '<th></th>' : ''}</tr></thead><tbody>${ringkas.map(x => `<tr><td><b>${escAbs(labelProyekAbs(x.p))}</b></td><td class="n">${x.n}</td><td class="n">${hrAbs(x.sum.hari)}</td><td class="n">${rpAbs(x.sum.uh)}</td><td class="n">${rpAbs(x.sum.ul)}</td><td class="n"><b>${rpAbs(x.sum.total)}</b></td>${det ? `<td class="c"><button type="button" class="bg-blue-500 text-white px-2 py-1 rounded text-xs" data-id="${escAbs(x.p.Project_ID)}" onclick="detailRekapAbs(this.dataset.id)">Detail</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="${det ? 7 : 6}" class="c">Tidak ada absensi pada rentang ini</td></tr>`}<tr class="total"><td><b>TOTAL</b></td><td class="n"><b>${tot.n}</b></td><td class="n"><b>${hrAbs(tot.hari)}</b></td><td class="n"><b>${rpAbs(tot.uh)}</b></td><td class="n"><b>${rpAbs(tot.ul)}</b></td><td class="n"><b>${rpAbs(tot.total)}</b></td>${det ? '<td></td>' : ''}</tr></tbody></table>`;
        abs.rekapHtml = kopAbs('REKAP SEMUA PROYEK', periode) + tb(false);
        box.innerHTML = judulKartu('Semua proyek', 'cetakRekapAbs()') + `<p class="text-xs text-gray-500 mb-2">Jumlah tukang di baris TOTAL menjumlahkan tukang per proyek, jadi tukang yang bekerja di beberapa proyek terhitung di tiap proyek.</p><div class="rekap-abs bg-white rounded-lg shadow overflow-x-auto p-2">${tb(true)}</div>${catatan}${CSS_REKAP_ABS}`;
    }
}
const CSS_REKAP_ABS = '<style>.rekap-abs table{border-collapse:collapse;font-size:13px;width:100%}.rekap-abs th,.rekap-abs td{border-bottom:1px solid #e5e7eb;padding:8px 10px;text-align:left;white-space:nowrap}.rekap-abs th{background:#1f2937;color:#fff}.rekap-abs .n{text-align:right}.rekap-abs .c{text-align:center}.rekap-abs .total td{background:#f3f4f6}</style>';
function detailRekapAbs(id) { const p = proyekAbs(id); if (!p) return; document.getElementById('abf-pq').value = labelProyekAbs(p); hitungRekapAbs(); window.scrollTo(0, 0); }
function cetakRekapAbs() { if (abs.rekapHtml) cetakAbs(abs.rekapHtml, false); }

// =========================================================================
// KASBON  (supabase-kasbon.sql)
// Daftar kasbon tukang. Cicilan = potongan slip gaji yang dialokasikan ke kasbon (diisi di Slip Gaji > Bonus/Potongan).
// =========================================================================
let kb = { daftar: [], cicil: {}, cari: '' };
const sisaKb = k => (+k.Jumlah) - (kb.cicil[k.id] || 0);
const bukanTabelKb = e => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache|Could not find/i.test(String(e.message || '')));
async function renderKasbon() {
    if (!(await siapAbs())) return;
    document.getElementById('main-content').innerHTML = kepalaAbs('Kasbon', 'fa-hand-holding-usd', tombolAbs('Tambah Kasbon', 'bukaKasbonAbs()', 'green', 'fa-plus')) + '<div id="kb-hasil"><div class="p-6 text-center text-gray-500">Memuat...</div></div>';
    try {
        const [d, c] = await Promise.all([
            ambilSemuaAbs(() => sbKlien().from('Kasbon_Tukang').select('id,Tukang_ID,Tanggal,Keterangan,Jumlah').order('Tanggal', { ascending: false }).order('id', { ascending: false })),
            ambilSemuaAbs(() => sbKlien().from('Cicilan_Kasbon').select('id,Kasbon_ID,Jumlah').order('id'))]);
        kb.daftar = d; kb.cicil = {}; c.forEach(x => { kb.cicil[x.Kasbon_ID] = (kb.cicil[x.Kasbon_ID] || 0) + +x.Jumlah; });
    } catch (e) {
        return void (document.getElementById('kb-hasil').innerHTML = bukanTabelKb(e) ? '<div class="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded"><b>Tabel kasbon belum siap.</b> Jalankan file <code>supabase-kasbon.sql</code> di Supabase &gt; SQL Editor, lalu muat ulang halaman.</div>' : `<div class="bg-red-50 text-red-700 p-3 rounded">${escAbs(sbPesan(e))}</div>`);
    }
    kb.cari = '';
    const tot = kb.daftar.reduce((t, k) => t + +k.Jumlah, 0), sisa = kb.daftar.reduce((t, k) => t + sisaKb(k), 0), belum = kb.daftar.filter(k => sisaKb(k) > 0);
    const kartu = (v, j, w) => `<div class="bg-white rounded-lg shadow p-3 min-w-[10rem]"><div class="text-xl font-bold ${w || ''}">${v}</div><div class="text-xs text-gray-500">${j}</div></div>`;
    document.getElementById('kb-hasil').innerHTML = `<div class="flex flex-wrap gap-3 mb-3">${kartu(rpAbs(tot), 'total kasbon')}${kartu(rpAbs(tot - sisa), 'sudah dicicil')}${kartu(rpAbs(sisa), 'sisa kasbon', sisa > 0 ? 'text-red-600' : '')}${kartu(belum.length + ' kasbon', 'belum lunas (' + new Set(belum.map(k => k.Tukang_ID)).size + ' tukang)')}</div>
        <div class="bg-white p-3 rounded-lg shadow mb-3"><div class="relative max-w-md"><i class="fas fa-search absolute left-3 top-3 text-gray-400"></i><input type="text" id="kb-cari" oninput="cariKasbonAbs()" placeholder="Cari nama tukang / keterangan..." class="pl-10 border p-2 rounded w-full text-sm focus:outline-indigo-500"></div></div>
        <div id="kb-tabel"></div>`;
    renderTabelKasbon();
}
function cariKasbonAbs() { kb.cari = nilaiAbs('kb-cari').trim().toLowerCase(); renderTabelKasbon(); }
function renderTabelKasbon() {
    const q = kb.cari;
    const data = kb.daftar.filter(k => !q || (namaTukangAbs(k.Tukang_ID) + ' ' + k.Keterangan).toLowerCase().includes(q)).sort((a, b) => (sisaKb(a) > 0 ? 0 : 1) - (sisaKb(b) > 0 ? 0 : 1));   // belum lunas di atas; urutan tanggal tetap
    document.getElementById('kb-tabel').innerHTML = `<div class="bg-white rounded-lg shadow overflow-x-auto"><table class="min-w-full text-left border-collapse text-sm"><thead><tr class="bg-gray-800 text-white"><th class="p-3">Tanggal</th><th class="p-3">Tukang</th><th class="p-3">Keterangan</th><th class="p-3 text-right">Jumlah</th><th class="p-3 text-right">Cicilan</th><th class="p-3 text-right">Sisa</th><th class="p-3 text-center">Status</th><th class="p-3 text-center">Aksi</th></tr></thead><tbody>
        ${data.map(k => { const sisa = sisaKb(k), lunas = sisa <= 0; return `<tr class="border-b hover:bg-indigo-50"><td class="p-3 whitespace-nowrap">${tglLengkapAbs(k.Tanggal)}</td><td class="p-3 font-semibold">${escAbs(namaTukangAbs(k.Tukang_ID))}</td><td class="p-3 min-w-[12rem]">${escAbs(k.Keterangan)}</td><td class="p-3 text-right">${rpAbs(k.Jumlah)}</td><td class="p-3 text-right">${rpAbs(kb.cicil[k.id] || 0)}</td><td class="p-3 text-right font-bold ${lunas ? 'text-gray-400' : 'text-red-600'}">${rpAbs(sisa)}</td><td class="p-3 text-center">${lunas ? '<span class="inline-block bg-green-100 text-green-800 text-xs font-semibold px-2 py-0.5 rounded">Lunas</span>' : '<span class="inline-block bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-0.5 rounded">Belum lunas</span>'}</td><td class="p-3 text-center whitespace-nowrap"><button type="button" class="bg-indigo-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Riwayat cicilan" data-id="${k.id}" onclick="lihatKasbonAbs(this.dataset.id)"><i class="fas fa-eye"></i></button><button type="button" class="bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Edit" data-id="${k.id}" onclick="bukaKasbonAbs(this.dataset.id)"><i class="fas fa-edit"></i></button><button type="button" class="bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Hapus" data-id="${k.id}" onclick="hapusKasbonAbs(this.dataset.id)"><i class="fas fa-trash"></i></button></td></tr>`; }).join('') || kosongAbs(8, q ? 'Tidak ada kasbon yang cocok' : 'Belum ada kasbon')}</tbody></table></div>`;
}
// kolom tukang: dicari dengan mengetik (mengambil dari Master_Tukang)
const labelTukangKb = t => t ? t.Nama_Lengkap + (t.Jabatan ? ' — ' + t.Jabatan : '') : '';
function kolomTukangKb(selId, kunci) {
    const cur = tukangAbs(selId);
    return labelAbs('Tukang', `<div class="relative"><input type="text" id="abf-tkq" autocomplete="off" spellcheck="false" placeholder="Ketik untuk mencari tukang" value="${escAbs(labelTukangKb(cur))}" ${kunci ? 'disabled' : ''} oninput="cariTukangKb(true)" onfocus="this.select();cariTukangKb(false,true)" onblur="tutupTukangKb()" class="${KELAS_INPUT_ABS}${kunci ? ' bg-gray-100' : ''}"><input type="hidden" id="abf-tkid" value="${cur ? escAbs(cur.Tukang_ID) : ''}"><div id="abf-tksugg" class="hidden absolute z-10 left-0 right-0 bg-white border rounded shadow-lg max-h-56 overflow-y-auto"></div></div>`);
}
function cariTukangKb(ketik, semua) {
    const inp = document.getElementById('abf-tkq'), hid = document.getElementById('abf-tkid'), box = document.getElementById('abf-tksugg'); if (!inp || !box) return;
    const q = semua ? '' : inp.value.trim().toLowerCase();
    if (ketik) { const sama = abs.tukang.filter(t => labelTukangKb(t).toLowerCase() === q); hid.value = sama.length === 1 ? sama[0].Tukang_ID : ''; }
    const h = abs.tukang.filter(t => !q || (labelTukangKb(t) + ' ' + t.Tukang_ID).toLowerCase().includes(q)).slice(0, 30);
    box.innerHTML = h.length ? h.map(t => `<button type="button" data-id="${escAbs(t.Tukang_ID)}" onmousedown="pilihTukangKb(this.dataset.id)" class="block w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 border-b">${escAbs(labelTukangKb(t))}${t.Aktif_Absen ? '' : ' <span class="text-xs text-gray-400">(nonaktif)</span>'}</button>`).join('') : '<div class="px-3 py-2 text-sm text-gray-500">Tukang tidak ditemukan</div>';
    box.classList.remove('hidden');
}
function pilihTukangKb(id) { const t = tukangAbs(id); if (!t) return; document.getElementById('abf-tkq').value = labelTukangKb(t); document.getElementById('abf-tkid').value = id; tutupTukangKb(); }
function tutupTukangKb() { const b = document.getElementById('abf-tksugg'); if (b) b.classList.add('hidden'); }

function bukaKasbonAbs(id) {
    const x = id ? kb.daftar.find(k => String(k.id) === String(id)) : null; if (id && !x) return;
    const dicicil = x ? (kb.cicil[x.id] || 0) : 0;
    bukaModalAbs({ judul: x ? 'Edit Kasbon' : 'Tambah Kasbon', ok: x ? 'Simpan Perubahan' : 'Simpan',
        isi: kolomTukangKb(x ? x.Tukang_ID : '', dicicil > 0) + (dicicil > 0 ? '<p class="text-xs text-gray-500 -mt-2 mb-3">Tukang tidak bisa diganti karena kasbon ini sudah dicicil.</p>' : '') +
            labelAbs('Tanggal', `<input type="date" id="abf-tgl" value="${x ? x.Tanggal : hariIniAbs()}" class="${KELAS_INPUT_ABS}">`) +
            labelAbs('Keterangan kasbon', `<input type="text" id="abf-ket" maxlength="200" value="${escAbs(x ? x.Keterangan : '')}" placeholder="contoh: Kasbon untuk biaya sekolah anak" class="${KELAS_INPUT_ABS}">`) +
            labelAbs('Jumlah kasbon (Rp)', `<input type="number" id="abf-jml" min="1" step="1000" value="${x ? +x.Jumlah : ''}" class="${KELAS_INPUT_ABS}">`) +
            (dicicil > 0 ? `<p class="text-xs text-gray-500">Sudah dicicil ${rpAbs(dicicil)}; jumlah kasbon tidak boleh lebih kecil dari itu.</p>` : '<p class="text-xs text-gray-500">Cicilan diisi di menu Slip Gaji (Bonus / Potongan) setiap periode gaji.</p>'),
        simpan: async () => {
            const v = { Tukang_ID: nilaiAbs('abf-tkid'), Tanggal: nilaiAbs('abf-tgl'), Keterangan: nilaiAbs('abf-ket').trim(), Jumlah: Math.round(parseFloat(nilaiAbs('abf-jml')) || 0) };
            if (!v.Tukang_ID) throw new Error('Pilih tukang dari daftar yang muncul saat mengetik');
            if (!v.Tanggal) throw new Error('Tanggal harus diisi');
            if (v.Keterangan.length < 3) throw new Error('Keterangan kasbon harus diisi');
            if (!(v.Jumlah > 0)) throw new Error('Jumlah kasbon harus lebih dari 0');
            if (x && v.Jumlah < dicicil) throw new Error(`Jumlah kasbon tidak boleh lebih kecil dari cicilan yang sudah dibayar (${rpAbs(dicicil)})`);
            const k = sbKlien().from('Kasbon_Tukang'), r = x ? await k.update(v).eq('id', x.id) : await k.insert(v);
            if (r.error) throw new Error(sbPesan(r.error));
            renderKasbon();
        } });
}
async function hapusKasbonAbs(id) {
    const x = kb.daftar.find(k => String(k.id) === String(id)); if (!x) return;
    if (kb.cicil[x.id] > 0) return void alert(`Kasbon "${x.Keterangan}" sudah punya cicilan (${rpAbs(kb.cicil[x.id])}) di slip gaji, jadi tidak bisa dihapus.\nKosongkan dulu cicilannya di menu Slip Gaji (Bonus / Potongan).`);
    if (!confirm(`Hapus kasbon ${namaTukangAbs(x.Tukang_ID)} sebesar ${rpAbs(x.Jumlah)} (${x.Keterangan})?`)) return;
    const r = await sbKlien().from('Kasbon_Tukang').delete().eq('id', x.id);
    if (r.error) return void alert('Gagal menghapus: ' + sbPesan(r.error));
    renderKasbon();
}
// Ikon mata: riwayat cicilan satu kasbon (dari slip gaji periode mana saja)
async function lihatKasbonAbs(id) {
    const x = kb.daftar.find(k => String(k.id) === String(id)); if (!x) return;
    showLoading('Memuat riwayat cicilan...');
    let baris = [];
    try {
        const c = await sbKlien().from('Cicilan_Kasbon').select('Slip_ID,Jumlah').eq('Kasbon_ID', x.id); if (c.error) throw c.error;
        const sl = (c.data || []).length ? await sbKlien().from('Slip_Gaji').select('id,Periode_ID').in('id', c.data.map(y => y.Slip_ID)) : { data: [] }; if (sl.error) throw sl.error;
        const pr = (sl.data || []).length ? await sbKlien().from('Periode_Gaji').select('id,Tanggal_Mulai,Tanggal_Selesai,Tanggal_Bayar').in('id', sl.data.map(y => y.Periode_ID)) : { data: [] }; if (pr.error) throw pr.error;
        baris = (c.data || []).map(y => { const s = (sl.data || []).find(z => z.id === y.Slip_ID) || {}, p = (pr.data || []).find(z => z.id === s.Periode_ID) || {}; return { jml: +y.Jumlah, p }; }).sort((a, b) => String(a.p.Tanggal_Bayar || '').localeCompare(String(b.p.Tanggal_Bayar || '')));
    } catch (e) { hideLoading(); return void alert('Gagal memuat: ' + sbPesan(e)); }
    hideLoading();
    const sisa = sisaKb(x);
    bukaModalAbs({ judul: 'Riwayat Cicilan — ' + namaTukangAbs(x.Tukang_ID), ok: 'Tutup', lebar: '34rem',
        isi: `<div class="bg-gray-50 border rounded p-3 text-sm mb-3"><div class="font-semibold">${escAbs(x.Keterangan)}</div><div class="text-xs text-gray-500 mb-2">${tglLengkapAbs(x.Tanggal)}</div><div class="grid grid-cols-3 gap-2 text-center"><div><div class="text-xs text-gray-500">Kasbon</div><div class="font-bold">${rpAbs(x.Jumlah)}</div></div><div><div class="text-xs text-gray-500">Dicicil</div><div class="font-bold">${rpAbs(kb.cicil[x.id] || 0)}</div></div><div><div class="text-xs text-gray-500">Sisa</div><div class="font-bold ${sisa > 0 ? 'text-red-600' : 'text-green-600'}">${rpAbs(sisa)}</div></div></div></div>
            <table class="min-w-full text-sm"><thead><tr class="bg-gray-100"><th class="p-2 text-left">Periode gaji</th><th class="p-2 text-left">Dibayar</th><th class="p-2 text-right">Cicilan</th></tr></thead><tbody>${baris.map(b => `<tr class="border-t"><td class="p-2">${b.p.Tanggal_Mulai ? tglPendekAbs(b.p.Tanggal_Mulai) + ' – ' + tglLengkapAbs(b.p.Tanggal_Selesai) : '-'}</td><td class="p-2">${b.p.Tanggal_Bayar ? tglLengkapAbs(b.p.Tanggal_Bayar) : '-'}</td><td class="p-2 text-right font-semibold">${rpAbs(b.jml)}</td></tr>`).join('') || kosongAbs(3, 'Belum ada cicilan')}</tbody></table>`,
        simpan: async () => {} });
}
