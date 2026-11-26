import { apiPost, apiPut } from '@/Dashboard/utils/apiClient'

const COLORS = ['#ff9800', '#00ff88', '#2196f3', '#e91e63', '#9c27b0', '#00bcd4']
const BULAN_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export function renderJamNyalaSummaryTable(tbody, labels, datasets) {
    if (!tbody) return
    tbody.innerHTML = labels.map((bln, i) => {
        const cells = datasets.map((ds, j) => {
            const val = ds.data[i]
            return `<td style="padding:8px 10px; text-align:center; color:${COLORS[j % COLORS.length]}; font-weight:500;">
                ${val !== null && val !== undefined ? val.toFixed(0) : '—'}
            </td>`
        }).join('')
        return `<tr style="border-bottom:1px solid #333;">
            <td style="padding:8px 10px; color:#888; font-size:0.75rem; text-align:center;">${bln}</td>
            ${cells}
        </tr>`
    }).join('')
}

export function renderJamNyalaEditTable(tbody, mod) {
    const detail = mod.detailEdit
    if (!tbody || !detail) return

    tbody.innerHTML = BULAN_NAMES.map((nama, i) => {
        const tVal = detail.target?.[i]
        const rVal = detail.realisasi?.[i]
        return `<tr style="border-bottom:1px solid #2a2a2a;" data-bulan="${i + 1}">
            <td style="padding:8px 10px; font-size:0.8rem; color:#ccc;">${nama}</td>
            <td style="padding:4px 6px; text-align:center;">
                <input type="number" data-tipe="target" data-bulan="${i + 1}"
                    value="${tVal !== null && tVal !== undefined ? tVal : ''}" placeholder="—"
                    style="width:110px; text-align:center; padding:5px 6px; border-radius:4px;
                           border:1px solid #333; background:#1a1a1a; color:#ff9800; font-size:0.8rem;" />
            </td>
            <td style="padding:4px 6px; text-align:center;">
                <input type="number" data-tipe="realisasi" data-bulan="${i + 1}"
                    value="${rVal !== null && rVal !== undefined ? rVal : ''}" placeholder="—"
                    style="width:110px; text-align:center; padding:5px 6px; border-radius:4px;
                           border:1px solid #333; background:#1a1a1a; color:#00ff88; font-size:0.8rem;" />
            </td>
            <td style="padding:4px 6px; text-align:center;">
                <button data-bulan="${i + 1}"
                    style="padding:5px 14px; border-radius:4px; border:none; background:#ff9800;
                           color:#000; font-size:0.75rem; cursor:pointer; font-weight:600;">
                    Simpan
                </button>
            </td>
        </tr>`
    }).join('')

    tbody.removeEventListener('click', tbody._saveRowHandler)
    tbody._saveRowHandler = (e) => _handleSaveJamNyalaRow(e, tbody, mod)
    tbody.addEventListener('click', tbody._saveRowHandler)
}

async function _handleSaveJamNyalaRow(e, tbody, mod) {
    const btn = e.target.closest('button[data-bulan]')
    if (!btn) return
    const bulan = Number.parseInt(btn.dataset.bulan)
    const row = tbody.querySelector(`tr[data-bulan="${bulan}"]`)
    const ids = mod.detailEdit?.ids?.[bulan - 1] ?? { target: null, realisasi: null }

    btn.textContent = 'Menyimpan...'
    btn.disabled = true

    let ok = true
    for (const tipe of ['target', 'realisasi']) {
        const input = row.querySelector(`input[data-tipe="${tipe}"]`)
        const nilai = input.value === '' ? null : Number.parseFloat(input.value)
        const id = ids[tipe]
        try {
            if (id) {
                const res = await apiPut(`/api/v1/fact/jam-nyala/${id}`, { nilai_jam: nilai })
                if (!res.ok) ok = false
            } else if (nilai !== null) {
                const res = await apiPost('/api/v1/fact/jam-nyala', {
                    tahun: mod.tahunEdit, bulan, tipe,
                    golongan_kode: mod.golonganEdit, nilai_jam: nilai,
                    is_triwulan: 0, is_akumulasi: 0, sumber: 'manual',
                })
                if (!res.ok) ok = false
            }
        } catch {
            ok = false
        }
    }

    btn.disabled = false
    btn.textContent = ok ? 'Tersimpan' : 'Gagal'
    btn.style.background = ok ? '#10b981' : '#ef4444'
    setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#ff9800' }, 2000)

    await mod._loadDetailEdit()
    if (ok && mod._editState && mod._editOnChange) {
        await mod._fetchAndRender(mod.tahunEdit, 'realisasi', mod._editState, mod._editOnChange)
    }
}
