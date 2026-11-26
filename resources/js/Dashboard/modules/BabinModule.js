import { confirmAction, notify, renderEditTable, upsert, deleteByFilter, TAHUN_INI } from '../utils/CrudHelper.js'

const API = '/api/v1/fact/babin'

export default class BabinModule {
    constructor(chart, fetchByYear) {
        this.chart          = chart
        this.fetchByYear    = fetchByYear   // (tahun) => Promise<data>
        this._rawData       = null
        this._tahun         = TAHUN_INI
        this._tahunSekarang = TAHUN_INI
        this._editTahun     = TAHUN_INI
        this._editData      = null
    }

    _getLabels() {
        return [...document.querySelectorAll('#filterBulanBabin option')]
            .filter(o => o.value !== 'all')
            .map(o => o.textContent.trim())
    }

    render(data, state) {
        if (!data) return
        this._rawData       = data
        this._tahun         = data.tahun_efektif ?? state.tahun ?? TAHUN_INI
        this._tahunSekarang = data.tahun_sekarang ?? TAHUN_INI

        const warning = document.getElementById('babinWarning')
        if (warning) warning.style.display = (this._tahun < this._tahunSekarang) ? 'inline-block' : 'none'

        const area     = state.section === 'babin' ? 'interkoneksi' : 'sembulang'
        const isAkum   = state.view === 'akumulasi'
        const viewData = isAkum ? data.akumulasi[area] : data.bulanan[area]
        const yoyData  = data.growth_yoy[area]
        const histData = data.historis_yoy[area]
        const tahunIni  = this._tahun
        const tahunLalu = tahunIni - 1

        const sliceIdx  = (state.bulan && state.bulan !== 'all') ? Number.parseInt(state.bulan) + 1 : 12
        const labels    = this._getLabels().slice(0, sliceIdx)
        const target    = viewData.target.slice(0, sliceIdx)
        const realisasi = viewData.realisasi.slice(0, sliceIdx)
        const capaian   = viewData.capaian.slice(0, sliceIdx)
        const thnLalu   = (yoyData.tahun_lalu ?? []).slice(0, sliceIdx)

        this.chart.make('chartBabinBar', 'bar', labels, [
            { label: 'Realisasi ' + tahunLalu, data: thnLalu,   backgroundColor: '#2196f3' },
            { label: 'Target ' + tahunIni,     data: target,    backgroundColor: '#ff9800' },
            { label: 'Realisasi ' + tahunIni,  data: realisasi, backgroundColor: '#00ff88' },
        ], v => v == null ? '—' : (v / 1_000_000).toFixed(1) + ' jt kWh')

        const { delta, deltaColor } = this._buildDeltaSeries(realisasi, target)
        this.chart.make('chartBabinDelta', 'bar', labels, [
            { label: 'Delta (Realisasi - Target)', data: delta, backgroundColor: deltaColor },
        ], v => v == null ? '—' : (v / 1_000_000).toFixed(1) + ' jt kWh')

        this._renderPieSummary(data.akumulasi[area], sliceIdx)
        this._renderHistorisBar(histData)

        this._renderTable(labels, target, realisasi, thnLalu, delta, capaian)
        this._renderGrowthTable(histData)
        this._renderEditTable(this._editData ?? data, area)
    }

    _buildDeltaSeries(realisasi, target) {
        const delta = []
        const deltaColor = []
        for (let i = 0; i < realisasi.length; i++) {
            const val = realisasi[i] !== null && target[i] !== null ? realisasi[i] - target[i] : null
            delta.push(val)
            deltaColor.push(val === null ? '#555' : (val >= 0 ? '#00ff88' : '#f44336'))
        }
        return { delta, deltaColor }
    }

    _renderPieSummary(akumData, sliceIdx) {
        let lastAkumIdx = sliceIdx - 1
        for (let i = akumData.realisasi.length - 1; i >= 0; i--) {
            if (akumData.realisasi[i] != null) { lastAkumIdx = i; break }
        }
        const lastAkumReal = akumData.realisasi[lastAkumIdx] ?? 0
        const lastAkumTgt  = akumData.target[lastAkumIdx] ?? 0
        const lastLabel    = this._getLabels()[lastAkumIdx] ?? ''
        const sisaTgt      = Math.max(0, lastAkumTgt - lastAkumReal)

        this.chart.pie('chartBabinPie', ['Tercapai (' + lastLabel + ')', 'Belum'], [lastAkumReal, sisaTgt], ['#ff9800', '#2a2a2a'])
    }

    _renderHistorisBar(histData) {
        const histLabels = []
        const histValues = []
        const colors     = []
        for (let i = 0; i < histData.length; i++) {
            histLabels.push(String(histData[i].tahun))
            histValues.push(histData[i].total)
            colors.push(i === histData.length - 1 ? '#00ff88' : '#2196f3')
        }
        this.chart.make('chartAllJualBar', 'bar', histLabels, [
            { label: 'Total Realisasi per Tahun', data: histValues, backgroundColor: colors },
        ], v => v == null ? '—' : (v / 1_000_000).toFixed(1) + ' jt kWh')
    }

