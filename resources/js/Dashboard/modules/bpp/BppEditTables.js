import { upsert, TAHUN_INI } from '../../utils/CrudHelper.js'

const API_BPP   = '/api/v1/fact/bpp'
const API_HJR   = '/api/v1/fact/hjr'
const BULAN_NAMA = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
const KATEGORI = [
    { key: 'BPP PEMBANGKIT',       tipe: 'pembangkit',    label: 'Pembangkit' },
    { key: 'BPP S.D TRANSMISI',     tipe: 'transmisi',     label: 'Transmisi' },
    { key: 'BPP S.D DISTRIBUSI TM', tipe: 'distribusi_tm', label: 'Distribusi TM' },
    { key: 'BPP S.D DISTRIBUSI TR', tipe: 'distribusi_tr', label: 'Distribusi TR' },
]

export function renderEditBppView(mod) {
    const container = document.getElementById('bppEditBppContainer')
    const tabBar    = document.getElementById('bppTabBar')
    if (!container || !mod.data) return

    const isReadOnly = mod._tahun < TAHUN_INI
    if (!mod._activeBppTab) mod._activeBppTab = KATEGORI[0].tipe
    const activeTab = mod._activeBppTab

    if (tabBar) {
        tabBar.innerHTML = KATEGORI.map(k => `<button data-bpptab="${k.tipe}" style="padding:5px 14px;border-radius:6px;border:none;cursor:pointer;font-size:0.72rem;font-weight:600;background:${k.tipe === activeTab ? 'var(--accent-orange,#f59e0b)' : 'rgba(255,255,255,0.06)'};color:${k.tipe === activeTab ? '#09090b' : '#888'};transition:all 0.15s;">${k.label}</button>`).join('')
        tabBar.querySelectorAll('[data-bpptab]').forEach(btn => btn.addEventListener('click', () => { mod._activeBppTab = btn.dataset.bpptab; renderEditBppView(mod) }))
    }

    const activeKat = KATEGORI.find(k => k.tipe === activeTab) ?? KATEGORI[0]
    const d = mod.data[activeKat.key]
    if (!d) {
        container.innerHTML = `<p style="color:#f44336;padding:12px;">Data untuk "${activeKat.label}" tidak ditemukan.</p>`
        return
    }

    container.innerHTML = _buildBppTableHtml(activeKat, d.konsolidasi ?? [], d.internal ?? [], isReadOnly)
    if (!isReadOnly) _bindBppSaveButtons(container, mod._tahun, activeKat.tipe)
}

function _buildBppTableHtml(activeKat, kons, intl, isReadOnly) {
    const dis = isReadOnly ? 'opacity:0.45;pointer-events:none;' : ''
    const mkInput = (i, val, field, color) => `<input type="number" data-row="${i}" data-field="${field}" value="${val ?? ''}" placeholder="—" ${isReadOnly ? 'disabled' : ''} style="width:110px;padding:4px 6px;border-radius:4px;border:1px solid var(--input-border,#333);background:var(--background,#09090b);color:${isReadOnly ? '#666' : color};font-size:0.75rem;text-align:right;" />`

    const rows = BULAN_NAMA.map((bln, i) => `<tr style="border-bottom:1px solid var(--border-color,#27272a);${dis}">
        <td style="padding:7px 10px;color:#888;font-size:0.75rem;white-space:nowrap;">${bln}</td>
        <td style="padding:4px 6px;">${mkInput(i, kons[i], 'nilai_konsolidasi', 'var(--accent-orange,#f59e0b)')}</td>
        <td style="padding:4px 6px;">${mkInput(i, intl[i], 'nilai_internal', 'var(--accent-green,#10b981)')}</td>
        <td style="padding:4px 6px;text-align:center;">
            <button id="btnSaveBpp_${activeKat.tipe}_${i}" ${isReadOnly ? 'disabled' : ''} style="padding:3px 10px;border-radius:4px;border:none;background:${isReadOnly ? '#2a2a2a' : '#f59e0b'};color:${isReadOnly ? '#666' : '#09090b'};font-size:0.7rem;cursor:${isReadOnly ? 'not-allowed' : 'pointer'};font-weight:600;">${isReadOnly ? 'Terkunci' : 'Simpan'}</button>
        </td>
    </tr>`).join('')

    return `<table style="width:100%;border-collapse:collapse;">
        <thead style="position:sticky;top:0;background:var(--secondary,#18181b);z-index:1;">
            <tr style="font-size:0.65rem;text-transform:uppercase;">
                <th style="padding:8px 10px;color:#888;text-align:left;">Bulan</th>
                <th style="padding:8px 10px;color:var(--accent-orange,#f59e0b);text-align:left;">BPP Konsolidasi</th>
                <th style="padding:8px 10px;color:var(--accent-green,#10b981);text-align:left;">BPP Internal</th>
                <th style="padding:8px 10px;color:#aaa;text-align:center;">Aksi</th>
            </tr>
        </thead><tbody>${rows}</tbody>
    </table>`
}

