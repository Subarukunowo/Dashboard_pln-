import BppService from '../services/BppService.js'
import BppChart   from '../charts/BppChart.js'
import { confirmAction, deleteByFilter, notify, TAHUN_INI } from '../utils/CrudHelper.js'
import { renderEditBppView, renderEditHjrView } from './bpp/BppEditTables.js'

const CSRF    = () => document.querySelector('meta[name="csrf-token"]')?.content
const API_BPP = '/api/v1/fact/bpp'

export default class BppModule {
    constructor() {
        this.service       = new BppService()
        this.chart         = new BppChart('bppComparisonChart')
        this.data          = null
        this.hjrData       = null
        this.hjrCalculated = null
        this._tahun        = TAHUN_INI
        this._isFallback   = false
    }

    async load(tahun = TAHUN_INI) {
        [this.data, this.hjrData, this.hjrCalculated] = await Promise.all([
            Promise.resolve(this.service.getAllBpp(tahun)),
            Promise.resolve(this.service.getHjrAvg(tahun)),
            Promise.resolve(this.service.getHjrCalculated(tahun)),
        ])
        const anyKey = this.data ? Object.keys(this.data)[0] : null
        const sample = anyKey ? this.data[anyKey] : null
        this._isFallback = sample?.tahun_efektif ? Number.parseInt(sample.tahun_efektif) < tahun : false
        this._tahun = tahun
    }

    _getLabels() {
        return [...document.querySelectorAll('#filterBulanBpp option')].filter(o => o.value !== 'all').map(o => o.textContent.trim())
    }

    _getHjrKey(bppType) {
        if (bppType.includes('DISTRIBUSI TR')) return 'TR'
        if (bppType.includes('DISTRIBUSI TM')) return 'TM'
        return null
    }

    render(state) {
        if (!this.data) return
        const warning = document.getElementById('bppFallbackWarning')
        if (warning) warning.style.display = this._isFallback ? 'inline-block' : 'none'

        const data = this.data[state.type]
        if (!data) return

        const { kons, intl, hjr, displayLabels, mode } = this._prepareDisplayData(data, state.month, state.type)
        this._renderTable(kons, intl, hjr, displayLabels)
        this.chart.render(kons, intl, null, displayLabels, mode)
        this._renderHjrComparison(displayLabels, mode, state.month)
        renderEditBppView(this)
        renderEditHjrView(this)
    }

    _prepareDisplayData(data, month, type) {
        const labels = this._getLabels()
        const hjr    = this._getHjrSeries(type)
        return {
            kons: this._applyMonthFilter([...data.konsolidasi], month),
            intl: this._applyMonthFilter([...data.internal], month),
            hjr:  hjr ? this._applyMonthFilter(hjr, month) : null,
            displayLabels: month === 'all' ? labels : [labels[Number.parseInt(month)]],
            mode: month === 'all' ? 'trend' : 'single',
        }
    }

    _getHjrSeries(type) {
        const hjrKey = this._getHjrKey(type)
        return hjrKey && this.hjrData?.[hjrKey] ? [...this.hjrData[hjrKey]] : null
    }

    _applyMonthFilter(values, month) {
        return month === 'all' ? [...values] : [values[Number.parseInt(month)]]
    }

    _renderHjrComparison(displayLabels, mode, month) {
        const bppTr = this.data['BPP S.D DISTRIBUSI TR']
        const hjrCal = this.hjrCalculated?.calculated ?? null
        if (!bppTr || !hjrCal) {
            this.chart.renderHjrComparison(null, null, displayLabels, 'HJR', mode)
            return
        }
        const hjrLabel = (this.hjrCalculated?.is_fallback ?? false)
            ? `HJR (${this.hjrCalculated.tahun_efektif}) — Pendapatan/Penjualan`
            : 'HJR (Pendapatan ÷ Penjualan)'
        this.chart.renderHjrComparison(this._applyMonthFilter([...bppTr.konsolidasi], month), this._applyMonthFilter([...hjrCal], month), displayLabels, hjrLabel, mode)
    }

    initFilters(state, onChange) {
        document.getElementById('filterBpp')?.addEventListener('change', e => { state.type = e.target.value; onChange() })
        document.getElementById('filterBulanBpp')?.addEventListener('change', e => { state.month = e.target.value; onChange() })
        const filterBpp = document.getElementById('filterBpp')
        if (filterBpp) filterBpp.value = state.type
        this._initCrud(state, onChange)
    }

