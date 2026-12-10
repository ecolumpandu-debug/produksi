// =========================================================================
// MENU DATA MASTER > PIC  (tiga daftar: PIC, Tukang, Vendor)
//   Master_Tukang / Master_Vendor : data orang (pribadi, kontak darurat, rekening, foto). Data lengkap hanya untuk Administrator & Kepala Produksi.
//   Master_PIC                    : tim = Kepala Tukang + Kenek 1-3 (dipilih dari Tukang). Nama PIC = nama Kepala Tukang (diisi otomatis oleh database).
//   Tukang_Ringkas / Vendor_Ringkas: daftar ringkas (nama, HP, alamat domisili) yang boleh dilihat semua pengguna login.
// Foto disimpan di bucket privat "foto-pic" (Supabase Storage), dibuka lewat tautan sementara.
// Diakses langsung lewat sbKlien().
// =========================================================================
const KATEGORI_PIC = [
    { nama: 'PIC',    ikon: 'fa-users',        warna: 'teal',   satuan: 'tim' },
    { nama: 'Tukang', ikon: 'fa-hard-hat',     warna: 'indigo', satuan: 'orang', tabel: 'Master_Tukang', ringkas: 'Tukang_Ringkas', pk: 'Tukang_ID', awalan: 'TKG-' },
    { nama: 'Vendor', ikon: 'fa-truck',        warna: 'orange', satuan: 'vendor', tabel: 'Master_Vendor', ringkas: 'Vendor_Ringkas', pk: 'Vendor_ID', awalan: 'VND-' }
];
const BUCKET_FOTO_PIC = 'foto-pic';
let rawPic = [], rawTukang = [], rawVendor = [], kategoriPicAktif = 'PIC', kataCariPic = '', fotoPic = {};
const escPic = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bolehUbahPic = () => ['administrator', 'kepala produksi'].includes(String((document.getElementById('user-role') || {}).textContent || '').trim().toLowerCase());
const tutupModalPic = id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; };
const katPic = nama => KATEGORI_PIC.find(k => k.nama === nama);
const dataOrangPic = nama => nama === 'Tukang' ? rawTukang : rawVendor;
const tglIndoPic = v => { const s = String(v || '').split('T')[0]; return s ? s.split('-').reverse().join('-') : ''; };

async function renderPic() {
    showLoading('Memuat data PIC...');
    const ubah = bolehUbahPic(), baca = async (tabel, urut) => { try { return await sbKlien().from(tabel).select('*').order(urut, { ascending: true }); } catch (e) { return { error: e }; } };
    const [hPic, hTukang, hVendor] = await Promise.all([
        baca('Master_PIC', 'PIC_ID'), baca(ubah ? 'Master_Tukang' : 'Tukang_Ringkas', 'Tukang_ID'), baca(ubah ? 'Master_Vendor' : 'Vendor_Ringkas', 'Vendor_ID')]);
    hideLoading();
    const gagal = hPic.error || hTukang.error || hVendor.error;
    if (gagal || (hPic.data && hPic.data.length && !('Kepala_ID' in hPic.data[0]))) {
        document.getElementById('main-content').innerHTML = `<div class="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded"><b>Tabel PIC / Tukang / Vendor belum siap.</b> Jalankan file <code>supabase-tukang-vendor-pic.sql</code> di Supabase &gt; SQL Editor, lalu buka menu ini lagi.<div class="text-xs mt-2 text-yellow-600">${escPic(gagal ? sbPesan(gagal) : 'Kolom Kepala_ID belum ada di Master_PIC.')}</div></div>`;
        return;
    }
    rawPic = hPic.data || []; rawTukang = hTukang.data || []; rawVendor = hVendor.data || []; kataCariPic = '';
    if (!katPic(kategoriPicAktif)) kategoriPicAktif = 'PIC';
    injectModalPic();
    gambarPic();
}

const jumlahPic = nama => nama === 'PIC' ? rawPic.length : dataOrangPic(nama).length;