function _bindBppSaveButtons(container, tahun, jenisBpp) {
    BULAN_NAMA.forEach((_, i) => {
        const btn = document.getElementById(`btnSaveBpp_${jenisBpp}_${i}`)
        if (!btn) return
        btn.addEventListener('click', async () => {
            btn.textContent = 'Menyimpan...'; btn.disabled = true
            const values = {}
            container.querySelectorAll(`input[data-row="${i}"]`).forEach(inp => {
                values[inp.dataset.field] = inp.value === '' ? null : Number.parseFloat(inp.value)
            })
            try {
                const base = { tahun, bulan: i + 1, jenis_bpp: jenisBpp, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }
                if (values.nilai_konsolidasi !== null) await upsert(API_BPP, { tahun, bulan: i + 1, jenis_bpp: jenisBpp, versi: 'konsolidasi' }, { ...base, versi: 'konsolidasi', nilai_rpkwh: values.nilai_konsolidasi })
                if (values.nilai_internal    !== null) await upsert(API_BPP, { tahun, bulan: i + 1, jenis_bpp: jenisBpp, versi: 'internal' }, { ...base, versi: 'internal', nilai_rpkwh: values.nilai_internal })
                btn.textContent = 'Tersimpan'; btn.style.background = '#10b981'
            } catch {
                btn.textContent = 'Gagal'; btn.style.background = '#ef4444'
            } finally {
                btn.disabled = false
                setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#f59e0b' }, 2000)
            }
        })
    })
}

export function renderEditHjrView(mod) {
    const container = document.getElementById('bppEditHjrContainer')
    const tabBar    = document.getElementById('hjrTabBar')
    if (!container) return

    const isReadOnly = mod._tahun < TAHUN_INI
    if (!mod._activeHjrTab) mod._activeHjrTab = 'TR'
    const activeTab = mod._activeHjrTab

    if (tabBar) {
        tabBar.innerHTML = ['TR', 'TM'].map(t => `<button data-hjrtab="${t}" style="padding:5px 14px;border-radius:6px;border:none;cursor:pointer;font-size:0.72rem;font-weight:600;background:${t === activeTab ? 'var(--accent-blue,#38bdf8)' : 'rgba(255,255,255,0.06)'};color:${t === activeTab ? '#09090b' : '#888'};transition:all 0.15s;">HJR ${t}</button>`).join('')
        tabBar.querySelectorAll('[data-hjrtab]').forEach(btn => btn.addEventListener('click', () => { mod._activeHjrTab = btn.dataset.hjrtab; renderEditHjrView(mod) }))
    }

    const hjrArr = mod.hjrData?.[activeTab] ?? new Array(12).fill(null)
    const dis    = isReadOnly ? 'opacity:0.45;pointer-events:none;' : ''
    const rows   = BULAN_NAMA.map((bln, i) => `<tr style="border-bottom:1px solid var(--border-color,#27272a);${dis}">
        <td style="padding:7px 10px;color:#888;font-size:0.75rem;white-space:nowrap;">${bln}</td>
        <td style="padding:4px 6px;"><input type="number" data-row="${i}" value="${hjrArr[i] ?? ''}" placeholder="—" ${isReadOnly ? 'disabled' : ''} style="width:110px;padding:4px 6px;border-radius:4px;border:1px solid var(--input-border,#333);background:var(--background,#09090b);color:${isReadOnly ? '#666' : 'var(--accent-blue,#38bdf8)'};font-size:0.75rem;text-align:right;" /></td>
        <td style="padding:4px 6px;text-align:center;"><button id="btnSaveHjr_${activeTab}_${i}" ${isReadOnly ? 'disabled' : ''} style="padding:3px 10px;border-radius:4px;border:none;background:${isReadOnly ? '#2a2a2a' : '#f59e0b'};color:${isReadOnly ? '#666' : '#09090b'};font-size:0.7rem;cursor:${isReadOnly ? 'not-allowed' : 'pointer'};font-weight:600;">${isReadOnly ? 'Terkunci' : 'Simpan'}</button></td>
    </tr>`).join('')

    container.innerHTML = `<table style="width:100%;border-collapse:collapse;">
        <thead style="position:sticky;top:0;background:var(--secondary,#18181b);z-index:1;">
            <tr style="font-size:0.65rem;text-transform:uppercase;">
                <th style="padding:8px 10px;color:#888;text-align:left;">Bulan</th>
                <th style="padding:8px 10px;color:var(--accent-blue,#38bdf8);text-align:left;">HJR Rata-rata (${activeTab})</th>
                <th style="padding:8px 10px;color:#aaa;text-align:center;">Aksi</th>
            </tr>
        </thead><tbody>${rows}</tbody></table>`

    if (!isReadOnly) _bindHjrSaveButtons(container, mod._tahun, activeTab)
}

function _bindHjrSaveButtons(container, tahun, activeTab) {
    BULAN_NAMA.forEach((_, i) => {
        const btn = document.getElementById(`btnSaveHjr_${activeTab}_${i}`)
        if (!btn) return
        btn.addEventListener('click', async () => {
            btn.textContent = 'Menyimpan...'; btn.disabled = true
            const inp   = container.querySelector(`input[data-row="${i}"]`)
            const nilai = inp?.value === '' ? null : Number.parseFloat(inp?.value)
            try {
                if (nilai !== null) await upsert(API_HJR, { tahun, bulan: i + 1, tegangan: activeTab, is_triwulan: 0, is_akumulasi: 0 }, { tahun, bulan: i + 1, tegangan: activeTab, is_triwulan: 0, is_akumulasi: 0, nilai_rpkwh: nilai, sumber: 'manual' })
                btn.textContent = 'Tersimpan'; btn.style.background = '#10b981'
            } catch {
                btn.textContent = 'Gagal'; btn.style.background = '#ef4444'
            } finally {
                btn.disabled = false
                setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#f59e0b' }, 2000)
            }
        })
    })
}
