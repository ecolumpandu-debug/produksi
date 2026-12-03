// =========================================================================
// MENU DATA PROJECT > SPK (Surat Perintah Kerja Jasa Borongan)
// Satu project = satu SPK. Nomor otomatis (fungsi SQL buat_spk) dan disimpan di tabel Data_SPK.
// Isi surat: data project (Data_Project), PIC Pemborong (Master_PIC) dan tabel Jasa Borongan dari RAP Awal (selalu terbaru).
// Penandatangan: PIC Pemborong (Pihak Kedua) dan Kepala Produksi (Pihak Pertama).
// =========================================================================
const KEPALA_PRODUKSI_SPK = { nama: 'Endo Suryadi', jabatan: 'Kepala Produksi' };
const PERUSAHAAN_SPK = 'PT. Ecolum Pandu Aluvia';
let spkProject = [], spkRap = [], spkPic = [], spkData = [], spkCari = '';
const escSpk = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rpSpk = n => 'Rp ' + (Number(n) || 0).toLocaleString('id-ID');
const bolehBuatSpk = () => ['administrator', 'kepala produksi'].includes(String((document.getElementById('user-role') || {}).textContent || '').trim().toLowerCase());
const adminSpk = () => String((document.getElementById('user-role') || {}).textContent || '').trim().toLowerCase() === 'administrator';
const BULAN_SPK = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tanggalSpk(v) { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${parseInt(m[3], 10)} ${BULAN_SPK[parseInt(m[2], 10) - 1]} ${m[1]}` : ''; }

// Jasa Borongan sebuah project dari RAP Awal. Baris jasa tanpa jenis (data lama) dianggap Borongan.
const jasaBoronganSpk = pId => spkRap.filter(r => r.Project_ID === pId && r.Kategori === 'Jasa' && (!r.Jenis_Jasa || r.Jenis_Jasa === 'Jasa Borongan'));
const picSpk = id => spkPic.find(p => p.PIC_ID === id) || null;
const spkDari = pId => spkData.find(s => s.Project_ID === pId) || null;
// Alasan project belum bisa dibuatkan SPK ('' = siap).
function alasanBelumSpk(p) {
    const pic = p.PIC_ID ? picSpk(p.PIC_ID) : null;
    if (!pic) return 'Belum ada PIC Pemborong';
    if (pic.Kategori !== 'PIC Borongan') return 'PIC bukan PIC Borongan';
    if (!jasaBoronganSpk(p.Project_ID).length) return 'RAP Awal belum berisi Jasa Borongan';
    return '';
}

async function renderSpk() {
    showLoading('Memuat data SPK...');
    const main = document.getElementById('main-content');
    try {
        const [prj, rap, pic, spk] = await Promise.all([
            sbBacaSheet('Data_Project'), sbBacaSheet('Data_RAP_Awal'),
            Promise.resolve(sbKlien().from('Master_PIC').select('*')).then(x => x, e => ({ error: e })),
            Promise.resolve(sbKlien().from('Data_SPK').select('*').order('Urutan', { ascending: true })).then(x => x, e => ({ error: e }))]);
        hideLoading();
        if (!prj.success || !rap.success) { main.innerHTML = `<div class="bg-red-50 border border-red-300 text-red-800 p-4 rounded">Gagal memuat data: ${escSpk(prj.message || rap.message)}</div>`; return; }
        if (pic.error || spk.error) { main.innerHTML = `<div class="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded"><b>Tabel SPK belum siap.</b> Jalankan file <code>supabase-spk.sql</code> di Supabase SQL Editor satu kali, lalu muat ulang menu ini.</div>`; return; }
        spkProject = prj.data; spkRap = rap.data; spkPic = pic.data || []; spkData = spk.data || []; spkCari = '';
    } catch (e) { hideLoading(); main.innerHTML = `<div class="bg-red-50 border border-red-300 text-red-800 p-4 rounded">Gagal memuat data: ${escSpk(e.message || e)}</div>`; return; }
    gambarDaftarSpk();
}

function gambarDaftarSpk() {
    document.getElementById('main-content').innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h3 class="text-lg font-bold text-gray-800"><i class="fas fa-file-signature text-indigo-500 mr-2"></i>Surat Perintah Kerja (SPK) Jasa Borongan</h3><p class="text-xs text-gray-500">Satu SPK per project. Bisa dibuat setelah project punya PIC Pemborong dan RAP Awal berisi Jasa Borongan.</p></div><div class="relative"><i class="fas fa-search absolute left-3 top-2.5 text-gray-400"></i><input type="text" id="spk-cari" value="${escSpk(spkCari)}" onkeyup="cariSpk()" placeholder="Cari klien / project / PIC / nomor..." class="pl-10 border p-2 rounded w-72 text-sm focus:outline-indigo-500"></div></div>
    <div class="overflow-x-auto"><table class="w-full text-sm border-collapse bg-white"><thead><tr class="bg-gray-800 text-white"><th class="p-2 border text-left">Klien / Project</th><th class="p-2 border text-left">PIC Pemborong</th><th class="p-2 border text-right">Jasa Borongan (RAP Awal)</th><th class="p-2 border text-left">Nomor SPK</th><th class="p-2 border text-center w-40">Aksi</th></tr></thead><tbody id="spk-tbody"></tbody></table></div>`;
    isiTabelSpk();
}
function cariSpk() { spkCari = document.getElementById('spk-cari').value; isiTabelSpk(); }
function isiTabelSpk() {
    const tb = document.getElementById('spk-tbody'); if (!tb) return;
    const kw = spkCari.trim().toLowerCase(), boleh = bolehBuatSpk();
    const baris = spkProject.map(p => ({ p, pic: p.PIC_ID ? picSpk(p.PIC_ID) : null, spk: spkDari(p.Project_ID) })).filter(x => !kw ||
        [x.p.Nama_PIC_Klien, x.p.Nama_Project, x.pic && x.pic.Nama_PIC, x.spk && x.spk.Nomor_SPK].some(v => String(v || '').toLowerCase().includes(kw)));
    tb.innerHTML = baris.length ? baris.map(({ p, pic, spk }) => {
        const jasa = jasaBoronganSpk(p.Project_ID), total = jasa.reduce((t, r) => t + (parseFloat(r.Total_Harga) || 0), 0), alasan = alasanBelumSpk(p);
        const aksi = spk ? `<button type="button" class="btn-lihat-spk bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1 rounded text-xs font-bold" onclick="bukaSpk('${escSpk(p.Project_ID)}')"><i class="fas fa-eye mr-1"></i>Lihat SPK</button>`
            : (alasan ? `<span class="text-xs text-amber-700">${escSpk(alasan)}</span>` : (boleh ? `<button type="button" class="btn-buat-spk bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs font-bold" onclick="buatSpk('${escSpk(p.Project_ID)}')"><i class="fas fa-plus mr-1"></i>Buat SPK</button>` : '<span class="text-xs text-gray-500">Siap dibuat</span>'));
        return `<tr class="border-b hover:bg-gray-50"><td class="p-2 border"><div class="font-semibold">${escSpk(p.Nama_PIC_Klien)}</div><div class="text-xs text-gray-500">${escSpk(p.Nama_Project)}</div></td><td class="p-2 border">${pic ? escSpk(pic.Nama_PIC) : '<span class="text-gray-400">-</span>'}</td><td class="p-2 border text-right">${jasa.length ? `${jasa.length} item &middot; <b>${rpSpk(total)}</b>` : '<span class="text-gray-400">-</span>'}</td><td class="p-2 border">${spk ? `<b>${escSpk(spk.Nomor_SPK)}</b><div class="text-xs text-gray-500">${escSpk(tanggalSpk(spk.Tanggal))}</div>` : '<span class="text-gray-400">Belum dibuat</span>'}</td><td class="p-2 border text-center">${aksi}</td></tr>`;
    }).join('') : `<tr><td colspan="5" class="p-4 border text-center text-gray-500">${kw ? 'Tidak ada project yang cocok.' : 'Belum ada project.'}</td></tr>`;
}

