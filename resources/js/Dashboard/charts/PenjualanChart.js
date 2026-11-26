import BaseChart from './BaseChart.js'
import { chartColors, getChartDefaults, styleShadcnDatasets } from '../utils/ThemeChart.js'

export default class PenjualanChart extends BaseChart {
    constructor(canvasId, tableBodyId = 'penjualanTableBody') {
        super()
        this.canvasId    = canvasId
        this.tableBodyId = tableBodyId
    }

    render(target, realisasi, labels, view = 'bulanan') {
        const ctx = document.getElementById(this.canvasId)
        if (!ctx) return
        this.destroy(this.canvasId)

        const isAccumulated = view === 'akumulasi' || view === 'persenAkumulasi'
        const isPersen      = view.includes('persen') || view.includes('Persen')
        const type          = isAccumulated ? 'line' : 'bar'
        const c             = chartColors()
        const yFmt          = isPersen ? v => Number(v).toFixed(1) + '%' : null
        const defaults      = getChartDefaults(yFmt)

        const rawDatasets = [
            ...(target.length > 0 ? [{
                label:           'Target Rencana',
                data:            target,
                backgroundColor: c.palette[0],
                borderColor:     c.palette[0],
                fill:            isAccumulated,
            }] : []),
            {
                label:           isPersen ? '% Realisasi' : 'Realisasi',
                data:            realisasi,
                backgroundColor: c.palette[1],
                borderColor:     c.palette[1],
                fill:            isAccumulated,
            },
        ]

        const datasets = styleShadcnDatasets(rawDatasets, type, ctx)

        this.charts[this.canvasId] = new Chart(ctx, {
            type,
            data: { labels, datasets },
            options: defaults,
        })

        this.renderTable(target, realisasi, labels, isPersen)
    }

    renderTable(target, realisasi, labels, isPersen = false) {
        const tbody = document.getElementById(this.tableBodyId)
        if (!tbody) return

        const fmt = isPersen
            ? v => (v ?? 0).toFixed(1) + '%'
            : v => (v ?? 0).toLocaleString('id-ID')

        tbody.innerHTML = labels.map((bulan, i) => {
            const t     = target[i] ?? 0
            const r     = realisasi[i] ?? 0
            const delta = r - t
            const color = delta >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'
            return `<tr>
                <td style="color:var(--text-secondary); font-size:0.75rem;">${bulan}</td>
                <td style="text-align:right; color:var(--text-secondary); font-variant-numeric:tabular-nums;">${fmt(t)}</td>
                <td style="text-align:right; color:var(--accent-green); font-weight:600; font-variant-numeric:tabular-nums;">${fmt(r)}</td>
                <td style="text-align:right; color:${color}; font-weight:600; font-variant-numeric:tabular-nums;">${delta >= 0 ? '+' : ''}${fmt(delta)}</td>
            </tr>`
        }).join('')
    }
}