function gambarPic() {
    const ubah = bolehUbahPic();
    const kartu = KATEGORI_PIC.map(k => {
        const aktif = k.nama === kategoriPicAktif;
        return `<button type="button" data-kategori="${k.nama}" onclick="pilihKategoriPic('${k.nama}')" class="flex-1 min-w-[150px] text-left p-3 rounded-lg border-2 transition ${aktif ? `border-${k.warna}-600 bg-${k.warna}-50 shadow kartu-aktif` : 'border-gray-200 bg-white hover:bg-gray-50'}">
            <div class="flex items-center gap-2"><span class="w-9 h-9 rounded-full flex items-center justify-center bg-${k.warna}-100 text-${k.warna}-700"><i class="fas ${k.ikon}"></i></span>
            <div><div class="font-bold text-gray-800">${k.nama}</div><div class="text-xs text-gray-500"><span class="jml-kategori">${jumlahPic(k.nama)}</span> ${k.satuan}</div></div></div></button>`;
    }).join('');
    const adaTukang = kategoriPicAktif !== 'PIC' || rawTukang.length;
    document.getElementById('main-content').innerHTML = `
    <div class="flex flex-wrap gap-3 mb-4">${kartu}</div>
    <div class="mb-3 flex flex-wrap justify-between items-center gap-2">
        ${ubah ? `<button onclick="bukaFormPic()" class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded shadow" id="btn-tambah-pic"><i class="fas fa-plus mr-2"></i>Tambah ${escPic(kategoriPicAktif)}</button>` : '<span></span>'}
        <input type="text" id="cari-pic" oninput="cariPic(this.value)" placeholder="Cari nama, no HP, alamat..." class="border p-2 rounded w-full sm:w-72 text-sm focus:outline-teal-500">
    </div>
    ${kategoriPicAktif === 'PIC' && !adaTukang ? '<div class="bg-blue-50 border border-blue-200 text-blue-800 p-3 rounded mb-3 text-sm">PIC dibentuk dari data Tukang. Isi dulu daftar <b>Tukang</b>, lalu buat PIC-nya.</div>' : ''}
    <div class="bg-white rounded-lg shadow overflow-x-auto"><table class="w-full text-left text-sm">
        <thead class="bg-gray-100 text-gray-600 uppercase text-xs"><tr id="thead-pic"></tr></thead>
        <tbody id="tbody-pic"></tbody></table></div>`;
    isiTabelPic();
}

function daftarPicTampil() {
    const kw = kataCariPic.trim().toLowerCase();
    if (kategoriPicAktif === 'PIC') return rawPic.filter(p => !kw || [p.Nama_PIC, p.Anggota, p.No_HP, p.PIC_ID].join(' ').toLowerCase().includes(kw)).sort((a, b) => String(a.Nama_PIC).localeCompare(String(b.Nama_PIC), 'id'));
    const k = katPic(kategoriPicAktif);
    return dataOrangPic(kategoriPicAktif).filter(p => !kw || [p.Nama_Lengkap, p.No_HP, p.Alamat_Domisili, p[k.pk]].join(' ').toLowerCase().includes(kw)).sort((a, b) => String(a.Nama_Lengkap).localeCompare(String(b.Nama_Lengkap), 'id'));
}

function isiTabelPic() {
    const tb = document.getElementById('tbody-pic'), th = document.getElementById('thead-pic'); if (!tb) return;
    const ubah = bolehUbahPic(), rows = daftarPicTampil(), adalah = kategoriPicAktif === 'PIC', k = katPic(kategoriPicAktif);
    const aksiTh = '<th class="p-3 text-center w-32">Aksi</th>';
    th.innerHTML = adalah ? `<th class="p-3 w-24">ID</th><th class="p-3">PIC (Kepala Tukang)</th><th class="p-3">Kenek</th><th class="p-3">No. HP</th>${ubah ? aksiTh : ''}`
        : `<th class="p-3 w-24">ID</th><th class="p-3">Nama</th><th class="p-3">No. HP</th><th class="p-3">Alamat domisili</th>${ubah ? aksiTh : ''}`;
    const kolom = adalah ? 5 : 5, tdKosong = '<span class="text-gray-300">-</span>';
    tb.innerHTML = rows.length ? rows.map(p => {
        const id = adalah ? p.PIC_ID : p[k.pk];
        const aksi = ubah ? `<td class="p-3 text-center whitespace-nowrap"><button onclick="lihatOrangPic('${escPic(id)}')" class="btn-lihat-pic bg-blue-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Lihat detail"><i class="fas fa-eye"></i></button><button onclick="bukaFormPic('${escPic(id)}')" class="btn-edit-pic bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Edit"><i class="fas fa-edit"></i></button><button onclick="hapusPic('${escPic(id)}')" class="btn-hapus-pic bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Hapus"><i class="fas fa-trash"></i></button></td>` : '';
        return adalah
            ? `<tr class="border-b hover:bg-indigo-50"><td class="p-3 text-gray-400 text-xs">${escPic(id)}</td><td class="p-3 font-semibold text-gray-800">${escPic(p.Nama_PIC)}</td><td class="p-3 text-gray-600">${p.Anggota ? escPic(p.Anggota) : tdKosong}</td><td class="p-3">${p.No_HP ? escPic(p.No_HP) : tdKosong}</td>${aksi}</tr>`
            : `<tr class="border-b hover:bg-indigo-50"><td class="p-3 text-gray-400 text-xs">${escPic(id)}</td><td class="p-3 font-semibold text-gray-800">${escPic(p.Nama_Lengkap)}</td><td class="p-3">${p.No_HP ? escPic(p.No_HP) : tdKosong}</td><td class="p-3 text-gray-600">${p.Alamat_Domisili ? escPic(p.Alamat_Domisili) : tdKosong}</td>${aksi}</tr>`;
    }).join('') : `<tr><td colspan="${ubah ? kolom : kolom - 1}" class="p-6 text-center text-gray-500 italic">${kataCariPic ? 'Tidak ditemukan.' : 'Belum ada ' + escPic(kategoriPicAktif) + '.'}</td></tr>`;
}

function pilihKategoriPic(nama) { kategoriPicAktif = nama; kataCariPic = ''; gambarPic(); }
function cariPic(v) { kataCariPic = v || ''; isiTabelPic(); }

// ---------------------------------------------------------------- modal
const inputPic = (id, label, tipe, ekstra) => `<div><label class="block text-xs font-semibold text-gray-600 mb-1">${label}</label><input type="${tipe || 'text'}" id="${id}" class="w-full border p-2 rounded text-sm focus:outline-teal-500" ${ekstra || ''}></div>`;
const areaPic = (id, label) => `<div><label class="block text-xs font-semibold text-gray-600 mb-1">${label}</label><textarea id="${id}" rows="2" class="w-full border p-2 rounded text-sm focus:outline-teal-500"></textarea></div>`;
const judulBagianPic = t => `<h4 class="font-bold text-teal-700 border-b pb-1 mt-4 mb-2 text-sm">${t}</h4>`;
const kotakFotoPic = (kunci, label) => `<div><label class="block text-xs font-semibold text-gray-600 mb-1">${label}</label>
    <div class="border-2 border-dashed rounded p-2 text-center bg-gray-50"><div id="or-prev-${kunci}" class="h-32 flex items-center justify-center text-gray-400 text-xs mb-2">Belum ada foto</div>
    <input type="file" id="or-file-${kunci}" accept="image/jpeg,image/png,image/webp" class="text-xs w-full" onchange="pilihFotoPic('${kunci}', this)">
    <button type="button" id="or-hapus-${kunci}" onclick="hapusFotoPic('${kunci}')" class="hidden text-xs text-red-600 mt-1 underline">Hapus foto</button></div></div>`;

function injectModalPic() {
    if (document.getElementById('modal-pic')) return;
    document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-pic" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-md relative max-h-[90vh] overflow-y-auto">
            <h3 id="modal-pic-judul" class="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Tambah PIC</h3>
            <input type="hidden" id="pic-id">
            <div class="space-y-3">
                <div class="text-xs text-gray-500 bg-gray-50 border rounded p-2">PIC adalah tim. Nama PIC otomatis mengikuti nama Kepala Tukang. Pilih orangnya dari daftar Tukang.</div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Kepala Tukang <span class="text-red-500">*</span></label><select id="pic-kepala" class="w-full border p-2 rounded focus:outline-teal-500"></select></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Kenek 1</label><select id="pic-kenek1" class="w-full border p-2 rounded focus:outline-teal-500"></select></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Kenek 2</label><select id="pic-kenek2" class="w-full border p-2 rounded focus:outline-teal-500"></select></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Kenek 3</label><select id="pic-kenek3" class="w-full border p-2 rounded focus:outline-teal-500"></select></div>
            </div>
            <div class="flex justify-end gap-2 border-t pt-4 mt-4">
                <button onclick="tutupModalPic('modal-pic')" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button>
                <button onclick="simpanPic()" id="btn-simpan-pic" class="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2 rounded shadow font-bold">Simpan</button>
            </div>
        </div>
    </div>
    <div id="modal-orang" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-3xl relative max-h-[92vh] overflow-y-auto">
            <h3 id="modal-orang-judul" class="text-lg font-bold text-gray-800 mb-2 border-b pb-2">Tambah Tukang</h3>
            <input type="hidden" id="or-id">
            ${judulBagianPic('A. Data Pribadi')}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="sm:col-span-2">${inputPic('or-nama', 'Nama lengkap <span class="text-red-500">*</span>')}</div>
                ${inputPic('or-tempat', 'Tempat lahir')}${inputPic('or-tgl', 'Tanggal lahir', 'date')}
                <div><label class="block text-xs font-semibold text-gray-600 mb-1">Jenis kelamin</label><select id="or-jk" class="w-full border p-2 rounded text-sm"><option value="">-</option><option>Laki-laki</option><option>Perempuan</option></select></div>
                ${inputPic('or-hp', 'Nomor HP / WhatsApp', 'tel', 'placeholder="08xxxxxxxxxx"')}
                ${inputPic('or-nik', 'Nomor KTP (NIK)', 'text', 'inputmode="numeric" maxlength="16" placeholder="16 digit"')}
                <div><label class="block text-xs font-semibold text-gray-600 mb-1">Status pernikahan</label><select id="or-nikah" class="w-full border p-2 rounded text-sm"><option value="">-</option><option>Belum Menikah</option><option>Menikah</option><option>Cerai Hidup</option><option>Cerai Mati</option></select></div>
                <div class="sm:col-span-2">${areaPic('or-alamat-ktp', 'Alamat sesuai KTP')}</div>
                <div class="sm:col-span-2">${areaPic('or-alamat-dom', 'Alamat domisili saat ini')}</div>
                ${kotakFotoPic('diri', 'Foto diri')}${kotakFotoPic('ktp', 'Foto KTP')}
            </div>
            ${judulBagianPic('B. Kontak Darurat')}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${inputPic('or-dar-nama', 'Nama lengkap')}${inputPic('or-dar-hub', 'Hubungan keluarga')}${inputPic('or-dar-hp', 'Nomor HP', 'tel')}<span></span>
                ${areaPic('or-dar-ktp', 'Alamat sesuai KTP')}${areaPic('or-dar-dom', 'Alamat domisili')}
            </div>
            ${judulBagianPic('C. Data Rekening Bank')}
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${inputPic('or-bank', 'Nama bank')}${inputPic('or-rek', 'Nomor rekening', 'text', 'inputmode="numeric"')}${inputPic('or-pemilik', 'Nama pemilik rekening')}</div>
            <div class="flex justify-end gap-2 border-t pt-4 mt-4">
                <button onclick="tutupModalPic('modal-orang')" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button>
                <button onclick="simpanOrangPic()" id="btn-simpan-orang" class="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2 rounded shadow font-bold">Simpan</button>
            </div>
        </div>
    </div>
    <div id="modal-lihat-orang" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-2xl relative max-h-[92vh] overflow-y-auto">
            <div class="flex justify-between items-center border-b pb-2 mb-2"><h3 id="lihat-orang-judul" class="text-lg font-bold text-gray-800">Detail</h3><button onclick="tutupModalPic('modal-lihat-orang')" class="text-gray-500 hover:text-gray-800 text-xl leading-none">&times;</button></div>
            <div id="lihat-orang-isi" class="text-sm"></div>
        </div>
    </div>`);
}