async function buatSpk(pId) {
    const p = spkProject.find(x => x.Project_ID === pId); if (!p) return;
    const alasan = alasanBelumSpk(p); if (alasan) return alert(alasan + '.');
    if (!confirm(`Buat SPK untuk project "${p.Nama_Project}" (${p.Nama_PIC_Klien})?\n\nNomor SPK dibuat otomatis dan tidak bisa diubah. Satu project hanya punya satu SPK.`)) return;
    showLoading('Membuat SPK...');
    let hasil; const el = document.getElementById('user-name');
    try { hasil = await sbKlien().rpc('buat_spk', { p_project: pId, p_oleh: el ? el.textContent.trim() : '' }); } catch (e) { hasil = { error: e }; }
    hideLoading();
    if (hasil.error) return alert('Gagal membuat SPK: ' + (hasil.error.message || hasil.error));
    spkData.push(hasil.data); bukaSpk(pId);
}

// Surat Perintah Kerja (A4). Data dibaca dari state yang dimuat renderSpk().
function bukaSpk(pId) {
    const p = spkProject.find(x => x.Project_ID === pId), spk = spkDari(pId); if (!p || !spk) return alert('SPK tidak ditemukan. Muat ulang menu ini.');
    pasangGayaSpk();
    const pic = p.PIC_ID ? picSpk(p.PIC_ID) : null, jasa = jasaBoronganSpk(pId), total = jasa.reduce((t, r) => t + (parseFloat(r.Total_Harga) || 0), 0);
    const baris = (a, b) => `<div class="spk-baris"><span class="spk-label">${a}</span><span class="spk-titik">:</span><span class="spk-isi">${b || '-'}</span></div>`;
    const tglProject = [p.Tanggal_Mulai, p.Tanggal_Target].filter(Boolean).map(tanggalSpk).join(' s.d. ');
    document.getElementById('main-content').innerHTML = `<div class="flex justify-between items-center mb-4 no-print"><button type="button" onclick="renderSpk()" class="bg-gray-500 text-white px-4 py-2 rounded"><i class="fas fa-arrow-left mr-2"></i>Kembali</button><div class="flex gap-2">${adminSpk() ? `<button type="button" id="btn-hapus-spk" onclick="hapusSpk('${escSpk(pId)}')" class="bg-red-100 text-red-700 hover:bg-red-200 px-4 py-2 rounded"><i class="fas fa-trash mr-2"></i>Hapus SPK</button>` : ''}<button type="button" onclick="window.print()" class="bg-green-600 text-white px-4 py-2 rounded"><i class="fas fa-print mr-2"></i>Cetak</button></div></div>
    <div class="print-area spk-kertas bg-white shadow-lg mx-auto">
      <div class="text-center border-b-2 border-gray-800 pb-3 mb-4"><div class="text-sm font-semibold tracking-wide">${escSpk(PERUSAHAAN_SPK)}</div><h2 class="text-xl font-bold uppercase tracking-wider mt-1">Surat Perintah Kerja</h2><div class="text-sm mt-1">Nomor: <b id="spk-nomor">${escSpk(spk.Nomor_SPK)}</b></div><div class="text-xs text-gray-600">Tanggal: ${escSpk(tanggalSpk(spk.Tanggal))}</div></div>
      <p class="text-sm mb-3">Yang bertanda tangan di bawah ini:</p>
      <div class="spk-blok"><div class="font-bold text-sm mb-1">Pihak Pertama (Pemberi Perintah)</div>${baris('Nama', escSpk(KEPALA_PRODUKSI_SPK.nama))}${baris('Jabatan', escSpk(KEPALA_PRODUKSI_SPK.jabatan))}${baris('Perusahaan', escSpk(PERUSAHAAN_SPK))}</div>
      <div class="spk-blok"><div class="font-bold text-sm mb-1">Pihak Kedua (Pelaksana / PIC Pemborong)</div>${baris('Nama', pic ? escSpk(pic.Nama_PIC) : '')}${baris('Kategori', pic ? 'PIC Pemborong' : '')}${baris('No. HP', pic ? escSpk(pic.No_HP) : '')}${baris('Alamat', pic ? escSpk(pic.Alamat) : '')}</div>
      <p class="text-sm mb-2">Dengan ini Pihak Pertama memerintahkan Pihak Kedua untuk melaksanakan pekerjaan jasa borongan pada project berikut:</p>
      <div class="spk-blok">${baris('Klien', escSpk(p.Nama_PIC_Klien))}${baris('Nama Project', escSpk(p.Nama_Project))}${baris('Alamat Project', escSpk(p.Alamat_Project))}${baris('ID Project', escSpk(p.Project_ID))}${tglProject ? baris('Periode', escSpk(tglProject)) : ''}</div>
      <div class="font-bold text-sm mb-1">Rincian Pekerjaan Jasa Borongan</div>
      <table class="w-full text-sm border-collapse mb-4"><thead><tr class="bg-gray-100"><th class="p-2 border w-10">No</th><th class="p-2 border text-left">Uraian Pekerjaan</th><th class="p-2 border">Qty</th><th class="p-2 border">Satuan</th><th class="p-2 border text-right">Harga Satuan</th><th class="p-2 border text-right">Total</th></tr></thead><tbody id="spk-jasa">${jasa.map((r, i) => `<tr><td class="p-2 border text-center">${i + 1}</td><td class="p-2 border">${escSpk(r.Nama_Item)}</td><td class="p-2 border text-center">${escSpk(r.Qty)}</td><td class="p-2 border text-center">${escSpk(r.Satuan)}</td><td class="p-2 border text-right">${rpSpk(parseFloat(r.Harga_Satuan))}</td><td class="p-2 border text-right">${rpSpk(parseFloat(r.Total_Harga))}</td></tr>`).join('') || '<tr><td colspan="6" class="p-3 border text-center text-gray-500">RAP Awal tidak lagi berisi Jasa Borongan untuk project ini.</td></tr>'}<tr class="font-bold bg-gray-50"><td colspan="5" class="p-2 border text-right">Total Jasa Borongan</td><td class="p-2 border text-right" id="spk-total">${rpSpk(total)}</td></tr></tbody></table>
      <div class="spk-penutup"><p class="text-sm mb-4">Demikian Surat Perintah Kerja ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.</p>
      <div class="spk-ttd grid grid-cols-2 gap-8 text-sm"><div class="text-center"><p class="font-semibold">Pihak Kedua</p><p class="text-xs text-gray-600">PIC Pemborong</p><div class="h-20"></div><p class="font-bold underline" id="spk-ttd-pic">${pic ? escSpk(pic.Nama_PIC) : '..............................'}</p></div><div class="text-center"><p class="font-semibold">Pihak Pertama</p><p class="text-xs text-gray-600">${escSpk(KEPALA_PRODUKSI_SPK.jabatan)}</p><div class="h-20"></div><p class="font-bold underline" id="spk-ttd-kp">${escSpk(KEPALA_PRODUKSI_SPK.nama)}</p></div></div></div>
    </div>`;
}
async function hapusSpk(pId) {
    const spk = spkDari(pId); if (!spk) return;
    if (!confirm(`Hapus SPK ${spk.Nomor_SPK}?\n\nProject ini bisa dibuatkan SPK baru dengan nomor baru. Hanya gunakan bila SPK dibuat salah.`)) return;
    showLoading('Menghapus SPK...');
    let hasil; try { hasil = await sbKlien().from('Data_SPK').delete().eq('Project_ID', pId).select(); } catch (e) { hasil = { error: e }; }
    hideLoading();
    if (hasil.error) return alert('Gagal menghapus SPK: ' + (hasil.error.message || hasil.error));
    if (!(hasil.data || []).length) return alert('SPK tidak terhapus. Hanya Administrator yang boleh menghapus SPK.');
    spkData = spkData.filter(s => s.Project_ID !== pId); gambarDaftarSpk();
}
// Ukuran kertas A4 dan tampilan surat (layar: lebar kertas; cetak: mengikuti halaman).
function pasangGayaSpk() {
    if (document.getElementById('gaya-spk')) return;
    const st = document.createElement('style'); st.id = 'gaya-spk';
    st.textContent = `.spk-kertas{max-width:210mm;padding:15mm;box-sizing:border-box}.spk-blok{margin-bottom:12px;font-size:14px}.spk-baris{display:flex;gap:6px;line-height:1.6}.spk-label{width:120px;flex:none}.spk-titik{flex:none}.spk-isi{flex:1}
@media print{@page{size:A4;margin:15mm}.spk-kertas{max-width:none!important;padding:0!important}.spk-penutup,.spk-ttd,.spk-blok{break-inside:avoid;page-break-inside:avoid}.spk-blok{margin-bottom:8px;font-size:12px}.spk-baris{line-height:1.45}.spk-kertas{font-size:12px}}`;
    document.head.appendChild(st);
}