    _renderTable(konsolidasi, internal, hjr, labels) {
        const tbody = document.getElementById('bppTableBody')
        if (!tbody) return
        const fmt = v => (v !== null && v !== undefined) ? v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'
        const hasHjr = hjr !== null
        const thead = tbody.closest('table')?.querySelector('thead tr')
        if (thead) {
            thead.innerHTML = `<th style="padding:10px;">Bulan</th><th style="padding:10px; color:var(--accent-orange);">BPP Konsolidasi</th><th style="padding:10px; color:var(--accent-green);">BPP Internal</th>${hasHjr ? '<th style="padding:10px; color:var(--accent-blue, #4fc3f7);">HJR Rata-rata</th>' : ''}<th style="padding:10px;">Selisih</th>`
        }
        tbody.innerHTML = labels.map((label, i) => {
            const hasInt = internal[i] !== null && internal[i] !== undefined
            const delta  = hasInt ? konsolidasi[i] - internal[i] : null
            const color  = delta === null ? '#888' : (delta > 0 ? '#00ff88' : '#f44336')
            const text   = delta === null ? '—' : (delta > 0 ? '+' : '') + fmt(delta)
            return `<tr><td style="padding:8px;">${label}</td><td style="padding:8px; color:var(--accent-orange);">${fmt(konsolidasi[i])}</td><td style="padding:8px; color:var(--accent-green);">${hasInt ? fmt(internal[i]) : '—'}</td>${hasHjr ? `<td style="padding:8px; color:var(--accent-blue, #4fc3f7);">${fmt(hjr[i])}</td>` : ''}<td style="padding:8px; color:${color};">${text}</td></tr>`
        }).join('')
    }

    _initCrud(state, onChange) {
        const modalMuat = document.getElementById('modalMuatBpp')
        const modalHapus = document.getElementById('modalHapusBpp')
        const modalBuat = document.getElementById('modalBuatBpp')

        const btnMuat = document.getElementById('btnMuatBpp')
        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatBpp')?.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatBpp')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunBpp')?.value)
                if (modalMuat) modalMuat.style.display = 'none'
                await this.load(tahun); onChange()
            })
        }

        const btnHapus = document.getElementById('btnHapusBpp')
        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusBpp')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusBpp')?.addEventListener('click', () => this._confirmHapus(modalHapus, onChange))
        }

        const btnBuat = document.getElementById('btnBuatBpp')
        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatBpp')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatBpp')?.addEventListener('click', () => this._confirmBuat(modalBuat, onChange))
        }
    }

    async _confirmHapus(modalHapus, onChange) {
        const tahun = document.getElementById('hapusTahunBpp')?.value
        const jenisBpp = document.getElementById('hapusTipeBpp')?.value
        const versi = document.getElementById('hapusTipeDataBpp')?.value
        const ok = await confirmAction('Hapus Data BPP?', `Hapus data BPP tahun ${tahun}? Tidak dapat dibatalkan.`)
        if (!ok) return
        if (modalHapus) modalHapus.style.display = 'none'
        try {
            const params = { tahun }
            if (jenisBpp !== 'semua') params.jenis_bpp = jenisBpp
            if (versi    !== 'semua') params.versi     = versi
            await deleteByFilter(API_BPP, params)
            await this.load(this._tahun)
            onChange()
        } catch { notify('Gagal menghapus data BPP', 'error') }
    }

    async _confirmBuat(modalBuat, onChange) {
        const tahun    = Number.parseInt(document.getElementById('buatTahunBpp')?.value)
        const jenisBpp = document.getElementById('buatTipeBpp')?.value
        if (modalBuat) modalBuat.style.display = 'none'
        const heads = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF() }
        let ok = true
        for (let bulan = 1; bulan <= 12; bulan++) {
            for (const versi of ['konsolidasi', 'internal']) {
                try {
                    const res = await fetch(API_BPP, {
                        method: 'POST', headers: heads,
                        body: JSON.stringify({ tahun, bulan, jenis_bpp: jenisBpp, versi, nilai_rpkwh: 0, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }),
                    })
                    if (!res.ok) ok = false
                } catch { ok = false }
            }
        }
        window.AppNotify?.toast(ok ? `Data BPP tahun ${tahun} berhasil dibuat.` : 'Sebagian data gagal dibuat.', ok ? 'success' : 'error')
        await this.load(tahun)
        onChange()
    }
}
