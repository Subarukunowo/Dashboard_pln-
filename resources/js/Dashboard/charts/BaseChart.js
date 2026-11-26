/**
 * BaseChart.js — Base class untuk semua chart Dashboard PLN Batam
 * Menggunakan shadcn Chart design system via ThemeChart.js.
 */

import { chartColors, chartPalette, getChartDefaults, mapShadcnColor, styleShadcnDatasets } from '../utils/ThemeChart.js'

function makeDatalabelsConfig(yFmt) {
    const c = chartColors()
    return {
        display: 'auto',
        color: c.datalabel,
        font: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", size: 9, weight: '600' },
        anchor: 'end',
        align: 'end',
        offset: 2,
        clip: true,
        formatter: (value) => {
            if (value === null || value === undefined) return ''
            if (yFmt) return yFmt(value)
            const abs = Math.abs(value)
            if (abs >= 1_000_000_000) return (value / 1_000_000_000).toFixed(1) + 'M'
            if (abs >= 1_000_000) return (value / 1_000_000).toFixed(1) + 'jt'
            if (abs >= 1_000) return (value / 1_000).toFixed(1) + 'k'
            return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })
        },
    }
}

export default class BaseChart {
    constructor() { this.charts = {} }

    destroy(id) {
        if (this.charts[id]) { this.charts[id].destroy(); delete this.charts[id] }
    }

    /** Bar / Line / Area — dengan styling shadcn/ui Chart */
    make(id, type, labels, datasets, yFmt = null, showLabels = false) {
        const ctx = document.getElementById(id)
        if (!ctx) return
        this.destroy(id)

        const defaults = getChartDefaults(yFmt)
        const styledDatasets = styleShadcnDatasets(datasets, type, ctx)

        const datalabelsCfg = showLabels ? makeDatalabelsConfig(yFmt) : { display: false }
        if (type === 'line' && showLabels) { datalabelsCfg.anchor = 'top'; datalabelsCfg.align = 'top' }

        this.charts[id] = new Chart(ctx, {
            type,
            data: { labels, datasets: styledDatasets },
            options: {
                ...defaults,
                plugins: {
                    ...defaults.plugins,
                    datalabels: datalabelsCfg,
                },
            },
        })
    }

    bar(id, labels, datasets, yFmt = null, showLabels = false) {
        this.make(id, 'bar', labels, datasets, yFmt, showLabels)
    }

    line(id, labels, datasets, yFmt = null, showLabels = false) {
        this.make(id, 'line', labels, datasets, yFmt, showLabels)
    }

    pie(id, labels, data, colors = null, tooltipFmt = null, legendLabelsCfg = null) {
        const ctx = document.getElementById(id)
        if (!ctx) return
        this.destroy(id)

        const c = chartColors()
        const basePalette = colors ? colors.map(mapShadcnColor) : chartPalette()
        const finalLegendLabels = legendLabelsCfg
            ? { ...legendLabelsCfg, color: c.legend, pointStyle: 'rectRounded', boxWidth: 8, boxHeight: 8 }
            : this._defaultPieLegendLabels(c)

        this.charts[id] = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: basePalette,
                    borderColor: c.card,
                    borderWidth: 3,
                    borderRadius: 4,
                    spacing: 2,
                    hoverOffset: 6,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '68%',
                animation: { duration: 300 },
                plugins: {
                    legend: { position: 'right', labels: finalLegendLabels },
                    tooltip: {
                        backgroundColor: c.tooltip_bg,
                        titleColor: c.tooltip_fg,
                        bodyColor: c.tooltip_sub,
                        borderColor: c.border,
                        borderWidth: 1,
                        cornerRadius: 8,
                        padding: 10,
                        usePointStyle: true,
                        caretSize: 0,
                        callbacks: { label: tooltipFmt ?? ((context) => this._defaultPieTooltip(context)) },
                    },
                    datalabels: {
                        display: true,
                        color: '#ffffff',
                        font: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", size: 9, weight: '700' },
                        formatter: (value, context) => this._defaultPieDataLabel(value, context),
                    },
                },
            },
        })
    }

    _sumValues(arr) {
        let total = 0
        for (const v of arr) total += Number(v || 0)
        return total
    }

    _defaultPieTooltip(context) {
        const total = this._sumValues(context.dataset.data)
        const pct = total ? ((context.raw / total) * 100).toFixed(1) : 0
        return `${context.label}: ${Number(context.raw).toLocaleString('id-ID')} (${pct}%)`
    }

    _defaultPieDataLabel(value, context) {
        const total = this._sumValues(context.dataset.data)
        const pct = total ? ((value / total) * 100) : 0
        return pct > 4 ? pct.toFixed(1) + '%' : ''
    }

    _defaultPieLegendLabels(c) {
        return {
            color: c.legend,
            font: { family: "'Plus Jakarta Sans', 'Inter', sans-serif", size: 11, weight: '500' },
            padding: 12,
            usePointStyle: true,
            pointStyle: 'rectRounded',
            boxWidth: 8,
            boxHeight: 8,
            generateLabels: (chart) => {
                const dataset = chart.data.datasets[0]
                const total = this._sumValues(dataset.data)
                return chart.data.labels.map((label, i) => {
                    const value = dataset.data[i]
                    const pct = total ? ((value / total) * 100).toFixed(1) : 0
                    const valStr = value >= 1_000_000_000 ? (value / 1_000_000_000).toFixed(1) + 'M'
                        : value >= 1_000_000 ? (value / 1_000_000).toFixed(1) + 'jt'
                            : value >= 1_000 ? (value / 1_000).toFixed(1) + 'k'
                                : Number(value).toLocaleString('id-ID', { maximumFractionDigits: 1 })
                    return {
                        text: `${label}  ${valStr} (${pct}%)`,
                        fillStyle: dataset.backgroundColor[i],
                        strokeStyle: dataset.backgroundColor[i],
                        fontColor: c.legend,
                        pointStyle: 'rectRounded',
                        hidden: false,
                        index: i,
                        datasetIndex: 0,
                    }
                })
            },
        }
    }
}
