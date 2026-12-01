// =========================================================================
// MENU DATA MASTER > PIC
// Tabel: Master_PIC (PIC_ID, Kategori, Nama_PIC, No_HP, Alamat). Diakses langsung lewat sbKlien().
// Tiga kategori: PIC Harian, PIC Borongan, PIC Vendor. Tiap kategori punya daftar sendiri (tambah, edit, hapus).
// Tahap berikutnya: PIC_ID inilah yang nanti disambungkan ke Project, RAP Awal, dan RAP Final.
// =========================================================================
const KATEGORI_PIC = [
    { nama: 'PIC Harian',   ikon: 'fa-calendar-day', warna: 'teal' },
    { nama: 'PIC Borongan', ikon: 'fa-handshake',    warna: 'indigo' },
    { nama: 'PIC Vendor',   ikon: 'fa-truck',        warna: 'orange' }
];
let rawPic = [], kategoriPicAktif = KATEGORI_PIC[0].nama, kataCariPic = '';
const escPic = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bolehUbahPic = () => ['administrator', 'kepala produksi'].includes(String((document.getElementById('user-role') || {}).textContent || '').trim().toLowerCase());

async function renderPic() {
    showLoading('Memuat data PIC...');
    let hasil;
    try { hasil = await sbKlien().from('Master_PIC').select('*').order('PIC_ID', { ascending: true }); } catch (e) { hasil = { error: e }; }
    hideLoading();
    const main = document.getElementById('main-content');
    if (hasil.error) {
        main.innerHTML = `<div class="bg-yellow-50 border border-yellow-300 text-yellow-800 p-4 rounded"><b>Tabel PIC belum siap.</b> Jalankan file <code>supabase-master-pic.sql</code> di Supabase &gt; SQL Editor, lalu buka menu ini lagi.<div class="text-xs mt-2 text-yellow-600">${escPic(sbPesan(hasil.error))}</div></div>`;
        return;
    }
    rawPic = hasil.data || []; kataCariPic = '';
    if (!KATEGORI_PIC.some(k => k.nama === kategoriPicAktif)) kategoriPicAktif = KATEGORI_PIC[0].nama;
    injectModalPic();
    gambarPic();
}

function gambarPic() {
    const ubah = bolehUbahPic();
    const kartu = KATEGORI_PIC.map(k => {
        const n = rawPic.filter(p => p.Kategori === k.nama).length, aktif = k.nama === kategoriPicAktif;
        return `<button type="button" data-kategori="${k.nama}" onclick="pilihKategoriPic('${k.nama}')" class="flex-1 min-w-[150px] text-left p-3 rounded-lg border-2 transition ${aktif ? `border-${k.warna}-600 bg-${k.warna}-50 shadow kartu-aktif` : 'border-gray-200 bg-white hover:bg-gray-50'}">
            <div class="flex items-center gap-2"><span class="w-9 h-9 rounded-full flex items-center justify-center bg-${k.warna}-100 text-${k.warna}-700"><i class="fas ${k.ikon}"></i></span>
            <div><div class="font-bold text-gray-800">${k.nama}</div><div class="text-xs text-gray-500"><span class="jml-kategori">${n}</span> orang</div></div></div></button>`;
    }).join('');
    document.getElementById('main-content').innerHTML = `
    <div class="flex flex-wrap gap-3 mb-4">${kartu}</div>
    <div class="mb-3 flex flex-wrap justify-between items-center gap-2">
        ${ubah ? `<button onclick="bukaFormPic()" class="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded shadow" id="btn-tambah-pic"><i class="fas fa-plus mr-2"></i>Tambah ${escPic(kategoriPicAktif)}</button>` : '<span></span>'}
        <input type="text" id="cari-pic" oninput="cariPic(this.value)" placeholder="Cari nama, no HP, alamat..." class="border p-2 rounded w-full sm:w-72 text-sm focus:outline-teal-500">
    </div>
    <div class="bg-white rounded-lg shadow overflow-x-auto"><table class="w-full text-left text-sm">
        <thead class="bg-gray-100 text-gray-600 uppercase text-xs"><tr><th class="p-3 w-24">ID</th><th class="p-3">Nama</th><th class="p-3">No. HP</th><th class="p-3">Alamat</th>${ubah ? '<th class="p-3 text-center w-28">Aksi</th>' : ''}</tr></thead>
        <tbody id="tbody-pic"></tbody></table></div>`;
    isiTabelPic();
}

