export function renderPenjualanTable(labels, target, realisasi, isPersen) {
    const tbody = document.getElementById('penjualanTableBody')
    if (!tbody) return

    const fmt = v => {
        if (v === null || v === undefined) return '—'
        return isPersen ? v.toFixed(2) + '%' : (v / 1_000_000).toFixed(2) + ' jt kWh'
    }

    tbody.innerHTML = labels.map((bln, i) => {
        const t = target[i] ?? 0
        const r = realisasi[i] ?? 0
        const d = r - t
        const color = d >= 0 ? 'var(--accent-green)' : '#f44336'
        const sign = d > 0 ? '+' : ''
        const deltaText = d === 0 ? '—' : sign + fmt(d)
        return `<tr>
            <td style="padding:8px 10px; color:#888;">${bln}</td>
            <td style="padding:8px 10px; color:var(--accent-orange); text-align:right;">${fmt(t)}</td>
            <td style="padding:8px 10px; color:var(--accent-green); text-align:right;">${fmt(r)}</td>
            <td style="padding:8px 10px; color:${color}; font-weight:600; text-align:right;">${deltaText}</td>
        </tr>`
    }).join('')
}

export function renderPenjualanEditTable(data, labels, tarif, tahun) {
    const container = document.getElementById('penjualanEditContainer')
    if (!container || !data) return

    const d = tarif === 'JUMLAH'
        ? { target: data.bulanan?.target ?? [], realisasi: data.bulanan?.realisasi ?? [] }
        : data.perTarif?.[tarif]
    if (!d) return

    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content
    const isReadOnly = tahun < new Date().getFullYear()
    const disStyle = isReadOnly ? 'opacity:0.45; pointer-events:none;' : ''

    const rows = labels.map((bln, i) => {
        const mkInput = (val, tipeV, color) => `
            <input type="number" data-bulan="${i + 1}" data-tipe="${tipeV}"
                value="${val ?? ''}" placeholder="—" ${isReadOnly ? 'disabled' : ''}
                style="width:120px; padding:4px 6px; border-radius:4px;
                       border:1px solid ${isReadOnly ? '#2a2a2a' : '#333'};
                       background:#1a1a1a; color:${isReadOnly ? '#444' : color};
                       font-size:0.75rem; text-align:right;" />`
        return `<tr style="border-bottom:1px solid #2a2a2a; ${disStyle}">
            <td style="padding:7px 10px; color:#888; font-size:0.75rem; white-space:nowrap;">${bln}</td>
            <td style="padding:4px 6px;">${mkInput(d.target?.[i], 'target', '#ff9800')}</td>
            <td style="padding:4px 6px;">${mkInput(d.realisasi?.[i], 'realisasi', '#00ff88')}</td>
            <td style="padding:4px 6px; text-align:center;">
                ${isReadOnly
                    ? '<span style="font-size:0.7rem;color:#444;">Terkunci</span>'
                    : `<button data-bulan="${i + 1}" data-tahun="${tahun}"
                            style="padding:3px 10px; border-radius:4px; border:none; background:#ff9800;
                                   color:#000; font-size:0.7rem; cursor:pointer; font-weight:600;">Simpan</button>`}
            </td>
        </tr>`
    }).join('')

    container.innerHTML = `<table style="width:100%; border-collapse:collapse;">
        <thead style="position:sticky; top:0; background:#252525; z-index:1;">
            <tr style="font-size:0.65rem; text-transform:uppercase;">
                <th style="padding:10px; color:#888; text-align:left;">Bulan</th>
                <th style="padding:10px; color:#ff9800; text-align:right;">Target (kWh)</th>
                <th style="padding:10px; color:#00ff88; text-align:right;">Realisasi (kWh)</th>
                <th style="padding:10px; color:#aaa; text-align:center;">Aksi</th>
            </tr>
        </thead><tbody>${rows}</tbody></table>`

    if (isReadOnly) return
    container.removeEventListener('click', container._saveHandler)
    container._saveHandler = (e) => _handleSavePenjualanRow(e, container, tarif, csrfToken)
    container.addEventListener('click', container._saveHandler)
}

async function _handleSavePenjualanRow(e, container, tarif, csrfToken) {
    const btn = e.target.closest('button[data-bulan]')
    if (!btn) return
    const bulan = Number.parseInt(btn.dataset.bulan)
    const tahunV = Number.parseInt(btn.dataset.tahun)
    btn.textContent = 'Menyimpan...'
    btn.disabled = true

    const inputs = container.querySelectorAll(`input[data-bulan="${bulan}"]`)
    let success = true
    for (const input of inputs) {
        try {
            await _upsertPenjualanInput(input, tahunV, bulan, tarif, csrfToken)
        } catch {
            success = false
        }
    }

    btn.disabled = false
    btn.textContent = success ? 'Tersimpan' : 'Gagal'
    btn.style.background = success ? '#10b981' : '#ef4444'
    setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#ff9800' }, 2000)
}

async function _upsertPenjualanInput(input, tahunV, bulan, tarif, csrfToken) {
    const tipeV = input.dataset.tipe
    const nilai = input.value === '' ? null : Number.parseFloat(input.value)
    const checkRes = await fetch(
        `/api/v1/fact/penjualan?tahun=${tahunV}&bulan=${bulan}&sub_golongan_kode=${encodeURIComponent(tarif)}&tipe=${tipeV}&is_triwulan=0&is_akumulasi=0&per_page=1`,
        { headers: { Accept: 'application/json' } }
    )
    const existing = (await checkRes.json()).data?.data?.[0]

    if (existing) {
        const res = await fetch(`/api/v1/fact/penjualan/${existing.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken },
            body: JSON.stringify({ nilai_kwh: nilai }),
        })
        if (!res.ok) throw new Error()
        return
    }
    if (nilai === null) return

    const res = await fetch('/api/v1/fact/penjualan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken },
        body: JSON.stringify({ tahun: tahunV, bulan, tipe: tipeV, sub_golongan_kode: tarif, nilai_kwh: nilai, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }),
    })
    if (!res.ok) throw new Error()
}
