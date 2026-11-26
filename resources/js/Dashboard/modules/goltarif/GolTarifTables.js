export function renderPieTable(golNama, nilaiGol) {
    const tbody = document.getElementById('tabelPieTarif')
    if (!tbody) return
    const total = nilaiGol.reduce((a, b) => a + b, 0)
    const fmtM  = v => { const [i, d] = (v / 1000).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d }
    tbody.innerHTML = golNama.map((g, i) => {
        const pct = total ? ((nilaiGol[i] / total) * 100).toFixed(1) : '0.0'
        return '<tr>' +
            '<td style="padding:8px 10px; color:#888; text-align:center;">' + g + '</td>' +
            '<td style="padding:8px 10px; text-align:center; color:var(--accent-green);">Rp ' + fmtM(nilaiGol[i]) + 'M</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#aaa;">' + pct + '%</td>' +
            '</tr>'
    }).join('')
}

export function renderRealisasiTable(data, labels) {
    const tbody = document.getElementById('tabelRealisasi')
    if (!tbody) return
    const fmtJ = v => { const [i, d] = (v / 1_000_000).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d }
    tbody.innerHTML = data.map((d, i) => {
        const c = d.delta >= 0 ? '#00ff88' : '#f44336'
        return '<tr>' +
            '<td style="padding:8px 10px; text-align:center;">' + (labels[i] ?? d.bulan) + '</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#ff9800;">Rp ' + fmtJ(d.target) + ' Jt</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#00ff88;">Rp ' + fmtJ(d.realisasi) + ' Jt</td>' +
            '<td style="padding:8px 10px; text-align:center; color:' + c + ';">Rp ' + fmtJ(d.delta) + ' Jt</td>' +
            '<td style="padding:8px 10px; text-align:center; color:' + c + ';">' + (d.pencapaian * 100).toFixed(2) + '%</td>' +
            '</tr>'
    }).join('')
}

export function renderDeltaTable(labels, delta) {
    const tbody = document.getElementById('tabelDeltaRealisasi')
    if (!tbody) return
    const fmtJ = v => { const [i, d] = (v / 1_000_000).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d }
    tbody.innerHTML = labels.map((bln, i) =>
        '<tr>' +
        '<td style="padding:8px 10px; text-align:center; color:#888;">' + bln + '</td>' +
        '<td style="padding:8px 10px; text-align:center; color:' + (delta[i] >= 0 ? '#00ff88' : '#f44336') + ';">Rp ' + fmtJ(delta[i]) + ' Jt</td>' +
        '</tr>'
    ).join('')
}

export function renderTotalTable(t, labels) {
    const tbody = document.getElementById('tabelTotal')
    if (!tbody) return
    const fmtT = v => { const [i, d] = (v / 1e9).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d }
    tbody.innerHTML = t.map((d, i) => {
        const c = d.deltaKwh >= 0 ? '#00ff88' : '#f44336'
        return '<tr>' +
            '<td style="padding:8px 10px; text-align:center;">' + (labels[i] ?? d.bulan) + '</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#555;">Rp ' + fmtT(d.targetLalu) + 'T</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#2196f3;">Rp ' + fmtT(d.realisasiLalu) + 'T</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#ff9800;">Rp ' + fmtT(d.targetIni) + 'T</td>' +
            '<td style="padding:8px 10px; text-align:center; color:#00ff88;">Rp ' + fmtT(d.realisasiIni) + 'T</td>' +
            '<td style="padding:8px 10px; text-align:center; color:' + c + ';">Rp ' + fmtT(d.deltaKwh) + 'T</td>' +
            '<td style="padding:8px 10px; text-align:center; color:' + c + ';">' + ((d.deltaPct - 1) * 100).toFixed(2) + '%</td>' +
            '</tr>'
    }).join('')
}

export function renderDeltaTotalTable(labels, delta) {
    const tbody = document.getElementById('tabelDeltaTotal')
    if (!tbody) return
    const fmtT = v => { const [i, d] = (v / 1e9).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d }
    tbody.innerHTML = labels.map((bln, i) =>
        '<tr>' +
        '<td style="padding:8px 10px; text-align:center; color:#888;">' + bln + '</td>' +
        '<td style="padding:8px 10px; text-align:center; color:' + (delta[i] >= 0 ? '#00ff88' : '#f44336') + ';">Rp ' + fmtT(delta[i]) + 'T</td>' +
        '</tr>'
    ).join('')
}

