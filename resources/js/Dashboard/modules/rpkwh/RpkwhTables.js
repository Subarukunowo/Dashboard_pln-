const LABELS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']

export function renderKwhMainTable(data, akum) {
    const tbody = document.getElementById('kwhTableBody')
    if (!tbody) return
    const fmtGwh = v => v == null ? '—' : (v / 1_000_000).toFixed(2) + ' GWh'
    tbody.innerHTML = data.map(d => {
        const tLalu = akum ? d.targetAkumLalu    : d.targetLalu
        const rLalu = akum ? d.realisasiAkumLalu : d.realisasiLalu
        const tIni  = akum ? d.targetAkumIni     : d.targetIni
        const rIni  = akum ? d.realisasiAkumIni  : d.realisasiIni
        const sel   = (rIni ?? 0) - (tIni ?? 0)
        const c     = sel >= 0 ? 'var(--accent-green)' : '#f44336'
        const selCell = sel === 0 ? '—' : (sel >= 0 ? '+' : '') + fmtGwh(sel)
        return `<tr>
            <td style="padding:8px 10px;color:#888;">${d.bulan}</td>
            <td style="padding:8px 10px;color:#555;text-align:right;">${fmtGwh(tLalu)}</td>
            <td style="padding:8px 10px;color:#2196f3;text-align:right;">${fmtGwh(rLalu)}</td>
            <td style="padding:8px 10px;color:#ff9800;text-align:right;">${fmtGwh(tIni)}</td>
            <td style="padding:8px 10px;color:var(--accent-green);text-align:right;">${fmtGwh(rIni)}</td>
            <td style="padding:8px 10px;color:${c};font-weight:600;text-align:right;">${selCell}</td>
        </tr>`
    }).join('')
}

export function renderKwhDeltaTable(data, akum) {
    const tbody = document.getElementById('tabelKwhDelta')
    if (!tbody) return
    tbody.innerHTML = data.map(d => {
        const val = akum ? (d.deltaAkum ?? 0) : (d.deltaRpkwh ?? 0)
        return `<tr><td style="padding:8px 10px;color:#888;">${d.bulan}</td><td style="padding:8px 10px;color:${val >= 0 ? '#00ff88' : '#f44336'};font-weight:600;text-align:right;">${val >= 0 ? '+' : ''}${(val / 1_000_000).toFixed(2)} GWh</td></tr>`
    }).join('')
}

export function renderKwhPencapaianTable(data) {
    const tbody = document.getElementById('tabelKwhPencapaian')
    if (!tbody) return
    tbody.innerHTML = data.map(d => {
        const val = ((d.pencapaianTarget ?? 1) - 1) * 100
        return `<tr><td style="padding:8px 10px;color:#888;">${d.bulan}</td><td style="padding:8px 10px;color:${val >= 0 ? '#00ff88' : '#f44336'};font-weight:600;text-align:right;">${val >= 0 ? '+' : ''}${val.toFixed(1)}%</td></tr>`
    }).join('')
}

export function renderKwhPertumbuhanTable(data) {
    const tbody = document.getElementById('tabelKwhPertumbuhan')
    if (!tbody) return
    tbody.innerHTML = data.map(d => {
        const val = ((d.pencapaianRealisasi ?? 0) - 1) * 100
        return `<tr><td style="padding:8px 10px;color:#888;">${d.bulan}</td><td style="padding:8px 10px;color:${val >= 0 ? '#00ff88' : '#f44336'};font-weight:600;text-align:right;">${val >= 0 ? '+' : ''}${val.toFixed(1)}%</td></tr>`
    }).join('')
}

