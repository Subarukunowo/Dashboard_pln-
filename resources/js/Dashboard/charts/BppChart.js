import BaseChart from './BaseChart.js'
import { chartColors, getChartDefaults, styleShadcnDatasets } from '../utils/ThemeChart.js'

const yFmtRp = v => 'Rp ' + Number(Math.round(v)).toLocaleString('id-ID') + '/kWh'

export default class BppChart extends BaseChart {
    constructor(canvasId) {
        super()
        this.canvasId    = canvasId
        this.hjrCanvasId = 'bppHjrComparisonChart'
    }

    /**
     * Chart utama: BPP Konsolidasi vs BPP Internal
     */
    render(konsolidasi, internal, _hjr, labels, mode = 'trend') {
        const ctx = document.getElementById(this.canvasId)
        if (!ctx) return
        this.destroy(this.canvasId)

        const isSingle = mode === 'single'
        const type     = isSingle ? 'bar' : 'line'
        const c        = chartColors()
        const defaults = getChartDefaults(yFmtRp)

        const datasets = styleShadcnDatasets([
            {
                label:           'Konsolidasi',
                data:            konsolidasi,
                borderColor:     c.palette[0],
                backgroundColor: isSingle ? c.palette[0] : 'transparent',
                fill:            !isSingle,
            },
            {
                label:           'Internal',
                data:            internal,
                borderColor:     c.palette[1],
                backgroundColor: isSingle ? c.palette[1] : 'transparent',
                fill:            false,
            },
        ], type, ctx)

        this.charts[this.canvasId] = new Chart(ctx, {
            type,
            data: { labels, datasets },
            options: {
                ...defaults,
                plugins: {
                    ...defaults.plugins,
                    datalabels: { display: false },
                    tooltip: {
                        ...defaults.plugins.tooltip,
                        callbacks: {
                            label: context => {
                                const v = context.raw
                                return v == null
                                    ? `${context.dataset.label}: —`
                                    : `${context.dataset.label}: ${yFmtRp(v)}`
                            },
                        },
                    },
                },
            },
        })
    }

    /**
     * Chart perbandingan BPP vs HJR
     */
    renderHjrComparison(bppArr, hjrArr, labels, hjrLabel = 'HJR', mode = 'trend') {
        const canvas = document.getElementById(this.hjrCanvasId)
        if (!canvas) return
        this.destroy(this.hjrCanvasId)

        if (!hjrArr || hjrArr.every(v => v === null)) {
            canvas.closest('.chart-wrapper').style.display = 'none'
            canvas.closest('.chart-wrapper')?.previousElementSibling?.classList?.add('hjr-hidden')
            return
        }
        canvas.closest('.chart-wrapper').style.display = ''

        const isSingle = mode === 'single'
        const type     = isSingle ? 'bar' : 'line'
        const c        = chartColors()
        const defaults = getChartDefaults(yFmtRp)

        const datasets = styleShadcnDatasets([
            {
                label:           'BPP Konsolidasi',
                data:            bppArr,
                borderColor:     c.palette[0],
                backgroundColor: isSingle ? c.palette[0] : 'transparent',
                order:           1,
            },
            {
                label:           hjrLabel,
                data:            hjrArr,
                borderColor:     c.palette[2],
                backgroundColor: isSingle ? c.palette[2] : 'transparent',
                borderDash:      isSingle ? [] : [5, 4],
                order:           2,
            },
        ], type, canvas)

        this.charts[this.hjrCanvasId] = new Chart(canvas, {
            type,
            data: { labels, datasets },
            options: {
                ...defaults,
                plugins: {
                    ...defaults.plugins,
                    datalabels: { display: false },
                    tooltip: {
                        ...defaults.plugins.tooltip,
                        callbacks: {
                            label: context => {
                                const v = context.raw
                                return v == null
                                    ? `${context.dataset.label}: —`
                                    : `${context.dataset.label}: ${yFmtRp(v)}`
                            },
                        },
                    },
                },
            },
        })
    }

    destroyAll() {
        this.destroy(this.canvasId)
        this.destroy(this.hjrCanvasId)
    }
}