export function renderGrowthTable(labels, growthTarget, growthReal) {
    const tbody = document.getElementById('tabelPertumbuhan')
    if (!tbody) return
    tbody.innerHTML = labels.map((bln, i) =>
        '<tr>' +
        '<td style="padding:8px 10px; text-align:center; color:#888;">' + bln + '</td>' +
        '<td style="padding:8px 10px; text-align:center; color:#ff9800;">' + growthTarget[i].toFixed(2) + '%</td>' +
        '<td style="padding:8px 10px; text-align:center; color:#00ff88;">' + growthReal[i].toFixed(2) + '%</td>' +
        '</tr>'
    ).join('')
}

export function buildGolonganEditHtml(data, { golEditTahun, golEditBulan, tahun, bulanLabels, isReadOnly }) {
    const isDataTahunIni = golEditTahun === tahun
    const tahunOptions = [tahun - 1, tahun].map(y => `<option value="${y}" ${y === golEditTahun ? 'selected' : ''}>${y}</option>`).join('')
    const bulanOptions = bulanLabels.map((b, i) => `<option value="${i}" ${i === golEditBulan ? 'selected' : ''}>${b}</option>`).join('')

    const filterHtml = `
        <div style="display:flex; gap:8px; align-items:center; padding:8px 10px; background:var(--secondary,#18181b); border-bottom:1px solid var(--border-color,#27272a);">
            <label style="font-size:0.7rem; color:#888;">Tahun</label>
            <select id="golEditFilterTahun" style="font-size:0.75rem; padding:3px 6px;">${tahunOptions}</select>
            <label style="font-size:0.7rem; color:#888;">Bulan</label>
            <select id="golEditFilterBulan" style="font-size:0.75rem; padding:3px 6px;">${bulanOptions}</select>
            ${isReadOnly ? '<span style="font-size:0.7rem; padding:3px 8px; border-radius:10px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); color:#f59e0b;">Tahun lalu — hanya baca</span>' : ''}
        </div>`

    const headHtml = `<thead style="position:sticky;top:0;background:var(--secondary,#18181b);z-index:1;">
        <tr style="font-size:0.65rem;text-transform:uppercase;">
            <th style="padding:8px 10px;color:#888;text-align:left;">Golongan</th>
            <th style="padding:8px 10px;color:#ff9800;text-align:left;">Target (Rp)</th>
            <th style="padding:8px 10px;color:#00ff88;text-align:left;">Realisasi (Rp)</th>
            <th style="padding:8px 10px;color:#aaa;text-align:center;">Aksi</th>
        </tr>
    </thead>`

    const getVal = (g, tipe) => isDataTahunIni
        ? (tipe === 'target' ? g.targetIniBul?.[golEditBulan] : g.realisasiIniBul?.[golEditBulan])
        : (tipe === 'target' ? g.targetLaluBul?.[golEditBulan] : g.realisasiLaluBul?.[golEditBulan])

    const rows = data.golongan.map((g, ri) => _buildGolRowHtml(g, ri, getVal(g, 'target') ?? '', getVal(g, 'realisasi') ?? '', isReadOnly)).join('')

    return filterHtml + `<table style="width:100%;border-collapse:collapse;">${headHtml}<tbody>${rows}</tbody></table>`
}

function _buildGolRowHtml(g, ri, tVal, rVal, isReadOnly) {
    const disStyle = isReadOnly ? 'opacity:0.45; pointer-events:none;' : ''
    const mkInput = (val, field, color) => `<input type="number" data-row="${ri}" data-field="${field}" value="${val}" placeholder="—" ${isReadOnly ? 'disabled' : ''} style="width:140px;padding:4px 6px;border-radius:4px;border:1px solid var(--input-border,#333);background:var(--background,#09090b);color:${isReadOnly ? '#666' : color};font-size:0.75rem;text-align:right;" />`

    return `<tr style="border-bottom:1px solid var(--border-color,#27272a);${disStyle}" data-gol="${g.kode}">
        <td style="padding:8px 10px;color:#888;font-size:0.75rem;white-space:nowrap;">${g.nama}</td>
        <td style="padding:4px 6px;">${mkInput(tVal, 'nilai_target', '#ff9800')}</td>
        <td style="padding:4px 6px;">${mkInput(rVal, 'nilai_realisasi', '#00ff88')}</td>
        <td style="padding:4px 6px;text-align:center;">
            <button id="btnSaveGolTarifGol_${ri}" data-row="${ri}" ${isReadOnly ? 'disabled' : ''} style="padding:3px 10px;border-radius:4px;border:none;background:${isReadOnly ? '#2a2a2a' : '#f59e0b'};color:${isReadOnly ? '#666' : '#09090b'};font-size:0.7rem;cursor:${isReadOnly ? 'not-allowed' : 'pointer'};font-weight:600;">
                ${isReadOnly ? 'Terkunci' : 'Simpan'}
            </button>
        </td>
    </tr>`
}