    initFilters(state, onChange) {
        document.getElementById('filterSectionBabin')?.addEventListener('change', e => {
            state.section = e.target.value
            onChange()
        })
        document.getElementById('filterTahunBabin')?.addEventListener('change', e => {
            state.tahun = Number.parseInt(e.target.value)
            onChange()
        })
        document.getElementById('filterViewBabin')?.addEventListener('change', e => {
            state.view = e.target.value
            onChange()
        })
        document.getElementById('filterBulanBabin')?.addEventListener('change', e => {
            state.bulan = e.target.value
            onChange()
        })

        document.getElementById('filterTahunEditBabin')?.addEventListener('change', async e => {
            const tahun = Number.parseInt(e.target.value)
            this._editTahun = tahun
            if (this.fetchByYear) {
                this._editData = await this.fetchByYear(tahun)
            } else {
                this._editData = (tahun === this._tahun) ? this._rawData : null
            }
            const area = state.section === 'babin' ? 'interkoneksi' : 'sembulang'
            this._renderEditTable(this._editData ?? this._rawData, area)
        })

        this._initCrud(state, onChange)
    }

    _renderTable(labels, target, realisasi, thnLalu, delta, capaian) {
        const tbody = document.getElementById('babinSideTable')
        if (!tbody) return
        const fmt  = v => v == null ? '—' : (v / 1_000_000).toFixed(2)
        const fmtP = v => v == null ? '—' : v.toFixed(1) + '%'

        tbody.innerHTML = labels.map((bln, i) => {
            let color = '#888'
            if (delta[i] !== null) color = delta[i] >= 0 ? 'var(--accent-green)' : '#f44336'
            let deltaCell = '—'
            if (delta[i] !== null) {
                const sign = delta[i] >= 0 ? '+' : ''
                deltaCell = sign + fmt(delta[i])
            }
            return '<tr>' +
                '<td style="padding:7px 8px;">' + bln + '</td>' +
                '<td style="padding:7px 8px; color:#2196f3;">' + fmt(thnLalu[i]) + '</td>' +
                '<td style="padding:7px 8px; color:#ff9800;">' + fmt(target[i]) + '</td>' +
                '<td style="padding:7px 8px; color:var(--accent-green);">' + fmt(realisasi[i]) + '</td>' +
                '<td style="padding:7px 8px; color:' + color + ';">' + deltaCell + '</td>' +
                '<td style="padding:7px 8px; color:' + color + ';">' + fmtP(capaian[i]) + '</td>' +
                '</tr>'
        }).join('')
    }

    _renderGrowthTable(histData) {
        const tbody = document.getElementById('allJualSideTable')
        if (!tbody) return

        this._syncGrowthHeader(tbody, histData)
        const rows       = this._buildGrowthRowsHtml(histData)
        const totalCells = this._buildGrowthTotalsHtml(histData)

        tbody.innerHTML = rows +
            '<tr style="background:rgba(255,255,255,0.04);">' +
            '<td style="padding:8px 10px; color:#fff; font-weight:600; border-top:1px solid #333;">TOTAL</td>' +
            totalCells + '</tr>'
    }

    _syncGrowthHeader(tbody, histData) {
        const thead = tbody.closest('table')?.querySelector('thead tr')
        if (!thead) return
        const thTahun = histData.map(d =>
            '<th style="padding:8px; color:#ce93d8; min-width:90px; text-align:right;">' + d.tahun + '<br>' +
            '<span style="color:#555; font-size:0.6rem; font-weight:normal;">Growth</span></th>'
        ).join('')
        thead.innerHTML = '<th style="padding:10px; color:#888;">Bulan</th>' + thTahun
    }

    _buildGrowthRowsHtml(histData) {
        const fmt  = v => v == null ? '—' : (v / 1_000_000).toFixed(2)
        const fmtG = v => v === null
            ? '<div style="color:#444; font-size:0.7rem;">—</div>'
            : '<div style="color:' + (v >= 0 ? '#00c853' : '#f44336') + '; font-size:0.7rem;">' + (v >= 0 ? '+' : '') + v.toFixed(1) + '%</div>'

        return this._getLabels().map((bln, i) => {
            const cells = histData.map(d =>
                '<td style="padding:6px 8px; text-align:right;">' +
                '<div style="color:#aaa; font-size:0.8rem;">' + fmt(d.bulanan[i]) + '</div>' +
                fmtG(d.growth_bulanan[i]) + '</td>'
            ).join('')
            return '<tr><td style="padding:7px 10px; color:#888;">' + bln + '</td>' + cells + '</tr>'
        }).join('')
    }

