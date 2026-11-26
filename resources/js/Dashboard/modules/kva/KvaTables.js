export function renderBarTable(labels, r, rl) {
    const tbody = document.getElementById('kvaSideTable')
    if (!tbody) return
    const fmt = v => (v || 0).toLocaleString('id-ID')
    tbody.innerHTML = labels.map((bln, i) => {
        const d = (rl[i] || 0) - (r[i] || 0)
        return `<tr><td>${bln}</td><td style="color:#ff9800;">${fmt(r[i])}</td><td style="color:var(--accent-green);">${fmt(rl[i])}</td><td style="color:${d >= 0 ? 'var(--accent-green)' : '#f44336'}; font-weight:600;">${d >= 0 ? '+' : ''}${fmt(d)}</td></tr>`
    }).join('')
}

export function renderDeltaTable(labels, delta) {
    const tbody = document.getElementById('tabelKvaDelta')
    if (!tbody) return
    const fmt = v => (v || 0).toLocaleString('id-ID')
    tbody.innerHTML = labels.map((bln, i) => `<tr><td>${bln}</td><td style="color:${delta[i] >= 0 ? '#00ff88' : '#f44336'}; font-weight:600;">${delta[i] >= 0 ? '+' : ''}${fmt(delta[i])}</td></tr>`).join('')
}

export function renderPieTable(labels, data) {
    const tbody = document.getElementById('kvaPieTable')
    if (!tbody) return
    const total = data.reduce((a, b) => a + b, 0)
    tbody.innerHTML = labels.map((lbl, i) => {
        const pct = total ? ((data[i] / total) * 100).toFixed(1) : '0.0'
        return `<tr><td>${lbl}</td><td style="color:var(--accent-green);">${(data[i] || 0).toLocaleString('id-ID')}</td><td style="color:#aaa;">${pct}%</td></tr>`
    }).join('')
}

export function renderGolTable(labels, target, real) {
    const tbody = document.getElementById('tabelKvaGol')
    if (!tbody) return
    const fmt = v => (v || 0).toLocaleString('id-ID')
    tbody.innerHTML = labels.map((lbl, i) => `<tr><td>${lbl}</td><td style="color:#ff9800;">${fmt(target[i])}</td><td style="color:#2196f3;">${fmt(real[i])}</td></tr>`).join('')
}

export function renderPerbandinganTable(p, labels, akum) {
    const tbody = document.getElementById('kvaPerbandinganSideTable')
    if (!tbody) return
    const fmt = v => (v / 1000).toFixed(1)
    tbody.innerHTML = p.map((d, i) => {
        const delta = akum ? d.deltaAkumKva : d.deltaKva
        return `<tr>
            <td>${labels[i] ?? d.bulan}</td>
            <td style="color:#555;">${fmt(akum ? d.akum2024 : d.target2024)}</td>
            <td style="color:#2196f3;">${fmt(akum ? d.realisasiAkum2024 : d.realisasi2024)}</td>
            <td style="color:#ff9800;">${fmt(akum ? d.akum2025 : d.target2025)}</td>
            <td style="color:var(--accent-green);">${fmt(akum ? d.realisasiAkum2025 : d.realisasi2025)}</td>
            <td style="color:${delta >= 0 ? 'var(--accent-green)' : '#f44336'}; font-weight:600;">${delta >= 0 ? '+' : ''}${fmt(delta)}</td>
        </tr>`
    }).join('')
}

export function renderDeltaPerbandinganTable(labels, delta) {
    const tbody = document.getElementById('tabelKvaDeltaPerbandingan')
    if (!tbody) return
    const fmt = v => (v / 1000).toFixed(1)
    tbody.innerHTML = labels.map((bln, i) => `<tr><td>${bln}</td><td style="color:${delta[i] >= 0 ? '#00ff88' : '#f44336'}; font-weight:600;">${delta[i] >= 0 ? '+' : ''}${fmt(delta[i])}</td></tr>`).join('')
}

export function renderRkapTable(data) {
    const tbody = document.getElementById('tabelRkapKva')
    if (!tbody || !data.rkapData) return
    tbody.innerHTML = data.rkapData.map(d => `<tr>
        <td>${d.golongan}</td>
        <td>${d.targetTw1.toFixed(2)}</td><td>${d.targetTw2.toFixed(2)}</td><td>${d.targetTw3.toFixed(2)}</td><td>${d.targetTw4.toFixed(2)}</td><td>${d.targetTotal.toFixed(2)}</td>
        <td>${d.realTw1.toFixed(2)}</td><td>${d.realTw2.toFixed(2)}</td><td>${d.realTw3.toFixed(2)}</td><td>${d.realTw4.toFixed(2)}</td><td>${d.realTotal.toFixed(2)}</td>
        <td style="color:${d.pencapaian >= 1 ? '#00ff88' : '#f44336'}">${(d.pencapaian * 100).toFixed(2)}%</td>
    </tr>`).join('')
}

