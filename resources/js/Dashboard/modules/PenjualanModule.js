import FactChartService from '../services/FactChartService.js'
import { chartColors, getChartDefaults, onThemeChange } from '../utils/ThemeChart.js'
import { confirmAction, notify, populateGroupedTarif } from '../utils/CrudHelper.js'
import { renderPenjualanTable, renderPenjualanEditTable } from './penjualan/PenjualanTables.js'

const BULAN_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export default class PenjualanModule {
    constructor(sheetsService, labels) {
        this.service = new FactChartService('/api/chart/penjualan')
        this.data = null
        this.labels = labels ?? BULAN_LABELS
        this._chart = null
    }

    async load(tahun = new Date().getFullYear()) {
        this.data = await this.service.getData(tahun)

        const warning = document.getElementById('penjualanWarning')
        if (warning) warning.style.display = this.data?.is_fallback ? 'inline-block' : 'none'

        if (!this._themeUnsubscribe) {
            this._themeUnsubscribe = onThemeChange(() => {
                if (this._lastState) this._renderChart(
                    this._lastTarget, this._lastRealisasi,
                    this._lastLabels, this._lastView, this._lastIsPersen
                )
            })
        }
    }

    _getLabels() {
        return [...document.querySelectorAll('#filterBulanPenjualan option')]
            .filter(o => o.value !== 'all')
            .map(o => o.textContent.trim())
    }

    /** Ambil { target, realisasi } sesuai kombinasi tarif + view yang dipilih */
    _resolveSeries(view, tarif) {
        if (tarif !== 'JUMLAH') {
            const d = this.data.perTarif?.[tarif]
            if (!d) return null
            return {
                target: view === 'akumulasi' ? (d.targetAkum ?? []) : (d.target ?? []),
                realisasi: view === 'akumulasi' ? (d.realisasiAkum ?? []) : (d.realisasi ?? []),
            }
        }

        switch (view) {
            case 'akumulasi':
                return {
                    target: this.data.akumulasi?.target ?? [],
                    realisasi: this.data.akumulasi?.realisasi ?? [],
                }
            case 'persenBulanan':
                return { target: [], realisasi: this.data.persenBulanan ?? [] }
            case 'persenAkumulasi':
                return { target: [], realisasi: this.data.persenAkumulasi ?? [] }
            default:
                return {
                    target: this.data.bulanan?.target ?? [],
                    realisasi: this.data.bulanan?.realisasi ?? [],
                }
        }
    }

    render(state) {
        if (!this.data) return

        const { view, tarif, month } = state
        const labels = this._getLabels()

        const series = this._resolveSeries(view, tarif)
        if (!series) return
        const { target, realisasi } = series

        const isPersen = view.includes('persen')
        let displayLabels = [...labels]
        let displayTarget = target
        let displayRealisasi = realisasi

        if (month !== 'all') {
            const idx = Number.parseInt(month)
            displayLabels = [labels[idx]]
            displayTarget = [target[idx] ?? 0]
            displayRealisasi = [realisasi[idx] ?? 0]
        }

        this._renderChart(displayTarget, displayRealisasi, displayLabels, view, isPersen)
        this._renderTable(displayLabels, displayTarget, displayRealisasi, isPersen)
        this._renderEditTable(tarif, this.data.tahun_efektif ?? new Date().getFullYear())
    }

    initFilters(state, onChange) {
        document.getElementById('filterViewPenjualan')?.addEventListener('change', e => { state.view = e.target.value; onChange() })
        document.getElementById('filterBulanPenjualan')?.addEventListener('change', e => { state.month = e.target.value; onChange() })

        // populate tarif filter dengan optgroup (dropdown atas + dropdown Edit Data)
        // dua-duanya dicek & diisi independen supaya salah satu tidak kosong
        // hanya karena yang lain sudah lebih dulu terisi
        const selTarif = document.getElementById('filterTarif')
        const selTarifEdit = document.getElementById('filterTarifEditPenjualan')

        if (this.data?.perTarif) {
            const tarifs = Object.keys(this.data.perTarif)
            populateGroupedTarif('filterTarif', tarifs, state.tarif || 'JUMLAH')
            populateGroupedTarif('filterTarifEditPenjualan', tarifs, state.tarif || 'JUMLAH')
        }

        selTarif?.addEventListener('change', e => {
            state.tarif = e.target.value
            if (selTarifEdit) selTarifEdit.value = e.target.value
            onChange()
        })

        selTarifEdit?.addEventListener('change', e => {
            state.tarif = e.target.value
            if (selTarif) selTarif.value = e.target.value
            onChange()
        })

        // Tombol muat data
        const btnMuat = document.getElementById('btnMuatPenjualan')
        const modal = document.getElementById('modalMuatPenjualan')
        btnMuat?.addEventListener('click', () => { if (modal) modal.style.display = 'flex' })
        document.getElementById('btnBatalMuatPenjualan')?.addEventListener('click', () => { if (modal) modal.style.display = 'none' })
        document.getElementById('btnKonfirmasiMuatPenjualan')?.addEventListener('click', async () => {
            const tahun = Number.parseInt(document.getElementById('muatTahunPenjualan')?.value)
            if (modal) modal.style.display = 'none'
            await this.load(tahun)
            onChange()
        })

        // Tombol hapus data
        const modalHapus = document.getElementById('modalHapusPenjualan')
        document.getElementById('btnHapusPenjualan')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
        document.getElementById('btnBatalHapusPenjualan')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
        document.getElementById('btnKonfirmasiHapusPenjualan')?.addEventListener('click', async () => {
            const tahun = document.getElementById('hapusTahunPenjualan')?.value
            const tipe = document.getElementById('hapusTipePenjualan')?.value
            const ok = await confirmAction('Hapus Data Penjualan?', `Hapus data penjualan tahun ${tahun} (${tipe})? Tindakan ini tidak dapat dibatalkan.`)
            if (!ok) return
            if (modalHapus) modalHapus.style.display = 'none'
            try {
                const csrf = document.querySelector('meta[name="csrf-token"]')?.content
                const params = new URLSearchParams({ tahun })
                if (tipe !== 'semua') params.append('tipe', tipe)
                const res = await fetch(`/api/v1/fact/penjualan?${params}`, {
                    method: 'DELETE',
                    headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                })
                if (!res.ok) throw new Error(`Gagal menghapus data penjualan (HTTP ${res.status})`)
                notify(`Data penjualan tahun ${tahun} berhasil dihapus`, 'success')
                await this.load(this.data?.tahun_efektif ?? new Date().getFullYear())
                onChange()
            } catch { notify('Gagal menghapus data penjualan', 'error') }
        })

        // Tombol buat data
        const modalBuat = document.getElementById('modalBuatPenjualan')
        document.getElementById('btnBuatPenjualan')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
        document.getElementById('btnBatalBuatPenjualan')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
        document.getElementById('btnKonfirmasiBuatPenjualan')?.addEventListener('click', async () => {
            const tahun = Number.parseInt(document.getElementById('buatTahunPenjualan')?.value)
            const tipe = document.getElementById('buatTipePenjualan')?.value
            if (modalBuat) modalBuat.style.display = 'none'

            const csrf = document.querySelector('meta[name="csrf-token"]')?.content
            const heads = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf }

            let ok = true
            try {
                // Backend generate semua tarif + JUMLAH-S/R/B/I/P/M + JUMLAH/TOTAL
                // dari rt_dim_sub_golongan, bukan loop manual di sini.
                const res = await fetch('/api/v1/fact/penjualan/buat-tahun', {
                    method: 'POST', headers: heads,
                    body: JSON.stringify({ tahun, tipe }),
                })
                if (!res.ok) ok = false
            } catch { ok = false }

            notify(ok ? `Data Penjualan tahun ${tahun} berhasil dibuat.` : 'Gagal membuat data.', ok ? 'success' : 'error')
            await this.load(tahun)
            onChange()
        })
    }

    _renderChart(target, realisasi, labels, view, isPersen) {
        const ctx = document.getElementById('penjualanChart')
        if (!ctx) return
        if (this._chart) { this._chart.destroy(); this._chart = null }

        this._lastTarget = target
        this._lastRealisasi = realisasi
        this._lastLabels = labels
        this._lastView = view
        this._lastIsPersen = isPersen

        const isLine = view === 'akumulasi' || view === 'persenAkumulasi'
        const c = chartColors()
        const yFmt = isPersen ? v => v.toFixed(1) + '%' : undefined
        const defaults = getChartDefaults(yFmt)

        this._chart = new Chart(ctx, {
            type: isLine ? 'line' : 'bar',
            data: {
                labels,
                datasets: [
                    ...(target.length > 0 && !isPersen ? [{
                        label: 'Target', data: target,
                        backgroundColor: '#ff9800', borderColor: '#ff9800',
                        borderWidth: 1, fill: false, tension: 0.4,
                    }] : []),
                    {
                        label: isPersen ? '% Realisasi' : 'Realisasi', data: realisasi,
                        backgroundColor: '#00ff88', borderColor: '#00ff88',
                        borderWidth: 2, tension: 0.4, fill: false,
                    },
                ],
            },
            options: {
                ...defaults,
                plugins: {
                    ...defaults.plugins,
                    datalabels: {
                        display: true,
                        color: c.datalabel,
                        font: { size: 8, weight: '600' },
                        anchor: isLine ? 'top' : 'end',
                        align: isLine ? 'top' : 'end',
                        offset: 2,
                        formatter: (v) => {
                            if (v == null) return ''
                            if (isPersen) return v.toFixed(1) + '%'
                            const abs = Math.abs(v)
                            if (abs >= 1_000_000_000) return (v / 1_000_000_000).toFixed(1) + 'M'
                            if (abs >= 1_000_000) return (v / 1_000_000).toFixed(0) + 'jt'
                            return Number(v).toLocaleString('id-ID')
                        },
                    },
                },
            },
        })
    }

    _renderTable(labels, target, realisasi, isPersen) {
        renderPenjualanTable(labels, target, realisasi, isPersen)
    }

    _renderEditTable(tarif, tahun) {
        renderPenjualanEditTable(this.data, this._getLabels(), tarif, tahun)
    }
}