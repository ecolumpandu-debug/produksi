// =========================================================================
// MENU RAP AWAL
// API: save/update/deleteMasterData(Data_RAP_Awal). Memakai rap-common.js.
// =========================================================================
// state milik menu RAP Awal (cari dan urutan bertahan saat tabel dimuat ulang setelah simpan/hapus)
let raCari = '', raUrut = 'input', raProyek = null, raTab = 'Material';
const KAT_RA = ['Material', 'Jasa', 'Operasional'];
const katRa = r => r.Kategori === 'Material' ? 'Material' : (r.Kategori === 'Jasa' ? 'Jasa' : 'Operasional');   // selain Material/Jasa dianggap Operasional

function renderWSAwal() { 
    if (raProyek !== activeWorkspaceData.projectInfo.Project_ID) { raProyek = activeWorkspaceData.projectInfo.Project_ID; raCari = ''; raUrut = 'input'; raTab = 'Material'; }
    const subKat = { Material: 0, Jasa: 0, Operasional: 0 }, jmlKat = { Material: 0, Jasa: 0, Operasional: 0 };
    activeWorkspaceData.rapAwal.forEach(r => { subKat[katRa(r)] += parseFloat(r.Total_Harga) || 0; jmlKat[katRa(r)]++; });
    let html = renderHeaderWS("RAP Awal", "RAP_Awal");
    const ikonTab = { Material: 'fa-boxes', Jasa: 'fa-user-cog', Operasional: 'fa-truck' };
    html += `<div id="ra-tabs" class="flex gap-1 mb-4 border-b no-print">${KAT_RA.map(k => `<button type="button" id="ra-tab-${k}" onclick="ubahTabRa('${k}')" class="flex-1 px-3 py-2 text-sm text-center border-b-4 ${k === raTab ? 'border-indigo-600 text-indigo-700 font-bold bg-indigo-50' : 'border-transparent text-gray-500 hover:bg-gray-50'}"><i class="fas ${ikonTab[k]} mr-1"></i>${k} <span class="text-xs">(${jmlKat[k]})</span><div class="text-xs font-normal">Rp ${subKat[k].toLocaleString('id-ID')}</div></button>`).join('')}</div>`;
    html += `<div class="bg-indigo-50 border p-4 rounded-lg mb-6 no-print"><h4 class="font-bold mb-3 text-indigo-700">Input ${raTab}</h4><input type="hidden" id="ra-rowIndex"><input type="hidden" id="ra-kategori" value="${raTab}"><div class="grid grid-cols-1 md:grid-cols-5 gap-3 items-end"><div class="col-span-2 relative"><label class="block text-xs font-semibold mb-1">Cari Master ${raTab}</label><input type="text" id="ra-nama" onkeyup="liveSearchRa()" class="w-full border p-2 rounded text-sm" autocomplete="off"><ul id="ra-search" class="absolute z-50 w-full bg-white shadow-xl rounded max-h-48 overflow-y-auto hidden"></ul></div><div><label class="block text-xs font-semibold mb-1">Harga</label><input type="text" id="ra-harga-display" class="w-full border p-2 bg-gray-200 text-sm font-semibold" readonly><input type="hidden" id="ra-harga"></div><div class="flex gap-1"><div class="w-1/2"><label class="block text-xs font-semibold mb-1 text-red-600">Qty</label><input type="number" id="ra-qty" class="w-full border border-red-300 p-2 rounded text-sm"></div><div class="w-1/2"><label class="block text-xs mb-1">Satuan</label><input type="text" id="ra-satuan" class="w-full border p-2 bg-gray-200 text-sm" readonly></div></div><div><button onclick="simpanItemRa()" id="btn-simpan-ra" class="w-full bg-indigo-600 text-white font-bold py-2 rounded text-sm">Simpan</button></div></div>${raTab === 'Jasa' ? `<div class="mt-3" id="ra-bagian-pic">${htmlBagianPicRap('ra')}</div>` : ''}</div><div class="flex flex-wrap gap-3 items-center mb-3 no-print"><div class="relative"><i class="fas fa-search absolute left-3 top-2.5 text-gray-400"></i><input type="text" id="ra-cari" value="${escRap(raCari)}" onkeyup="ubahCariRa()" placeholder="${raTab === 'Material' ? 'Cari material / supplier...' : 'Cari ' + raTab.toLowerCase() + '...'}" class="pl-10 border p-2 rounded w-72 text-sm focus:outline-indigo-500"></div>${raTab === 'Material' ? `<div class="flex items-center gap-2 text-sm"><label for="ra-urut" class="font-semibold text-gray-600">Urutan:</label><select id="ra-urut" onchange="ubahUrutRa()" class="border p-2 rounded text-sm bg-white"><option value="input"${raUrut=='input'?' selected':''}>Sesuai input</option><option value="supplier"${raUrut=='supplier'?' selected':''}>Material per supplier</option></select></div>` : ''}</div><div class="no-print"><table class="w-full text-sm border-collapse mb-6"><thead><tr class="bg-gray-800 text-white"><th class="p-2 border">Nama</th>${raTab === 'Jasa' ? '<th class="p-2 border">PIC</th>' : ''}<th class="p-2 border">Qty</th><th class="p-2 border">Harga</th><th class="p-2 border">Total</th><th class="p-2 border text-center no-print">Aksi</th></tr></thead><tbody id="ra-tbody"></tbody></table></div>${cetakSemuaRa()}`;
    let subMat=0, subJasa=0, subOps=0;
    activeWorkspaceData.rapAwal.forEach(r => {
        let t = parseFloat(r.Total_Harga)||0; if(r.Kategori === 'Material') subMat+=t; else if(r.Kategori === 'Jasa') subJasa+=t; else subOps+=t;
    });
    const dsr = subMat+subJasa+subOps, prm = dsr*0.20;
    document.getElementById('main-content').innerHTML = html + `<div class="flex justify-end"><div class="bg-gray-50 p-4 rounded border shadow-sm w-full md:w-1/2"><div class="flex justify-between text-xs mb-1"><span>Material:</span> <span>Rp ${subMat.toLocaleString('id-ID')}</span></div><div class="flex justify-between text-xs mb-1"><span>Jasa:</span> <span>Rp ${subJasa.toLocaleString('id-ID')}</span></div><div class="flex justify-between text-xs mb-1"><span>Ops:</span> <span>Rp ${subOps.toLocaleString('id-ID')}</span></div><div class="flex justify-between text-indigo-600 font-bold border-t pt-1"><span>Premi 20%:</span> <span>Rp ${prm.toLocaleString('id-ID')}</span></div><div class="flex justify-between font-bold text-lg text-indigo-900 border-t-2 pt-2"><span>TOTAL RAP:</span> <span>Rp ${(dsr+prm).toLocaleString('id-ID')}</span></div></div></div>` + bagianTambahanRa() + `</div>`;
    tampilkanBarisRa();
}