export function renderKwhRingkasanTable(data, akum) {
    const tbody = document.getElementById('tabelRingkasan')
    if (!tbody) return
    const fmtGwh = v => v == null ? '—' : (v / 1_000_000).toFixed(2)
    const fmtPct = v => v == null ? '—' : (v * 100).toFixed(1) + '%'
    tbody.innerHTML = data.map(d => {
        const delta  = akum ? (d.deltaAkum ?? 0)    : (d.deltaRpkwh ?? 0)
        const selPct = akum ? (d.deltaAkumPct ?? 0) : (d.deltaPct ?? 0)
        const pen    = d.pencapaianTarget   ?? 0
        const per    = (d.pencapaianRealisasi ?? 1) - 1
        return `<tr>
            <td style="padding:8px 10px;color:#888;">${d.bulan}</td>
            <td style="padding:8px 10px;color:#555;text-align:right;">${fmtGwh(akum ? d.targetAkumLalu : d.targetLalu)}</td>
            <td style="padding:8px 10px;color:#2196f3;text-align:right;">${fmtGwh(akum ? d.realisasiAkumLalu : d.realisasiLalu)}</td>
            <td style="padding:8px 10px;color:#ff9800;text-align:right;">${fmtGwh(akum ? d.targetAkumIni : d.targetIni)}</td>
            <td style="padding:8px 10px;color:var(--accent-green);text-align:right;">${fmtGwh(akum ? d.realisasiAkumIni : d.realisasiIni)}</td>
            <td style="padding:8px 10px;color:${delta >= 0 ? '#00ff88' : '#f44336'};font-weight:600;text-align:right;">${delta >= 0 ? '+' : ''}${(delta / 1_000_000).toFixed(2)}</td>
            <td style="padding:8px 10px;color:${delta >= 0 ? '#00ff88' : '#f44336'};text-align:right;">${fmtPct(selPct)}</td>
            <td style="padding:8px 10px;color:${pen >= 1 ? '#00ff88' : '#f44336'};text-align:right;">${fmtPct(pen)}</td>
            <td style="padding:8px 10px;color:${per >= 0 ? '#00ff88' : '#f44336'};text-align:right;">${per >= 0 ? '+' : ''}${fmtPct(per)}</td>
        </tr>`
    }).join('')
}

export function renderRencanaTable(r, rl) {
    const tbody = document.getElementById('rpkwhSideTable')
    if (!tbody) return
    tbody.innerHTML = LABELS.map((bln, i) => {
        const d = (rl[i] ?? 0) - (r[i] ?? 0)
        return `<tr><td>${bln}</td><td style="color:#ff9800;">${(r[i] ?? 0).toFixed(0)}</td><td style="color:var(--accent-green);">${(rl[i] ?? 0).toFixed(0)}</td><td style="color:${d >= 0 ? 'var(--accent-green)' : '#f44336'};font-weight:600;">${d >= 0 ? '+' : ''}${d.toFixed(0)}</td></tr>`
    }).join('')
}

export function renderDeltaRencanaTable(labels, delta) {
    const tbody = document.getElementById('tabelRpkwhDelta')
    if (!tbody) return
    tbody.innerHTML = labels.map((bln, i) => {
        const v = delta[i] ?? 0
        return `<tr><td>${bln}</td><td style="color:${v >= 0 ? '#00ff88' : '#f44336'};font-weight:600;">${v >= 0 ? '+' : ''}${v.toFixed(0)}</td></tr>`
    }).join('')
}

export function renderPieTable(labels, data) {
    const tbody = document.getElementById('rpkwhPieTable')
    if (!tbody) return
    const total = data.reduce((a, b) => a + (b ?? 0), 0)
    tbody.innerHTML = labels.map((lbl, i) => {
        const pct = total ? (((data[i] ?? 0) / total) * 100).toFixed(1) : '0.0'
        return `<tr><td>${lbl}</td><td style="color:var(--accent-green);">${(data[i] ?? 0).toFixed(0)}</td><td style="color:#aaa;">${pct}%</td></tr>`
    }).join('')
}

export function renderGrowthTable(golongan, growthData) {
    const tbody = document.getElementById('tabelGrowthRpkwh')
    if (!tbody) return
    tbody.innerHTML = LABELS.map((bln, i) =>
        '<tr><td>' + bln + '</td>' +
        golongan.map(g => {
            const val = growthData[g]?.[i] ?? 0
            return `<td style="color:${val >= 0 ? '#00ff88' : '#f44336'};">${(val * 100).toFixed(2)}%</td>`
        }).join('') + '</tr>'
    ).join('')
}

export function renderBppHjrTable(hjr, bpp) {
    const tbody = document.getElementById('tabelBppHjr')
    if (!tbody) return
    tbody.innerHTML = LABELS.map((bln, i) => {
        const hjrVal = hjr[i] ?? 0, bppVal = bpp[i] ?? 0, selisih = hjrVal - bppVal
        return `<tr><td>${bln}</td><td style="color:#2196f3;">${hjrVal.toLocaleString('id-ID')}</td><td style="color:#ff9800;">${bppVal.toLocaleString('id-ID')}</td><td style="color:${selisih >= 0 ? '#4caf50' : '#f44336'};font-weight:600;">${selisih >= 0 ? '+' : ''}${selisih.toLocaleString('id-ID')}</td></tr>`
    }).join('')
}