// ---------------------------------------------------------------- foto
const FOTO_MAKS_SISI = 1400, FOTO_MAKS_BYTE = 5 * 1024 * 1024;
async function kompresFotoPic(file) {
    try {
        const bmp = await createImageBitmap(file), skala = Math.min(1, FOTO_MAKS_SISI / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
        if (blob) return blob;
    } catch (e) { /* peramban tidak bisa memperkecil: pakai berkas asli */ }
    return file;
}
async function pilihFotoPic(kunci, input) {
    const f = input.files && input.files[0]; if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { input.value = ''; return alert('Foto harus berformat JPG, PNG atau WebP.'); }
    const blob = await kompresFotoPic(f);
    if (blob.size > FOTO_MAKS_BYTE) { input.value = ''; return alert('Ukuran foto terlalu besar (maksimal 5 MB).'); }
    fotoPic[kunci].baru = blob; fotoPic[kunci].hapus = false; tampilFotoPic(kunci);
}
function hapusFotoPic(kunci) { fotoPic[kunci].baru = null; fotoPic[kunci].hapus = true; const i = document.getElementById('or-file-' + kunci); if (i) i.value = ''; tampilFotoPic(kunci); }
function tampilFotoPic(kunci) {
    const f = fotoPic[kunci], box = document.getElementById('or-prev-' + kunci), tombol = document.getElementById('or-hapus-' + kunci); if (!box) return;
    let src = '';
    if (f.baru) src = URL.createObjectURL(f.baru); else if (!f.hapus && f.url) src = f.url;
    box.innerHTML = src ? `<img src="${escPic(src)}" class="max-h-32 rounded object-contain">` : (!f.hapus && f.lama ? '<span class="text-xs text-gray-400">Foto tersimpan (gagal ditampilkan)</span>' : 'Belum ada foto');
    tombol.classList.toggle('hidden', !(f.baru || (!f.hapus && f.lama)));
}
async function urlFotoPic(path) {
    if (!path) return '';
    try { const r = await sbKlien().storage.from(BUCKET_FOTO_PIC).createSignedUrl(path, 3600); return r && r.data ? r.data.signedUrl : ''; } catch (e) { return ''; }
}
async function hapusBerkasFotoPic(paths) {
    const p = paths.filter(Boolean); if (!p.length) return;
    try { await sbKlien().storage.from(BUCKET_FOTO_PIC).remove(p); } catch (e) { /* foto yatim tidak menghalangi proses */ }
}

// ---------------------------------------------------------------- form tim PIC / orang
function opsiTukangPic(pilih) {
    return '<option value="">- kosong -</option>' + rawTukang.slice().sort((a, b) => String(a.Nama_Lengkap).localeCompare(String(b.Nama_Lengkap), 'id'))
        .map(t => `<option value="${escPic(t.Tukang_ID)}"${t.Tukang_ID === pilih ? ' selected' : ''}>${escPic(t.Nama_Lengkap)} (${escPic(t.Tukang_ID)})</option>`).join('');
}

async function bukaFormPic(id) {
    if (kategoriPicAktif === 'PIC') return bukaFormTimPic(id);
    return bukaFormOrangPic(id);
}

function bukaFormTimPic(id) {
    if (!rawTukang.length) return alert('Belum ada data Tukang. Isi dulu daftar Tukang, baru buat PIC.');
    const p = id ? rawPic.find(x => x.PIC_ID === id) : null;
    document.getElementById('modal-pic-judul').textContent = p ? 'Edit PIC' : 'Tambah PIC';
    document.getElementById('pic-id').value = p ? p.PIC_ID : '';
    [['pic-kepala', 'Kepala_ID'], ['pic-kenek1', 'Kenek1_ID'], ['pic-kenek2', 'Kenek2_ID'], ['pic-kenek3', 'Kenek3_ID']].forEach(([el, kol]) => { document.getElementById(el).innerHTML = opsiTukangPic(p ? p[kol] : ''); });
    document.getElementById('modal-pic').style.display = 'flex';
}

function idBerikutPic(daftar, kolom, awalan) {
    const maks = daftar.reduce((m, p) => { const n = parseInt(String(p[kolom]).replace(/\D/g, '')); return isNaN(n) ? m : Math.max(m, n); }, 0);
    return awalan + String(maks + 1).padStart(3, '0');
}
const idPicBerikut = () => idBerikutPic(rawPic, 'PIC_ID', 'PIC-');

async function simpanPic() {
    const id = document.getElementById('pic-id').value, v = el => document.getElementById(el).value || null;
    const baris = { Kepala_ID: v('pic-kepala'), Kenek1_ID: v('pic-kenek1'), Kenek2_ID: v('pic-kenek2'), Kenek3_ID: v('pic-kenek3') };
    if (!baris.Kepala_ID) return alert('Kepala Tukang wajib dipilih.');
    const anggota = [baris.Kepala_ID, baris.Kenek1_ID, baris.Kenek2_ID, baris.Kenek3_ID].filter(Boolean);
    if (new Set(anggota).size !== anggota.length) return alert('Satu orang tidak boleh dipilih di dua posisi.');
    const btn = document.getElementById('btn-simpan-pic'); btn.disabled = true;
    let res;
    try {
        if (id) res = await sbKlien().from('Master_PIC').update(baris).eq('PIC_ID', id).select();
        else { baris.PIC_ID = idPicBerikut(); res = await sbKlien().from('Master_PIC').insert(baris).select(); }
    } catch (e) { res = { error: e }; }
    btn.disabled = false;
    if (res.error) return alert('Gagal menyimpan: ' + sbPesan(res.error));
    if (!res.data || !res.data.length) return alert('Tidak tersimpan: hanya Administrator dan Kepala Produksi yang boleh mengubah data PIC.');
    const baru = res.data[0];
    rawPic = id ? rawPic.map(p => p.PIC_ID === id ? baru : p) : rawPic.concat(baru);
    tutupModalPic('modal-pic'); kategoriPicAktif = 'PIC'; gambarPic();
}

const PETA_ORANG_PIC = [['or-nama', 'Nama_Lengkap'], ['or-tempat', 'Tempat_Lahir'], ['or-tgl', 'Tanggal_Lahir'], ['or-jk', 'Jenis_Kelamin'], ['or-hp', 'No_HP'], ['or-nik', 'NIK'], ['or-alamat-ktp', 'Alamat_KTP'],
    ['or-alamat-dom', 'Alamat_Domisili'], ['or-nikah', 'Status_Pernikahan'], ['or-dar-nama', 'Darurat_Nama'], ['or-dar-hub', 'Darurat_Hubungan'], ['or-dar-hp', 'Darurat_HP'],
    ['or-dar-ktp', 'Darurat_Alamat_KTP'], ['or-dar-dom', 'Darurat_Alamat_Domisili'], ['or-bank', 'Bank_Nama'], ['or-rek', 'Bank_Rekening'], ['or-pemilik', 'Bank_Pemilik']];

async function bukaFormOrangPic(id) {
    const k = katPic(kategoriPicAktif), p = id ? dataOrangPic(k.nama).find(x => x[k.pk] === id) : null;
    document.getElementById('modal-orang-judul').textContent = (p ? 'Edit ' : 'Tambah ') + k.nama;
    document.getElementById('or-id').value = p ? p[k.pk] : '';
    PETA_ORANG_PIC.forEach(([el, kol]) => { const nilai = p && p[kol] != null ? String(p[kol]) : ''; document.getElementById(el).value = kol === 'Tanggal_Lahir' ? nilai.split('T')[0] : nilai; });
    fotoPic = { diri: { lama: p && p.Foto_Diri || '', baru: null, hapus: false, url: '' }, ktp: { lama: p && p.Foto_KTP || '', baru: null, hapus: false, url: '' } };
    ['diri', 'ktp'].forEach(x => { const i = document.getElementById('or-file-' + x); if (i) i.value = ''; });
    tampilFotoPic('diri'); tampilFotoPic('ktp');
    document.getElementById('modal-orang').style.display = 'flex';
    setTimeout(() => { const e = document.getElementById('or-nama'); if (e) e.focus(); }, 50);
    // tautan foto diambil setelah form terbuka
    for (const x of ['diri', 'ktp']) { if (fotoPic[x].lama) { const f = fotoPic[x]; f.url = await urlFotoPic(f.lama); if (fotoPic[x] === f) tampilFotoPic(x); } }
}

const POLA_HP_PIC = /^[0-9+\-\s()]{6,20}$/;
async function simpanOrangPic() {
    const k = katPic(kategoriPicAktif), id = document.getElementById('or-id').value, daftar = dataOrangPic(k.nama);
    const baris = {}; PETA_ORANG_PIC.forEach(([el, kol]) => { const t = document.getElementById(el).value.trim().replace(/\s+/g, ' '); baris[kol] = t || null; });
    if (!baris.Nama_Lengkap) return alert('Nama lengkap wajib diisi.');
    if (baris.No_HP && !POLA_HP_PIC.test(baris.No_HP)) return alert('Nomor HP hanya boleh berisi angka, spasi, +, -, dan tanda kurung (6-20 karakter).');
    if (baris.Darurat_HP && !POLA_HP_PIC.test(baris.Darurat_HP)) return alert('Nomor HP kontak darurat hanya boleh berisi angka, spasi, +, -, dan tanda kurung (6-20 karakter).');
    if (baris.NIK && !/^[0-9]{16}$/.test(baris.NIK)) return alert('NIK harus 16 digit angka.');
    if (baris.Bank_Rekening && !/^[0-9\- ]{5,30}$/.test(baris.Bank_Rekening)) return alert('Nomor rekening hanya boleh berisi angka (5-30 digit).');
    if (baris.Tanggal_Lahir && baris.Tanggal_Lahir > new Date().toISOString().split('T')[0]) return alert('Tanggal lahir tidak boleh di masa depan.');
    if (baris.NIK && daftar.some(p => p[k.pk] !== id && p.NIK === baris.NIK)) return alert(`NIK ini sudah terdaftar di ${k.nama} lain.`);
    if (daftar.some(p => p[k.pk] !== id && String(p.Nama_Lengkap).trim().toLowerCase() === baris.Nama_Lengkap.toLowerCase())
        && !confirm(`Sudah ada ${k.nama} bernama "${baris.Nama_Lengkap}". Tetap simpan sebagai orang yang berbeda?`)) return;
    const btn = document.getElementById('btn-simpan-orang'); btn.disabled = true;
    const rowId = id || idBerikutPic(daftar, k.pk, k.awalan), diunggah = [], hapusLama = [];
    let res;
    try {
        for (const [x, kol] of [['diri', 'Foto_Diri'], ['ktp', 'Foto_KTP']]) {
            const f = fotoPic[x];
            if (f.baru) {
                const path = `${k.nama.toLowerCase()}/${rowId}/${x}-${Date.now()}.${f.baru.type === 'image/png' ? 'png' : f.baru.type === 'image/webp' ? 'webp' : 'jpg'}`;
                const up = await sbKlien().storage.from(BUCKET_FOTO_PIC).upload(path, f.baru, { contentType: f.baru.type || 'image/jpeg', upsert: false });
                if (up.error) throw up.error;
                diunggah.push(path); baris[kol] = path; if (f.lama) hapusLama.push(f.lama);
            } else if (f.hapus) { baris[kol] = null; if (f.lama) hapusLama.push(f.lama); }
            else baris[kol] = f.lama || null;
        }
        if (id) res = await sbKlien().from(k.tabel).update(baris).eq(k.pk, id).select();
        else { baris[k.pk] = rowId; res = await sbKlien().from(k.tabel).insert(baris).select(); }
    } catch (e) { res = { error: e }; }
    btn.disabled = false;
    if (res.error || !res.data || !res.data.length) {
        await hapusBerkasFotoPic(diunggah);   // simpan gagal: buang foto yang terlanjur terunggah
        return alert(res.error ? 'Gagal menyimpan: ' + sbPesan(res.error) : 'Tidak tersimpan: hanya Administrator dan Kepala Produksi yang boleh mengubah data ini.');
    }
    await hapusBerkasFotoPic(hapusLama);
    const baru = res.data[0], ganti = arr => id ? arr.map(p => p[k.pk] === id ? baru : p) : arr.concat(baru);
    if (k.nama === 'Tukang') { rawTukang = ganti(rawTukang); if (id) { const r = await sbKlien().from('Master_PIC').select('*').order('PIC_ID', { ascending: true }); if (r && r.data) rawPic = r.data; } }
    else rawVendor = ganti(rawVendor);
    tutupModalPic('modal-orang'); gambarPic();
}

async function lihatOrangPic(id) {
    if (kategoriPicAktif === 'PIC') return lihatTimPic(id);
    const k = katPic(kategoriPicAktif), p = dataOrangPic(k.nama).find(x => x[k.pk] === id); if (!p) return;
    const b = (l, v) => `<div class="flex gap-2 py-0.5"><div class="w-44 shrink-0 text-gray-500">${l}</div><div class="font-medium text-gray-800 break-words">${v ? escPic(v) : '<span class="text-gray-300">-</span>'}</div></div>`;
    const ttl = [p.Tempat_Lahir, tglIndoPic(p.Tanggal_Lahir)].filter(Boolean).join(', ');
    document.getElementById('lihat-orang-judul').textContent = `${k.nama}: ${p.Nama_Lengkap}`;
    document.getElementById('lihat-orang-isi').innerHTML = `
        <div class="grid grid-cols-2 gap-3 mb-3"><div class="text-center"><div class="text-xs text-gray-500 mb-1">Foto diri</div><div id="lihat-foto-diri" class="h-36 flex items-center justify-center bg-gray-50 border rounded text-xs text-gray-400">${p.Foto_Diri ? 'Memuat...' : 'Belum ada foto'}</div></div>
        <div class="text-center"><div class="text-xs text-gray-500 mb-1">Foto KTP</div><div id="lihat-foto-ktp" class="h-36 flex items-center justify-center bg-gray-50 border rounded text-xs text-gray-400">${p.Foto_KTP ? 'Memuat...' : 'Belum ada foto'}</div></div></div>
        ${judulBagianPic('A. Data Pribadi')}${b('ID', p[k.pk])}${b('Nama lengkap', p.Nama_Lengkap)}${b('Tempat, tanggal lahir', ttl)}${b('Jenis kelamin', p.Jenis_Kelamin)}${b('Nomor HP / WhatsApp', p.No_HP)}${b('Nomor KTP (NIK)', p.NIK)}${b('Alamat sesuai KTP', p.Alamat_KTP)}${b('Alamat domisili', p.Alamat_Domisili)}${b('Status pernikahan', p.Status_Pernikahan)}
        ${judulBagianPic('B. Kontak Darurat')}${b('Nama lengkap', p.Darurat_Nama)}${b('Hubungan keluarga', p.Darurat_Hubungan)}${b('Nomor HP', p.Darurat_HP)}${b('Alamat sesuai KTP', p.Darurat_Alamat_KTP)}${b('Alamat domisili', p.Darurat_Alamat_Domisili)}
        ${judulBagianPic('C. Data Rekening Bank')}${b('Nama bank', p.Bank_Nama)}${b('Nomor rekening', p.Bank_Rekening)}${b('Nama pemilik rekening', p.Bank_Pemilik)}`;
    document.getElementById('modal-lihat-orang').style.display = 'flex';
    for (const [x, path] of [['diri', p.Foto_Diri], ['ktp', p.Foto_KTP]]) {
        if (!path) continue;
        const url = await urlFotoPic(path), box = document.getElementById('lihat-foto-' + x);
        if (box) box.innerHTML = url ? `<a href="${escPic(url)}" target="_blank" rel="noopener"><img src="${escPic(url)}" class="max-h-36 rounded object-contain"></a>` : 'Foto gagal dimuat';
    }
}

// ---------------------------------------------------------------- hapus
async function hapusPic(id) {
    if (kategoriPicAktif === 'PIC') return hapusTimPic(id);
    return hapusOrangPic(id);
}

async function hapusTimPic(id) {
    const p = rawPic.find(x => x.PIC_ID === id); if (!p) return;
    if (!confirm(`Hapus PIC "${p.Nama_PIC}"?\n(Data tukang di dalamnya tidak ikut terhapus.)`)) return;
    let res; try { res = await sbKlien().from('Master_PIC').delete().eq('PIC_ID', id).select(); } catch (e) { res = { error: e }; }
    if (res.error) {
        if (res.error.code === '23503' || /foreign key|violates/i.test(res.error.message || '')) {
            let daftar = ''; try { const r = await sbKlien().from('Data_Project').select('Project_ID,Nama_Project').eq('PIC_ID', id); daftar = (r.data || []).map(x => x.Project_ID + ' ' + (x.Nama_Project || '')).join('\n'); } catch (e) { /* abaikan */ }
            return alert(`PIC "${p.Nama_PIC}" masih dipakai${daftar ? ' di project:\n' + daftar : ' (project atau RAP Jasa Harian)'}.\n\nGanti PIC di tempat tersebut dulu, baru PIC ini bisa dihapus.`);
        }
        return alert('Gagal menghapus: ' + sbPesan(res.error));
    }
    if (!res.data || !res.data.length) return alert('Tidak terhapus: hanya Administrator dan Kepala Produksi yang boleh menghapus data PIC.');
    rawPic = rawPic.filter(x => x.PIC_ID !== id); gambarPic();
}

async function hapusOrangPic(id) {
    const k = katPic(kategoriPicAktif), p = dataOrangPic(k.nama).find(x => x[k.pk] === id); if (!p) return;
    if (k.nama === 'Tukang') {
        const dipakai = rawPic.filter(t => [t.Kepala_ID, t.Kenek1_ID, t.Kenek2_ID, t.Kenek3_ID].includes(id));
        if (dipakai.length) return alert(`"${p.Nama_Lengkap}" masih menjadi anggota PIC: ${dipakai.map(t => t.Nama_PIC + ' (' + t.PIC_ID + ')').join(', ')}.\n\nUbah atau hapus PIC tersebut dulu, baru tukang ini bisa dihapus.`);
    }
    if (!confirm(`Hapus ${k.nama} "${p.Nama_Lengkap}"?\nSeluruh data pribadi, rekening, dan fotonya ikut terhapus.`)) return;
    let res; try { res = await sbKlien().from(k.tabel).delete().eq(k.pk, id).select(); } catch (e) { res = { error: e }; }
    if (res.error) {
        if (res.error.code === '23503' || /foreign key|violates/i.test(res.error.message || '')) return alert(`"${p.Nama_Lengkap}" masih dipakai di data lain${k.nama === 'Vendor' ? ' (baris Jasa Vendor di RAP)' : ''}.\n\nLepaskan dulu dari data tersebut, baru bisa dihapus.`);
        return alert('Gagal menghapus: ' + sbPesan(res.error));
    }
    if (!res.data || !res.data.length) return alert('Tidak terhapus: hanya Administrator dan Kepala Produksi yang boleh menghapus data ini.');
    await hapusBerkasFotoPic([p.Foto_Diri, p.Foto_KTP]);
    if (k.nama === 'Tukang') rawTukang = rawTukang.filter(x => x[k.pk] !== id); else rawVendor = rawVendor.filter(x => x[k.pk] !== id);
    gambarPic();
}

// Detail PIC: tim beserta kontak tiap anggota (dari data Tukang)
function lihatTimPic(id) {
    const p = rawPic.find(x => x.PIC_ID === id); if (!p) return;
    const posisi = [['Kepala Tukang', p.Kepala_ID], ['Kenek 1', p.Kenek1_ID], ['Kenek 2', p.Kenek2_ID], ['Kenek 3', p.Kenek3_ID]];
    const kartu = posisi.map(([label, tid]) => {
        const t = tid ? rawTukang.find(x => x.Tukang_ID === tid) : null;
        const isi = t ? `<div class="font-semibold text-gray-800">${escPic(t.Nama_Lengkap)} <span class="text-xs text-gray-400 font-normal">${escPic(t.Tukang_ID)}</span></div><div class="text-gray-600">${t.No_HP ? escPic(t.No_HP) : '<span class="text-gray-300">-</span>'}</div><div class="text-gray-500 text-xs">${t.Alamat_Domisili ? escPic(t.Alamat_Domisili) : ''}</div>` : '<div class="text-gray-300 italic">Kosong</div>';
        return `<div class="border rounded p-3 ${t ? 'bg-white' : 'bg-gray-50'}"><div class="text-xs font-bold text-teal-700 mb-1">${label}</div>${isi}</div>`;
    }).join('');
    document.getElementById('lihat-orang-judul').textContent = `PIC: ${p.Nama_PIC}`;
    document.getElementById('lihat-orang-isi').innerHTML = `<div class="text-xs text-gray-500 mb-2">ID ${escPic(p.PIC_ID)}</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${kartu}</div>`;
    document.getElementById('modal-lihat-orang').style.display = 'flex';
}