function ubahTabRa(k) { if (k === raTab) return; raTab = k; raCari = ''; renderWSAwal(); }
// Khusus cetak: semua kategori dalam satu daftar (tab hanya untuk input di layar).
function cetakSemuaRa() {
    const rp = n => 'Rp ' + (n || 0).toLocaleString('id-ID');
    const brs = (r, jasa) => `<tr><td class="p-2 border">${escRap(r.Nama_Item)}${jasa ? `<div class="text-xs text-gray-600">PIC: ${picNamaRap(r) ? escRap(picNamaRap(r)) : '-'}</div>` : ''}</td><td class="p-2 border">${escRap(r.Qty)} ${escRap(r.Satuan)}</td><td class="p-2 border">${rp(parseFloat(r.Harga_Satuan) || 0)}</td><td class="p-2 border font-bold">${rp(parseFloat(r.Total_Harga) || 0)}</td></tr>`;
    const jml = rows => rows.reduce((t, r) => t + (parseFloat(r.Total_Harga) || 0), 0);
    const bag = KAT_RA.map(k => { const rows = activeWorkspaceData.rapAwal.filter(r => katRa(r) === k); if (!rows.length) return '';
        const isi = k === 'Jasa' ? kelompokJasaRap(rows).map(g => `<tr class="bg-gray-50"><td colspan="4" class="p-2 border font-semibold">${escRap(g.jenis)}</td></tr>` + g.rows.map(r => brs(r, true)).join('') + `<tr><td colspan="3" class="p-2 border text-right">Subtotal ${escRap(g.jenis)}</td><td class="p-2 border">${rp(jml(g.rows))}</td></tr>`).join('') : rows.map(r => brs(r, false)).join('');
        return `<tr class="bg-gray-100"><td colspan="4" class="p-2 border font-bold uppercase">${k}</td></tr>` + isi + `<tr class="font-bold"><td colspan="3" class="p-2 border text-right">Subtotal ${k}</td><td class="p-2 border">${rp(jml(rows))}</td></tr>`; }).join('');
    return `<div id="ra-cetak" class="hidden print:block"><table class="w-full text-sm border-collapse mb-6"><thead><tr class="bg-gray-800 text-white"><th class="p-2 border">Nama</th><th class="p-2 border">Qty</th><th class="p-2 border">Harga</th><th class="p-2 border">Total</th></tr></thead><tbody>${bag}</tbody></table></div>`;
}
function ubahCariRa() { raCari = document.getElementById('ra-cari').value; tampilkanBarisRa(); }
function ubahUrutRa() { raUrut = document.getElementById('ra-urut').value; tampilkanBarisRa(); }