function daftarPicTampil() {
    const kw = kataCariPic.trim().toLowerCase();
    return rawPic.filter(p => p.Kategori === kategoriPicAktif && (!kw || [p.Nama_PIC, p.No_HP, p.Alamat, p.PIC_ID].join(' ').toLowerCase().includes(kw)))
        .sort((a, b) => String(a.Nama_PIC).localeCompare(String(b.Nama_PIC), 'id'));
}

function isiTabelPic() {
    const tb = document.getElementById('tbody-pic'); if (!tb) return;
    const ubah = bolehUbahPic(), rows = daftarPicTampil();
    tb.innerHTML = rows.length ? rows.map(p => `<tr class="border-b hover:bg-indigo-50">
        <td class="p-3 text-gray-400 text-xs">${escPic(p.PIC_ID)}</td>
        <td class="p-3 font-semibold text-gray-800">${escPic(p.Nama_PIC)}</td>
        <td class="p-3">${p.No_HP ? escPic(p.No_HP) : '<span class="text-gray-300">-</span>'}</td>
        <td class="p-3 text-gray-600">${p.Alamat ? escPic(p.Alamat) : '<span class="text-gray-300">-</span>'}</td>
        ${ubah ? `<td class="p-3 text-center whitespace-nowrap"><button onclick="bukaFormPic('${escPic(p.PIC_ID)}')" class="btn-edit-pic bg-yellow-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Edit"><i class="fas fa-edit"></i></button><button onclick="hapusPic('${escPic(p.PIC_ID)}')" class="btn-hapus-pic bg-red-500 text-white px-2 py-1.5 rounded text-xs mx-0.5" title="Hapus"><i class="fas fa-trash"></i></button></td>` : ''}
    </tr>`).join('') : `<tr><td colspan="${ubah ? 5 : 4}" class="p-6 text-center text-gray-500 italic">${kataCariPic ? 'Tidak ditemukan.' : 'Belum ada ' + escPic(kategoriPicAktif) + '.'}</td></tr>`;
}

function pilihKategoriPic(nama) { kategoriPicAktif = nama; kataCariPic = ''; gambarPic(); }
function cariPic(v) { kataCariPic = v || ''; isiTabelPic(); }

function injectModalPic() {
    if (document.getElementById('modal-pic')) return;
    document.body.insertAdjacentHTML('beforeend', `
    <div id="modal-pic" class="fixed inset-0 bg-black bg-opacity-50 hidden justify-center items-center z-[100] no-print">
        <div class="bg-white p-6 rounded-lg shadow-lg w-full max-w-md relative max-h-[90vh] overflow-y-auto">
            <h3 id="modal-pic-judul" class="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Tambah PIC</h3>
            <input type="hidden" id="pic-id">
            <div class="space-y-3">
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Kategori</label><select id="pic-kategori" class="w-full border p-2 rounded focus:outline-teal-500">${KATEGORI_PIC.map(k => `<option value="${k.nama}">${k.nama}</option>`).join('')}</select></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Nama <span class="text-red-500">*</span></label><input type="text" id="pic-nama" class="w-full border p-2 rounded focus:outline-teal-500"></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">No. HP</label><input type="tel" id="pic-hp" placeholder="08xxxxxxxxxx" class="w-full border p-2 rounded focus:outline-teal-500"></div>
                <div><label class="block text-sm font-semibold text-gray-600 mb-1">Alamat</label><textarea id="pic-alamat" rows="3" class="w-full border p-2 rounded focus:outline-teal-500"></textarea></div>
            </div>
            <div class="flex justify-end gap-2 border-t pt-4 mt-4">
                <button onclick="document.getElementById('modal-pic').style.display='none'" class="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded shadow">Batal</button>
                <button onclick="simpanPic()" id="btn-simpan-pic" class="bg-teal-600 hover:bg-teal-700 text-white px-6 py-2 rounded shadow font-bold">Simpan</button>
            </div>
        </div>
    </div>`);
}