    _buildGrowthTotalsHtml(histData) {
        const fmt = v => v == null ? '—' : (v / 1_000_000).toFixed(2)
        return histData.map(d => {
            const c = d.growth_tahunan === null ? '#555' : (d.growth_tahunan >= 0 ? '#00c853' : '#f44336')
            const growthText = d.growth_tahunan === null ? '—' : (d.growth_tahunan >= 0 ? '+' : '') + d.growth_tahunan.toFixed(1) + '%'
            return '<td style="padding:8px; text-align:right; border-top:1px solid #333;">' +
                '<div style="color:#fff; font-weight:600; font-size:0.8rem;">' + fmt(d.total) + '</div>' +
                '<div style="color:' + c + '; font-size:0.7rem;">' + growthText + '</div></td>'
        }).join('')
    }

    _renderEditTable(data, area) {
        const editTahun  = this._editTahun ?? this._tahun
        const isReadOnly = editTahun < this._tahunSekarang
        const bulanan    = data?.bulanan?.[area]

        const warn = document.getElementById('babinEditWarning')
        if (warn) warn.style.display = isReadOnly ? 'inline-block' : 'none'

        const rows = this._getLabels().map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'nilai_kwh_target',    value: bulanan?.target?.[i]    ?? '', color: '#ff9800' },
                { key: 'nilai_kwh_realisasi', value: bulanan?.realisasi?.[i] ?? '', color: '#00ff88' },
                { key: 'nilai_rp_target',     value: '', color: '#ff9800' },
                { key: 'nilai_rp_realisasi',  value: '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'babinEditContainer',
            rows,
            isReadOnly,
            async (ri, values) => {
                const bulan = ri + 1
                const base  = { tahun: editTahun, bulan, area, is_akumulasi: 0, sumber: 'manual' }
                if (values.nilai_kwh_target !== null || values.nilai_rp_target !== null) {
                    await upsert(API, { tahun: editTahun, bulan, area, tipe: 'target', is_akumulasi: 0 },
                        { ...base, tipe: 'target', nilai_kwh: values.nilai_kwh_target, nilai_rp: values.nilai_rp_target ?? 0 })
                }
                if (values.nilai_kwh_realisasi !== null || values.nilai_rp_realisasi !== null) {
                    await upsert(API, { tahun: editTahun, bulan, area, tipe: 'realisasi', is_akumulasi: 0 },
                        { ...base, tipe: 'realisasi', nilai_kwh: values.nilai_kwh_realisasi, nilai_rp: values.nilai_rp_realisasi ?? 0 })
                }
            },
            ['Bulan', 'Target kWh', 'Realisasi kWh', 'Target Rp', 'Realisasi Rp']
        )
    }

    _initCrud(state, onChange) {
        const modalMuat  = document.getElementById('modalMuatBabin')
        const modalHapus = document.getElementById('modalHapusBabin')

        const btnMuat = document.getElementById('btnMuatBabin')
        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatBabin')?.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatBabin')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunBabin')?.value)
                if (modalMuat) modalMuat.style.display = 'none'
                this._tahun = tahun
                state.tahun = tahun
                onChange()
            })
        }

        const btnHapus = document.getElementById('btnHapusBabin')
        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusBabin')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusBabin')?.addEventListener('click', async () => {
                const tahun = document.getElementById('hapusTahunBabin')?.value
                const tipe  = document.getElementById('hapusTipeBabin')?.value
                const ok = await confirmAction('Hapus Data Babin?', `Hapus data Babin tahun ${tahun} (${tipe})? Tidak dapat dibatalkan.`)
                if (!ok) return
                if (modalHapus) modalHapus.style.display = 'none'
                try {
                    const params = tipe === 'semua' ? { tahun } : { tahun, tipe }
                    await deleteByFilter(API, params)
                    notify(`Data Babin tahun ${tahun} berhasil dihapus`, 'success')
                    onChange()
                } catch {
                    notify('Gagal menghapus data', 'error')
                }
            })
        }

        const modalBuat = document.getElementById('modalBuatBabin')
        const btnBuat   = document.getElementById('btnBuatBabin')
        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatBabin')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatBabin')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('buatTahunBabin')?.value)
                const area  = document.getElementById('buatAreaBabin')?.value
                const tipe  = document.getElementById('buatTipeBabin2')?.value
                if (modalBuat) modalBuat.style.display = 'none'
                const csrf  = document.querySelector('meta[name="csrf-token"]')?.content
                const heads = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf }
                const areas = area === 'semua' ? ['interkoneksi', 'sembulang'] : [area]
                let ok = true
                for (const a of areas) {
                    for (let bulan = 1; bulan <= 12; bulan++) {
                        try {
                            const res = await fetch(API, {
                                method: 'POST', headers: heads,
                                body: JSON.stringify({ tahun, bulan, area: a, tipe, is_akumulasi: 0, sumber: 'manual', nilai_kwh: 0, nilai_rp: 0 }),
                            })
                            if (!res.ok) ok = false
                        } catch { ok = false }
                    }
                }
                notify(ok ? `Data Babin tahun ${tahun} berhasil dibuat.` : 'Sebagian data gagal dibuat.', ok ? 'success' : 'warning')
                this._tahun = tahun
                state.tahun = tahun
                onChange()
            })
        }
    }
}