// Mengisi baris tabel sesuai pencarian dan urutan. Total di ringkasan tetap menghitung semua item.
function tampilkanBarisRa() {
    const tb = document.getElementById('ra-tbody'); if (!tb) return;
    const kw = raCari.trim().toLowerCase(), peta = petaSupplierRap();
    const rp = n => 'Rp ' + (n || 0).toLocaleString('id-ID');
    const jasa = raTab === 'Jasa', kol = jasa ? 6 : 5;
    const baris = r => { let t = parseFloat(r.Total_Harga)||0; return `<tr class="border-b"><td class="p-2 border">${escRap(r.Nama_Item)}</td>${jasa ? `<td class="p-2 border">${picNamaRap(r) ? escRap(picNamaRap(r)) : '<span class="text-amber-600 text-xs">belum ada PIC</span>'}</td>` : ''}<td class="p-2 border">${escRap(r.Qty)} ${escRap(r.Satuan)}</td><td class="p-2 border">${rp(parseFloat(r.Harga_Satuan)||0)}</td><td class="p-2 border font-bold">${rp(t)}</td><td class="p-2 border text-center no-print"><button onclick="editItemRa(${r.rowIndex})" class="text-blue-500 mx-1"><i class="fas fa-edit"></i></button><button onclick="hapusItemRa(${r.rowIndex})" class="text-red-500 mx-1"><i class="fas fa-trash"></i></button></td></tr>`; };
    const cocok = r => !kw || String(r.Nama_Item || '').toLowerCase().includes(kw) || (katRa(r) === 'Material' && supplierItemRap(peta, r.Nama_Item).toLowerCase().includes(kw));
    const semuaTab = activeWorkspaceData.rapAwal.filter(r => katRa(r) === raTab), daftar = semuaTab.filter(cocok);
    let html = '';
    if (raTab === 'Material' && raUrut === 'supplier') {
        const grup = {};
        daftar.forEach(r => { const s = supplierItemRap(peta, r.Nama_Item); (grup[s] = grup[s] || []).push(r); });
        Object.keys(grup).sort(bandingSupplierRap).forEach(s => {
            const rows = grup[s].sort((a, b) => String(a.Nama_Item).localeCompare(String(b.Nama_Item), 'id'));
            const sub = rows.reduce((t, r) => t + (parseFloat(r.Total_Harga)||0), 0);
            html += `<tr class="bg-indigo-50"><td colspan="${kol}" class="p-2 border font-bold text-indigo-900"><i class="fas fa-store mr-2 text-indigo-400"></i>${escRap(s)} <span class="font-normal text-xs text-gray-500">(${rows.length} material, subtotal ${rp(sub)})</span></td></tr>` + rows.map(baris).join('');
        });
    } else if (jasa) {
        kelompokJasaRap(daftar).forEach(g => {
            const sub = g.rows.reduce((t, r) => t + (parseFloat(r.Total_Harga)||0), 0);
            html += `<tr class="bg-gray-100"><td colspan="${kol}" class="p-2 border font-bold">${badgeJenisRap(g.jenis)} <span class="font-normal text-xs text-gray-500">(${g.rows.length} jasa, subtotal ${rp(sub)})</span></td></tr>` + g.rows.map(baris).join('');
        });
    } else html = daftar.map(baris).join('');
    const subTab = semuaTab.reduce((t, r) => t + (parseFloat(r.Total_Harga) || 0), 0);
    tb.innerHTML = (html || `<tr><td colspan="${kol}" class="p-4 border text-center text-gray-500">${kw ? 'Tidak ada item yang cocok dengan pencarian.' : 'Belum ada item ' + raTab + '.'}</td></tr>`) + `<tr class="bg-gray-100 font-bold subtotal-tab"><td colspan="${jasa ? 4 : 3}" class="p-2 border text-right">Subtotal ${raTab}${kw ? ' (semua item, bukan hasil pencarian)' : ''}</td><td class="p-2 border">${rp(subTab)}</td><td class="p-2 border"></td></tr>`;
}