export function renderPerbandinganDetailTable(data, labels, akum) {
    const tbody = document.getElementById('tabelPerbandinganKva')
    if (!tbody || !data.perbandinganData) return
    const fmt    = v => (v / 1000).toFixed(2) + ' kVA'
    const fmtPct = v => (v * 100).toFixed(2) + '%'
    tbody.innerHTML = data.perbandinganData.map((d, i) => `<tr>
        <td>${labels[i] ?? d.bulan}</td>
        <td style="color:#555;">${fmt(akum ? d.akum2024 : d.target2024)}</td>
        <td style="color:#2196f3;">${fmt(akum ? d.realisasiAkum2024 : d.realisasi2024)}</td>
        <td style="color:#ff9800;">${fmt(akum ? d.akum2025 : d.target2025)}</td>
        <td style="color:var(--accent-green);">${fmt(akum ? d.realisasiAkum2025 : d.realisasi2025)}</td>
        <td style="color:${d.deltaKva >= 0 ? '#00ff88' : '#f44336'}">${fmt(akum ? d.deltaAkumKva : d.deltaKva)}</td>
        <td style="color:${d.deltaKva >= 0 ? '#00ff88' : '#f44336'}">${fmtPct(akum ? d.deltaAkumPct : d.deltaPct)}</td>
        <td>${fmtPct(d.pencapaianTarget)}</td>
        <td>${fmtPct(d.pencapaianRealisasi)}</td>
    </tr>`).join('')
}

export function buildGolonganKvaEditHtml(data, { bulanIdx, isReadOnly }) {
    const headers = ['Golongan', 'Target Akum KVA', 'Realisasi Akum KVA']
    const headCols = headers.map((h, i) => `<th style="padding:8px 10px;color:${i === 1 ? '#ff9800' : i === 2 ? '#00ff88' : '#888'};text-align:left;">${h}</th>`).join('')
    const headHtml = `<thead style="position:sticky;top:0;background:var(--secondary,#18181b);z-index:1;"><tr style="font-size:0.65rem;text-transform:uppercase;">${headCols}<th style="padding:8px 10px;color:#aaa;text-align:center;">Aksi</th></tr></thead>`

    const disStyle = isReadOnly ? 'opacity:0.45; pointer-events:none;' : ''
    const mkInput = (ri, val, field, color) => `<input type="number" data-row="${ri}" data-field="${field}" value="${val}" placeholder="—" ${isReadOnly ? 'disabled' : ''} style="width:110px;padding:4px 6px;border-radius:4px;border:1px solid var(--input-border,#333);background:var(--background,#09090b);color:${isReadOnly ? '#666' : color};font-size:0.75rem;text-align:right;" />`

    const rows = data.golongan.map((gol, ri) => `<tr style="border-bottom:1px solid var(--border-color,#27272a);${disStyle}" data-gol="${gol}">
        <td style="padding:8px 10px;color:#888;font-size:0.75rem;white-space:nowrap;">${gol.replace(/ \(.\) ?/, '')}</td>
        <td style="padding:4px 6px;">${mkInput(ri, data.targetGolAkum?.[gol]?.[bulanIdx] ?? '', 'nilai_kva_target', '#ff9800')}</td>
        <td style="padding:4px 6px;">${mkInput(ri, data.realisasiGolAkum?.[gol]?.[bulanIdx] ?? '', 'nilai_kva_realisasi', '#00ff88')}</td>
        <td style="padding:4px 6px;text-align:center;">
            <button id="btnSaveKvaGol_${ri}" data-row="${ri}" ${isReadOnly ? 'disabled' : ''} style="padding:3px 10px;border-radius:4px;border:none;background:${isReadOnly ? '#2a2a2a' : '#f59e0b'};color:${isReadOnly ? '#666' : '#09090b'};font-size:0.7rem;cursor:${isReadOnly ? 'not-allowed' : 'pointer'};font-weight:600;">
                ${isReadOnly ? 'Terkunci' : 'Simpan'}
            </button>
        </td>
    </tr>`).join('')

    return `<table style="width:100%;border-collapse:collapse;">${headHtml}<tbody>${rows}</tbody></table>`
}