export function renderAnalisaTable(a, akum) {
    const tbody = document.getElementById('rpkwhAnalisaSideTable')
    if (!tbody) return
    tbody.innerHTML = a.map(d => {
        const delta = akum ? (d.deltaAkum ?? 0) : (d.deltaRpkwh ?? 0)
        return `<tr><td>${d.bulan}</td>
            <td style="color:#555;">${(akum ? (d.akumLalu ?? 0) : (d.targetLalu ?? 0)).toFixed(0)}</td>
            <td style="color:#2196f3;">${(akum ? (d.realisasiAkumLalu ?? 0) : (d.realisasiLalu ?? 0)).toFixed(0)}</td>
            <td style="color:#ff9800;">${(akum ? (d.akumIni ?? 0) : (d.targetIni ?? 0)).toFixed(0)}</td>
            <td style="color:var(--accent-green);">${(akum ? (d.realisasiAkumIni ?? 0) : (d.realisasiIni ?? 0)).toFixed(0)}</td>
            <td style="color:${delta >= 0 ? 'var(--accent-green)' : '#f44336'};font-weight:600;">${delta >= 0 ? '+' : ''}${delta.toFixed(0)}</td></tr>`
    }).join('')
}

export function renderAnalisaDeltaTable(labels, delta) {
    const tbody = document.getElementById('tabelRpkwhAnalisaDelta')
    if (!tbody) return
    tbody.innerHTML = labels.map((bln, i) => {
        const v = delta[i] ?? 0
        return `<tr><td>${bln}</td><td style="color:${v >= 0 ? '#00ff88' : '#f44336'};font-weight:600;">${v >= 0 ? '+' : ''}${v.toFixed(0)}</td></tr>`
    }).join('')
}

export function renderPersenTable(p) {
    const tbody = document.getElementById('tabelPersen')
    if (!tbody) return
    tbody.innerHTML = p.map(d =>
        `<tr><td>${d.bulan}</td><td style="color:#ff9800;">${(d.target ?? 0).toFixed(2)}</td><td style="color:var(--accent-green);">${(d.realisasi ?? 0).toFixed(2)}</td><td style="color:${(d.delta ?? 0) >= 0 ? '#00ff88' : '#f44336'};">${(d.delta ?? 0).toFixed(2)}</td></tr>`
    ).join('')
}

export function renderAnalisaDetailTable(a, akum) {
    const tbody = document.getElementById('tabelAnalisa')
    if (!tbody) return
    const fmtPct = v => ((v ?? 0) * 100).toFixed(2) + '%'
    tbody.innerHTML = a.map(d => {
        const dlt  = akum ? (d.deltaAkum    ?? 0) : (d.deltaRpkwh ?? 0)
        const dPct = akum ? (d.deltaAkumPct ?? 0) : (d.deltaPct   ?? 0)
        const c    = dlt >= 0 ? '#00ff88' : '#f44336'
        return `<tr><td>${d.bulan}</td>
            <td style="color:#555;">${(akum ? (d.akumLalu ?? 0) : (d.targetLalu ?? 0)).toFixed(2)}</td>
            <td style="color:#2196f3;">${(akum ? (d.realisasiAkumLalu ?? 0) : (d.realisasiLalu ?? 0)).toFixed(2)}</td>
            <td style="color:#ff9800;">${(akum ? (d.akumIni ?? 0) : (d.targetIni ?? 0)).toFixed(2)}</td>
            <td style="color:var(--accent-green);">${(akum ? (d.realisasiAkumIni ?? 0) : (d.realisasiIni ?? 0)).toFixed(2)}</td>
            <td style="color:${c};">${dlt.toFixed(2)}</td>
            <td style="color:${c};">${fmtPct(dPct - 1)}</td>
            <td>${fmtPct(d.pencapaianTarget   ?? 0)}</td>
            <td>${fmtPct(d.pencapaianRealisasi ?? 0)}</td></tr>`
    }).join('')
}