function resetFormRa() { ['ra-nama','ra-harga','ra-harga-display','ra-qty','ra-satuan','ra-rowIndex'].forEach(id => document.getElementById(id).value = ''); aturPicRap('ra', null); document.getElementById('ra-nama').dataset.jasa = ''; document.getElementById('btn-simpan-ra').innerText = "Simpan"; document.getElementById('btn-simpan-ra').className = "w-full bg-indigo-600 text-white font-bold py-2 rounded text-sm"; }
// Nama item harus dari master. Bila belum ada di master, Kepala Produksi yang menambahkannya.
const NAMA_DAFTAR_RA = { Material: 'material', Jasa: 'jasa', Operasional: 'operasional' };
const pesanTidakAdaRa = kat => `Silakan pilih dari daftar ${NAMA_DAFTAR_RA[kat] || 'item'}. Jika tidak ada, silakan hubungi Kepala Produksi.`;
const adaDiMasterRa = (kat, nm) => (kat === 'Material' ? masterMaterial.some(i => i.Nama_Item === nm) : kat === 'Jasa' ? masterJasa.some(i => i.Nama_Jasa === nm) : masterOps.some(i => i.Nama_Operasional === nm));
function liveSearchRa() {
    const inp = document.getElementById('ra-nama').value.toLowerCase(), kat = document.getElementById('ra-kategori').value, ul = document.getElementById('ra-search'); ul.innerHTML = '';
    const elNama = document.getElementById('ra-nama');
    if (kat === 'Jasa' && elNama.dataset.jasa !== elNama.value) { aturPicRap('ra', null); elNama.dataset.jasa = ''; }   // nama diketik ulang: jenis & PIC dari pilihan sebelumnya dibatalkan
    if(inp.length < 1) { ul.classList.add('hidden'); return; }
    let src = kat === 'Material' ? masterMaterial : (kat === 'Jasa' ? masterJasa : masterOps);
    let fil = src.filter(i => (i.Nama_Item || i.Nama_Jasa || i.Nama_Operasional || "").toLowerCase().includes(inp));
    if(fil.length > 0) {
        ul.classList.remove('hidden');
        fil.forEach(i => {
            let n = i.Nama_Item || i.Nama_Jasa || i.Nama_Operasional;
            let s = (i.Satuan_Standar||i.Satuan||"").toString().trim(); s = s.substring(s.indexOf(' ')+1)||s;
            let h = parseInt((i.Harga_Estimasi||i.Tarif_Tanpa_Alat||i.Biaya_Estimasi||0).toString().replace(/[^0-9-]/g, "")) || 0;
            let jn = kat === 'Jasa' ? (JENIS_JASA_RAP.indexOf(i.Kategori) !== -1 ? i.Kategori : 'Jasa Borongan') : null;
            let li = document.createElement('li'); li.className = "p-2 border-b cursor-pointer hover:bg-indigo-100 text-sm"; li.innerHTML = `<strong>${n}</strong> <span class="text-xs">(Rp ${h.toLocaleString('id-ID')} / ${s})</span>${jn ? ' ' + badgeJenisRap(jn) : ''}`;
            li.onclick = () => { document.getElementById('ra-nama').value = n; document.getElementById('ra-harga').value = h; document.getElementById('ra-harga-display').value = 'Rp ' + h.toLocaleString('id-ID'); document.getElementById('ra-satuan').value = s; ul.classList.add('hidden'); if (jn) { aturPicRap('ra', jn); document.getElementById('ra-nama').dataset.jasa = n; } document.getElementById('ra-qty').focus(); }; ul.appendChild(li);
        });
    } else {   // tidak ada yang cocok: arahkan ke Kepala Produksi
        ul.classList.remove('hidden');
        ul.innerHTML = `<li class="p-2 text-sm text-red-700 bg-red-50"><i class="fas fa-exclamation-triangle mr-1"></i>${pesanTidakAdaRa(kat)}</li>`;
    }
}
async function simpanItemRa() {
    const rIdx = document.getElementById('ra-rowIndex').value, pId = activeWorkspaceData.projectInfo.Project_ID, kat = document.getElementById('ra-kategori').value, nm = document.getElementById('ra-nama').value, qty = parseFloat(document.getElementById('ra-qty').value)||0, hrg = parseFloat(document.getElementById('ra-harga').value)||0, sat = document.getElementById('ra-satuan').value; 
    if(!nm || qty<=0) return alert("Nama dan Qty wajib diisi!");
    const barisLama = rIdx ? activeWorkspaceData.rapAwal.find(r => r.rowIndex == rIdx) : null;   // baris lama dengan nama yang tidak diubah tetap boleh diedit (qty/harga)
    if (!adaDiMasterRa(kat, nm) && !(barisLama && barisLama.Nama_Item === nm)) return alert(pesanTidakAdaRa(kat));
    const jp = ambilJasaPicRap('ra', kat, nm); if (jp.error) return alert(jp.error);
    showLoading("Menyimpan Item...");
    const row = [rIdx ? activeWorkspaceData.rapAwal.find(r=>r.rowIndex==rIdx).ID_RAP : "RA-"+new Date().getTime(), pId, kat, nm, sat, hrg, qty, qty*hrg, jp.jenis, jp.picId, jp.vendorId];
    const res = rIdx ? await apiUpdateMaster('Data_RAP_Awal', rIdx, row) : await apiSaveMaster('Data_RAP_Awal', row);
    if(res.success) bukaWorkspaceRAP('RAP_Awal', pId); else { hideLoading(); alert(res.message); }
}
function editItemRa(rIdx) {
    const d = activeWorkspaceData.rapAwal.find(r => r.rowIndex == rIdx);
    document.getElementById('ra-rowIndex').value = d.rowIndex; document.getElementById('ra-kategori').value = d.Kategori; document.getElementById('ra-nama').value = d.Nama_Item; 
    let hrg = parseFloat(d.Harga_Satuan)||0; document.getElementById('ra-harga').value = hrg; document.getElementById('ra-harga-display').value = 'Rp '+hrg.toLocaleString('id-ID'); document.getElementById('ra-qty').value = d.Qty; document.getElementById('ra-satuan').value = d.Satuan;
    if (d.Kategori === 'Jasa') { aturPicRap('ra', jenisJasaRap(d), refPihakRap(d)); document.getElementById('ra-nama').dataset.jasa = d.Nama_Item; }
    document.getElementById('btn-simpan-ra').innerText = "Update"; document.getElementById('btn-simpan-ra').className = "w-full bg-orange-500 text-white font-bold py-2 rounded text-sm";
}
async function hapusItemRa(rIdx) { if(confirm("Hapus item rencana ini?")) { showLoading("Menghapus..."); const res = await apiDeleteMaster('Data_RAP_Awal', rIdx); if(res.success) bukaWorkspaceRAP('RAP_Awal', activeWorkspaceData.projectInfo.Project_ID); else { hideLoading(); alert(res.message); } } }


