const GROWTH_METRICS = new Set(['pertumbuhan_yoy', 'growth'])

export function isGrowth(metrik) {
    return GROWTH_METRICS.has((metrik || '').toLowerCase())
}

export function isDayaVA(metrik) {
    return (metrik || '').toLowerCase() === 'daya_va'
}

export function toDisplayValue(v, metrik) {
    if (v === null || v === undefined || Number.isNaN(v)) return v
    return isDayaVA(metrik) ? v / 1000 : v
}

export function formatNilai(v, satuan, metrik) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—'
    const displayVal = toDisplayValue(v, metrik)
    const displaySat = isDayaVA(metrik) ? 'kVA' : satuan

    if (displaySat === '%') return displayVal.toFixed(2) + '%'
    if (displaySat === 'Rp' || displaySat === 'Rp/KWh') {
        return 'Rp ' + Math.abs(displayVal).toLocaleString('id-ID')
    }
    const abs = Math.abs(displayVal)
    if (abs >= 1e9) return (displayVal / 1e9).toFixed(2) + ' M'
    if (abs >= 1e6) return (displayVal / 1e6).toFixed(2) + ' Jt'
    if (abs >= 1e3) return (displayVal / 1e3).toFixed(1) + ' rb'
    return displayVal.toLocaleString('id-ID', { maximumFractionDigits: 2 })
}

export function renderHistorisTable(data, { satuan, growth, metrik }) {
    const thead = document.getElementById('histThead')
    const tbody = document.getElementById('histTbody')

    if (thead) {
        const cols = (data.datasets || []).map(d =>
            `<th style="color:${d.borderColor || '#fff'};min-width:100px;padding:9px 8px;">${d.label}</th>`
        ).join('')
        thead.innerHTML = `<tr>
            <th style="text-align:left;padding:9px 12px;position:sticky;left:0;background:var(--card,#111114);z-index:2;min-width:90px;">Periode</th>
            ${cols}
        </tr>`
    }

    if (!tbody) return
    if (!data.labels?.length) {
        tbody.innerHTML = '<tr><td colspan="99" style="text-align:center;padding:24px;color:var(--muted-foreground,#71717a);">Tidak ada data</td></tr>'
        return
    }

    tbody.innerHTML = data.labels.map((lbl, i) => _buildRowHtml(lbl, i, data.datasets || [], { satuan, growth, metrik })).join('')
}

function _buildRowHtml(lbl, i, datasets, { satuan, growth, metrik }) {
    const cells = datasets.map(d => {
        const v = d.data?.[i]
        let cell = '<span style="color:var(--muted-foreground,#71717a)">—</span>'
        if (v != null && !Number.isNaN(v)) {
            cell = growth
                ? `<span style="color:${v >= 0 ? 'var(--success,#10b981)' : 'var(--destructive,#ef4444)'};font-weight:600;">${v >= 0 ? '+' : ''}${v.toFixed(2)}%</span>`
                : formatNilai(v, satuan, metrik)
        }
        return `<td style="text-align:right;padding:7px 8px;color:var(--secondary-foreground,#e4e4e7);font-variant-numeric:tabular-nums;font-size:0.82rem;">${cell}</td>`
    }).join('')

    return `<tr><td style="padding:7px 12px;color:var(--foreground,#fafafa);position:sticky;left:0;background:var(--card,#111114);z-index:1;font-weight:600;">${lbl}</td>${cells}</tr>`
}