function bukaFormPic(id) {
    const p = id ? rawPic.find(x => x.PIC_ID === id) : null;
    document.getElementById('modal-pic-judul').textContent = p ? 'Edit PIC' : 'Tambah ' + kategoriPicAktif;
    document.getElementById('pic-id').value = p ? p.PIC_ID : '';
    document.getElementById('pic-kategori').value = p ? p.Kategori : kategoriPicAktif;
    document.getElementById('pic-nama').value = p ? p.Nama_PIC || '' : '';
    document.getElementById('pic-hp').value = p ? p.No_HP || '' : '';
    document.getElementById('pic-alamat').value = p ? p.Alamat || '' : '';
    document.getElementById('modal-pic').style.display = 'flex';
    setTimeout(() => { const e = document.getElementById('pic-nama'); if (e) e.focus(); }, 50);
}

function idPicBerikut() {
    const maks = rawPic.reduce((m, p) => { const n = parseInt(String(p.PIC_ID).replace(/\D/g, '')); return isNaN(n) ? m : Math.max(m, n); }, 0);
    return 'PIC-' + String(maks + 1).padStart(3, '0');
}

async function simpanPic() {
    const id = document.getElementById('pic-id').value, kategori = document.getElementById('pic-kategori').value,
        nama = document.getElementById('pic-nama').value.trim().replace(/\s+/g, ' '), hp = document.getElementById('pic-hp').value.trim(), alamat = document.getElementById('pic-alamat').value.trim();
    if (!nama) return alert('Nama PIC wajib diisi.');
    if (hp && !/^[0-9+\-\s()]{6,20}$/.test(hp)) return alert('No. HP hanya boleh berisi angka, spasi, +, -, dan tanda kurung (6-20 karakter).');
    if (rawPic.some(p => p.PIC_ID !== id && p.Kategori === kategori && String(p.Nama_PIC).trim().toLowerCase() === nama.toLowerCase())) return alert(`"${nama}" sudah ada di ${kategori}.`);
    const baris = { Kategori: kategori, Nama_PIC: nama, No_HP: hp || null, Alamat: alamat || null };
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
    document.getElementById('modal-pic').style.display = 'none';
    kategoriPicAktif = baru.Kategori; gambarPic();
}

async function hapusPic(id) {
    const p = rawPic.find(x => x.PIC_ID === id); if (!p) return;
    if (!confirm(`Hapus ${p.Kategori} "${p.Nama_PIC}"?`)) return;
    let res; try { res = await sbKlien().from('Master_PIC').delete().eq('PIC_ID', id).select(); } catch (e) { res = { error: e }; }
    if (res.error) {
        if (res.error.code === '23503' || /foreign key|violates/i.test(res.error.message || '')) {
            let daftar = ''; try { const r = await sbKlien().from('Data_Project').select('Project_ID,Nama_Project').eq('PIC_ID', id); daftar = (r.data || []).map(x => x.Project_ID + ' ' + (x.Nama_Project || '')).join('\n'); } catch (e) { /* abaikan */ }
            return alert(`"${p.Nama_PIC}" masih dipakai di project:\n${daftar || '(lihat Daftar Project)'}\n\nGanti PIC di project tersebut dulu, baru PIC ini bisa dihapus.`);
        }
        return alert('Gagal menghapus: ' + sbPesan(res.error));
    }
    if (!res.data || !res.data.length) return alert('Tidak terhapus: hanya Administrator dan Kepala Produksi yang boleh menghapus data PIC.');
    rawPic = rawPic.filter(x => x.PIC_ID !== id); gambarPic();
}