// ===== MATERIAL TAMBAHAN: kebutuhan material di luar RAP Awal. Tanpa premi, tidak masuk TOTAL RAP. =====
// Diinput di sini (bagian bawah halaman), tampil read-only di RAP Belanja. Kekurangannya dibeli lewat Barang Masuk 'Untuk Project'.
function bagianTambahanRa() {
    const tb = activeWorkspaceData.rapTambahan, rp = n => 'Rp ' + (n || 0).toLocaleString('id-ID');
    let h = `<div id="ra-tambahan" class="mt-8 border-t-2 pt-4${tb && !tb.length ? ' no-print' : ''}${raTab !== 'Material' ? ' hidden print:block' : ''}"><div class="flex flex-wrap justify-between items-center gap-2 mb-3"><h4 class="font-bold text-lg text-orange-700"><i class="fas fa-plus-circle mr-2"></i>Material Tambahan <span class="text-xs font-normal text-gray-500">(di luar RAP Awal, tanpa premi)</span></h4>`;
    if (tb) h += `<button type="button" id="btn-tambah-mat" onclick="bukaFormTambahanRa()" class="no-print bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2 rounded text-sm"><i class="fas fa-plus mr-1"></i>Tambah Material</button>`;
    h += `</div>`;
    if (tb === null) return h + `<div id="info-sql-tambahan" class="no-print bg-amber-50 border border-amber-300 text-amber-900 text-sm p-2 rounded no-print"><i class="fas fa-info-circle mr-1"></i>Fitur ini belum aktif. Jalankan file <b>supabase-rap-tambahan.sql</b> di Supabase SQL Editor satu kali.</div></div>`;
    const total = tb.reduce((t, r) => t + (parseFloat(r.Total_Harga) || 0), 0);
    h += `<table class="w-full text-sm border-collapse mb-2"><thead><tr class="bg-orange-100 text-left"><th class="p-2 border">Material</th><th class="p-2 border">Qty</th><th class="p-2 border">Harga</th><th class="p-2 border">Total</th><th class="p-2 border text-center no-print">Aksi</th></tr></thead><tbody id="ra-tamb-body">`;
    h += tb.length ? tb.map(r => `<tr class="border-b"><td class="p-2 border">${escRap(r.Nama_Item)}</td><td class="p-2 border">${escRap(r.Qty)} ${escRap(r.Satuan)}</td><td class="p-2 border">${rp(parseFloat(r.Harga_Satuan) || 0)}</td><td class="p-2 border font-bold">${rp(parseFloat(r.Total_Harga) || 0)}</td><td class="p-2 border text-center no-print"><button type="button" class="btn-edit-tamb text-blue-600 mr-3" onclick="bukaFormTambahanRa('${r.rowIndex}')"><i class="fas fa-edit"></i></button><button type="button" class="btn-hapus-tamb text-red-600" onclick="hapusTambahanRa('${r.rowIndex}')"><i class="fas fa-trash"></i></button></td></tr>`).join('') : `<tr><td colspan="5" class="p-4 border text-center text-gray-500">Belum ada material tambahan.</td></tr>`;
    h += `<tr class="bg-orange-50 font-bold"><td colspan="3" class="p-2 border text-right">Subtotal Material Tambahan</td><td class="p-2 border" id="ra-tamb-total">${rp(total)}</td><td class="p-2 border no-print"></td></tr></tbody></table><p class="text-xs text-gray-500">Tidak ada premi dan tidak masuk TOTAL RAP di atas. Muncul di RAP Belanja sebagai bagian terpisah.</p>`;
    h += `<div id="modal-tambahan" class="no-print fixed inset-0 bg-black/50 items-center justify-center z-50" style="display:none"><div class="bg-white rounded-lg p-5 w-full max-w-md mx-3"><h4 class="font-bold text-orange-700 mb-3" id="tamb-judul">Tambah Material</h4><input type="hidden" id="tamb-rowIndex"><div class="relative mb-3"><label class="block text-xs font-semibold mb-1">Nama Material (pilih dari master)</label><input type="text" id="tamb-nama" onkeyup="cariMasterTambahanRa()" class="w-full border p-2 rounded text-sm" autocomplete="off"><ul id="tamb-search" class="hidden absolute z-10 bg-white border w-full max-h-40 overflow-y-auto shadow"></ul></div><div class="grid grid-cols-3 gap-3 mb-4"><div><label class="block text-xs font-semibold mb-1">Qty</label><input type="number" id="tamb-qty" min="0" step="any" class="w-full border p-2 rounded text-sm"></div><div><label class="block text-xs font-semibold mb-1">Satuan</label><input type="text" id="tamb-satuan" readonly class="w-full border p-2 rounded text-sm bg-gray-100"></div><div><label class="block text-xs font-semibold mb-1">Harga</label><input type="number" id="tamb-harga" min="0" step="any" class="w-full border p-2 rounded text-sm"></div></div><div class="flex gap-2"><button type="button" id="btn-simpan-tamb" onclick="simpanTambahanRa()" class="flex-1 bg-orange-500 text-white font-bold py-2 rounded text-sm">Simpan</button><button type="button" onclick="closeModal('modal-tambahan')" class="flex-1 bg-gray-200 font-bold py-2 rounded text-sm">Batal</button></div></div></div></div>`;
    return h;
}
function bukaFormTambahanRa(rIdx) {
    const d = rIdx ? activeWorkspaceData.rapTambahan.find(r => r.rowIndex == rIdx) : null;
    document.getElementById('tamb-rowIndex').value = d ? d.rowIndex : '';
    document.getElementById('tamb-nama').value = d ? d.Nama_Item : ''; document.getElementById('tamb-qty').value = d ? d.Qty : '';
    document.getElementById('tamb-satuan').value = d ? d.Satuan : ''; document.getElementById('tamb-harga').value = d ? (parseFloat(d.Harga_Satuan) || 0) : '';
    document.getElementById('tamb-judul').innerText = d ? 'Edit Material Tambahan' : 'Tambah Material'; document.getElementById('tamb-search').classList.add('hidden');
    document.getElementById('modal-tambahan').style.display = 'flex';
}
function cariMasterTambahanRa() {
    const inp = document.getElementById('tamb-nama').value.toLowerCase(), ul = document.getElementById('tamb-search'); ul.innerHTML = '';
    if (!inp) { ul.classList.add('hidden'); return; }
    const fil = masterMaterial.filter(i => String(i.Nama_Item || '').toLowerCase().includes(inp));
    if (!fil.length) { ul.classList.remove('hidden'); ul.innerHTML = `<li class="p-2 text-sm text-red-700 bg-red-50"><i class="fas fa-exclamation-triangle mr-1"></i>${pesanTidakAdaRa('Material')}</li>`; return; }
    ul.classList.remove('hidden');
    fil.forEach(i => {
        let s = (i.Satuan_Standar || i.Satuan || '').toString().trim(); s = s.substring(s.indexOf(' ') + 1) || s;
        const h = parseInt((i.Harga_Estimasi || 0).toString().replace(/[^0-9-]/g, '')) || 0;
        const li = document.createElement('li'); li.className = 'p-2 border-b cursor-pointer hover:bg-orange-100 text-sm'; li.innerHTML = `<strong>${escRap(i.Nama_Item)}</strong> <span class="text-xs">(Rp ${h.toLocaleString('id-ID')} / ${escRap(s)})</span>`;
        li.onclick = () => { document.getElementById('tamb-nama').value = i.Nama_Item; document.getElementById('tamb-harga').value = h; document.getElementById('tamb-satuan').value = s; ul.classList.add('hidden'); document.getElementById('tamb-qty').focus(); };
        ul.appendChild(li);
    });
}
async function simpanTambahanRa() {
    const rIdx = document.getElementById('tamb-rowIndex').value, pId = activeWorkspaceData.projectInfo.Project_ID, nm = document.getElementById('tamb-nama').value.trim();
    const qty = parseFloat(document.getElementById('tamb-qty').value) || 0, hrg = parseFloat(document.getElementById('tamb-harga').value) || 0, sat = document.getElementById('tamb-satuan').value;
    if (!nm || qty <= 0) return alert('Nama dan Qty wajib diisi!');
    if (!masterMaterial.some(i => i.Nama_Item === nm)) return alert(pesanTidakAdaRa('Material'));
    if (activeWorkspaceData.rapTambahan.some(r => r.Nama_Item === nm && String(r.rowIndex) !== String(rIdx))) return alert('Material ini sudah ada di Material Tambahan. Edit baris yang ada.');
    showLoading('Menyimpan Material Tambahan...');
    const row = [rIdx ? activeWorkspaceData.rapTambahan.find(r => r.rowIndex == rIdx).ID_Tambahan : 'RT-' + new Date().getTime(), pId, nm, sat, hrg, qty, qty * hrg];
    const res = rIdx ? await apiUpdateMaster('Data_RAP_Tambahan', rIdx, row) : await apiSaveMaster('Data_RAP_Tambahan', row);
    if (res.success) bukaWorkspaceRAP('RAP_Awal', pId); else { hideLoading(); alert(res.message); }
}
async function hapusTambahanRa(rIdx) { if (confirm('Hapus material tambahan ini?')) { showLoading('Menghapus...'); const res = await apiDeleteMaster('Data_RAP_Tambahan', rIdx); if (res.success) bukaWorkspaceRAP('RAP_Awal', activeWorkspaceData.projectInfo.Project_ID); else { hideLoading(); alert(res.message); } } }
