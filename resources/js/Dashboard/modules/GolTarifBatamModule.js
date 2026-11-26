import { confirmAction, renderEditTable, upsert, deleteByFilter, notify, TAHUN_INI } from '../utils/CrudHelper.js'
import {
    renderPieTable,
    renderRealisasiTable,
    renderDeltaTable,
    renderTotalTable,
    renderDeltaTotalTable,
    renderGrowthTable,
    buildGolonganEditHtml,
} from './goltarif/GolTarifTables.js'

const COLORS         = ['#ff9800','#00ff88','#2196f3','#e91e63','#9c27b0','#00bcd4']
const API_PENDAPATAN = '/api/v1/fact/pendapatan'
const BULAN_NAMA     = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER']

export default class GolTarifBatamModule {
    constructor(chart) {
        this.chart        = chart
        this._data        = null
        this._tahun       = TAHUN_INI
        this._golEditTahun = null
        this._golEditBulan = null
    }

    _getLabels(filterId) {
        return [...document.querySelectorAll('#' + filterId + ' option')]
            .filter(o => o.value !== 'all')
            .map(o => o.textContent.trim())
    }

    _getNilaiGol(data, golKode, idx, isTahunLalu, akum) {
        const s = data.golongan?.find(g => g.kode === golKode)
        if (!s) return 0
        if (isTahunLalu) return (akum ? s.realisasiLaluAkum?.[idx] : s.realisasiLaluBul?.[idx]) ?? 0
        return (akum ? s.targetIniAkum?.[idx] : s.targetIniBul?.[idx]) ?? 0
    }

    render(data, state) {
        if (!data) return
        this._data  = data
        this._tahun = data.tahun ?? TAHUN_INI

        const akum        = state.view === 'akumulasi'
        const idx         = Number.parseInt(state.bulan)
        const isTahunLalu = Number.parseInt(state.tahun) === data.tahunLalu
        const sliceIdx    = (state.bulanRealisasi && state.bulanRealisasi !== 'all') ? Number.parseInt(state.bulanRealisasi) + 1 : 12
        const labels      = this._getLabels('filterBulanPie')
        const slicedLabels = labels.slice(0, sliceIdx)

        this._renderPieSection(data, state, labels, idx, isTahunLalu, akum)
        this._renderRealisasiSection(data.realisasiBulanan.slice(0, sliceIdx), slicedLabels)
        this._renderTotalSection(data, labels.slice(0, (data.total ?? []).length))

        this._renderEditRealisasiTable(data)
        this._renderEditTotalTable(data)
        this._renderEditGolonganTable(data, state)
    }

    _renderPieSection(data, state, labels, idx, isTahunLalu, akum) {
        const golNama = [], nilaiGol = []
        for (const g of (data.golongan ?? [])) {
            golNama.push(g.nama ?? g.kode)
            nilaiGol.push(this._getNilaiGol(data, g.kode, idx, isTahunLalu, akum))
        }
        const judulEl = document.getElementById('judulPie')
        if (judulEl) {
            judulEl.textContent = (isTahunLalu ? 'Realisasi' : 'Target') + ' Pendapatan ' + state.tahun +
                (akum ? ' (Akumulasi)' : ' (Bulanan)') + ' — ' + labels[idx]
        }
        this.chart.pie('chartPieTarif', golNama, nilaiGol, COLORS)
        renderPieTable(golNama, nilaiGol)
    }

    _renderRealisasiSection(slicedRows, slicedLabels) {
        const slicedTarget = [], slicedRealisasi = [], slicedDelta = []
        for (const d of slicedRows) {
            slicedTarget.push(d.target)
            slicedRealisasi.push(d.realisasi)
            slicedDelta.push(d.delta)
        }
        this.chart.bar('chartRealisasiBulanan', slicedLabels, [
            { label: 'Target',    data: slicedTarget,    backgroundColor: '#ff9800' },
            { label: 'Realisasi', data: slicedRealisasi, backgroundColor: '#00ff88' },
        ])
        this.chart.bar('chartDeltaRealisasi', slicedLabels, [
            { label: 'Delta', data: slicedDelta, backgroundColor: slicedDelta.map(v => v >= 0 ? '#00ff88' : '#f44336') },
        ])
        renderRealisasiTable(slicedRows, slicedLabels)
        renderDeltaTable(slicedLabels, slicedDelta)
    }

    _renderTotalSection(data, totalLabels) {
        const t = data.total ?? []
        const targetLalu = [], realLalu = [], targetIni = [], realIni = [], deltaTotal = [], gTarget = [], gReal = []

        for (const d of t) {
            targetLalu.push(d.targetLalu)
            realLalu.push(d.realisasiLalu)
            targetIni.push(d.targetIni)
            realIni.push(d.realisasiIni)
            deltaTotal.push(d.deltaKwh)
            gTarget.push(d.targetLalu ? ((d.targetIni / d.targetLalu) - 1) * 100 : 0)
            gReal.push(d.realisasiLalu ? ((d.realisasiIni / d.realisasiLalu) - 1) * 100 : 0)
        }

        this.chart.bar('chartTotalLaluVsIni', totalLabels, [
            { label: `Target ${data.tahunLalu}`,    data: targetLalu, backgroundColor: '#555'    },
            { label: `Realisasi ${data.tahunLalu}`, data: realLalu,   backgroundColor: '#2196f3' },
            { label: `Target ${data.tahun}`,        data: targetIni,  backgroundColor: '#ff9800' },
            { label: `Realisasi ${data.tahun}`,     data: realIni,    backgroundColor: '#00ff88' },
        ])
        this.chart.bar('chartTotalDelta', totalLabels, [
            { label: 'Delta', data: deltaTotal, backgroundColor: deltaTotal.map(v => v >= 0 ? '#00ff88' : '#f44336') },
        ])
        this.chart.line('chartTotalPertumbuhan', totalLabels, [
            { label: '% Target',    data: gTarget, borderColor: '#ff9800', tension: 0.4, fill: false, pointRadius: 3 },
            { label: '% Realisasi', data: gReal,   borderColor: '#00ff88', tension: 0.4, fill: false, pointRadius: 3 },
        ])
        renderTotalTable(t, totalLabels)
        renderDeltaTotalTable(totalLabels, deltaTotal)
        renderGrowthTable(totalLabels, gTarget, gReal)
    }

    initFilters(state, onChange) {
        document.getElementById('filterTahunPie')?.addEventListener('change',          e => { state.tahun          = e.target.value; onChange() })
        document.getElementById('filterViewPie')?.addEventListener('change',           e => { state.view           = e.target.value; onChange() })
        document.getElementById('filterBulanPie')?.addEventListener('change',          e => { state.bulan          = e.target.value; onChange() })
        document.getElementById('filterBulanRealisasiGol')?.addEventListener('change', e => { state.bulanRealisasi = e.target.value; onChange() })
        this._initCrud(state, onChange)
    }

    _renderEditRealisasiTable(data) {
        const rows = BULAN_NAMA.map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'nilai_target',    value: data.realisasiBulanan?.[i]?.target    ?? '', color: '#ff9800' },
                { key: 'nilai_realisasi', value: data.realisasiBulanan?.[i]?.realisasi ?? '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'golTarifRealisasiEditContainer', rows, this._tahun < TAHUN_INI,
            async (ri, values) => {
                const bulan = ri + 1
                const base  = { tahun: this._tahun, bulan, golongan_kode: 'TOTAL', sub_golongan_kode: 'JUMLAH', is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }
                if (values.nilai_target !== null) {
                    await upsert(API_PENDAPATAN, { tahun: this._tahun, bulan, sub_golongan_kode: 'JUMLAH', tipe: 'target', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'target', nilai_rp: values.nilai_target })
                }
                if (values.nilai_realisasi !== null) {
                    await upsert(API_PENDAPATAN, { tahun: this._tahun, bulan, sub_golongan_kode: 'JUMLAH', tipe: 'realisasi', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'realisasi', nilai_rp: values.nilai_realisasi })
                }
            },
            ['Bulan', 'Target Thn Ini (Rp)', 'Realisasi Thn Ini (Rp)'],
            (ri, values) => {
                const d = data.realisasiBulanan[ri]
                if (!d) return
                if (values.nilai_target    !== null) d.target    = values.nilai_target
                if (values.nilai_realisasi !== null) d.realisasi = values.nilai_realisasi
                d.delta      = (d.realisasi ?? 0) - (d.target ?? 0)
                d.pencapaian = (d.target ?? 0) !== 0 ? (d.realisasi ?? 0) / d.target : 0
                this._renderRealisasiSection(data.realisasiBulanan, this._getLabels('filterBulanPie').slice(0, data.realisasiBulanan.length))
            }
        )
    }

    _renderEditTotalTable(data) {
        const tahunLalu = this._tahun - 1
        const rows = BULAN_NAMA.map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'target_lalu', value: data.total?.[i]?.targetLalu    ?? '', color: '#555'    },
                { key: 'real_lalu',   value: data.total?.[i]?.realisasiLalu ?? '', color: '#2196f3' },
                { key: 'target_ini',  value: data.total?.[i]?.targetIni     ?? '', color: '#ff9800' },
                { key: 'real_ini',    value: data.total?.[i]?.realisasiIni  ?? '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'golTarifTotalEditContainer', rows, this._tahun < TAHUN_INI,
            (ri, values) => this._saveTotalRow(ri + 1, tahunLalu, values),
            ['Bulan', `Target ${tahunLalu} (Rp)`, `Real ${tahunLalu} (Rp)`, `Target ${this._tahun} (Rp)`, `Real ${this._tahun} (Rp)`],
            (ri, values) => {
                const d = data.total[ri]
                if (!d) return
                if (values.target_lalu !== null) d.targetLalu    = values.target_lalu
                if (values.real_lalu   !== null) d.realisasiLalu = values.real_lalu
                if (values.target_ini  !== null) d.targetIni     = values.target_ini
                if (values.real_ini    !== null) d.realisasiIni  = values.real_ini
                d.deltaKwh = (d.realisasiIni ?? 0) - (d.targetIni ?? 0)
                d.deltaPct = (d.targetIni ?? 0) > 0 ? (d.realisasiIni ?? 0) / d.targetIni : 1
                this._renderTotalSection(data, this._getLabels('filterBulanPie').slice(0, data.total.length))
            }
        )
    }

    async _saveTotalRow(bulan, tahunLalu, values) {
        const tasks = [
            ['target_lalu', tahunLalu, 'target'],
            ['real_lalu',   tahunLalu, 'realisasi'],
            ['target_ini',  this._tahun, 'target'],
            ['real_ini',    this._tahun, 'realisasi'],
        ]
        for (const [field, yr, tipe] of tasks) {
            if (values[field] === null) continue
            await upsert(API_PENDAPATAN,
                { tahun: yr, bulan, sub_golongan_kode: 'JUMLAH', tipe, is_triwulan: 0, is_akumulasi: 0 },
                { tahun: yr, bulan, golongan_kode: 'TOTAL', sub_golongan_kode: 'JUMLAH', tipe, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual', nilai_rp: values[field] })
        }
    }

    _renderEditGolonganTable(data, state) {
        const container = document.getElementById('golTarifGolonganEditContainer')
        if (!container || !data.golongan) return

        if (this._golEditTahun == null || (this._golEditTahun !== this._tahun && this._golEditTahun !== this._tahun - 1)) {
            this._golEditTahun = this._tahun
        }
        if (this._golEditBulan == null) {
            this._golEditBulan = (state.bulanRealisasi && state.bulanRealisasi !== 'all')
                ? Number.parseInt(state.bulanRealisasi)
                : (this._golEditTahun === TAHUN_INI ? new Date().getMonth() : 11)
        }

        const isReadOnly = this._golEditTahun < TAHUN_INI
        container.innerHTML = buildGolonganEditHtml(data, {
            golEditTahun: this._golEditTahun,
            golEditBulan: this._golEditBulan,
            tahun: this._tahun,
            bulanLabels: this._getLabels('filterBulanPie'),
            isReadOnly,
        })

        document.getElementById('golEditFilterTahun')?.addEventListener('change', e => {
            this._golEditTahun = Number.parseInt(e.target.value)
            this._renderEditGolonganTable(data, state)
        })
        document.getElementById('golEditFilterBulan')?.addEventListener('change', e => {
            this._golEditBulan = Number.parseInt(e.target.value)
            this._renderEditGolonganTable(data, state)
        })

        if (!isReadOnly) this._bindGolonganSaveButtons(container, data, state)
    }

    _bindGolonganSaveButtons(container, data, state) {
        const isDataTahunIni = this._golEditTahun === this._tahun
        data.golongan.forEach((g, ri) => {
            const btn = document.getElementById(`btnSaveGolTarifGol_${ri}`)
            if (!btn) return
            btn.addEventListener('click', () => this._handleGolonganSave(btn, container, data, state, g, ri, isDataTahunIni))
        })
    }

    async _handleGolonganSave(btn, container, data, state, g, ri, isDataTahunIni) {
        btn.textContent = 'Menyimpan...'; btn.disabled = true
        const values = {}
        container.querySelectorAll(`input[data-row="${ri}"]`).forEach(inp => {
            values[inp.dataset.field] = inp.value === '' ? null : Number.parseFloat(inp.value)
        })
        try {
            const bulan = this._golEditBulan + 1
            const subKode = 'JUMLAH-' + g.kode
            const base = { tahun: this._golEditTahun, bulan, golongan_kode: g.kode, sub_golongan_kode: subKode, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }
            if (values.nilai_target !== null) {
                await upsert(API_PENDAPATAN, { tahun: this._golEditTahun, bulan, sub_golongan_kode: subKode, tipe: 'target', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'target', nilai_rp: values.nilai_target })
            }
            if (values.nilai_realisasi !== null) {
                await upsert(API_PENDAPATAN, { tahun: this._golEditTahun, bulan, sub_golongan_kode: subKode, tipe: 'realisasi', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'realisasi', nilai_rp: values.nilai_realisasi })
            }
            if (isDataTahunIni) {
                if (values.nilai_target    !== null) g.targetIniBul[this._golEditBulan]    = values.nilai_target
                if (values.nilai_realisasi !== null) g.realisasiIniBul[this._golEditBulan] = values.nilai_realisasi
                this._renderPieSection(data, state, this._getLabels('filterBulanPie'), this._golEditBulan, false, state.view === 'akumulasi')
            }
            btn.textContent = 'Tersimpan'; btn.style.background = '#10b981'
        } catch {
            btn.textContent = 'Gagal'; btn.style.background = '#ef4444'
        } finally {
            btn.disabled = false
            setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#f59e0b' }, 2000)
        }
    }

    _initCrud(state, onChange) {
        const modalMuat  = document.getElementById('modalMuatGolTarif')
        const modalHapus = document.getElementById('modalHapusGolTarif')

        const btnMuat = document.getElementById('btnMuatGolTarif')
        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatGolTarif')?.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatGolTarif')?.addEventListener('click', () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunGolTarif')?.value)
                if (modalMuat) modalMuat.style.display = 'none'
                this._tahun = tahun; state.tahun = String(tahun); onChange()
            })
        }

        const btnHapus = document.getElementById('btnHapusGolTarif')
        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusGolTarif')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusGolTarif')?.addEventListener('click', async () => {
                const tahun = document.getElementById('hapusTahunGolTarif')?.value
                const tipe  = document.getElementById('hapusTipeGolTarif')?.value
                const ok = await confirmAction('Hapus Data Golongan Tarif?', `Hapus data tahun ${tahun} (${tipe})? Tidak dapat dibatalkan.`)
                if (!ok) return
                if (modalHapus) modalHapus.style.display = 'none'
                try {
                    await deleteByFilter(API_PENDAPATAN, tipe === 'semua' ? { tahun } : { tahun, tipe })
                    onChange()
                } catch { notify('Gagal menghapus data', 'error') }
            })
        }

        const modalBuat = document.getElementById('modalBuatGolTarif')
        const btnBuat   = document.getElementById('btnBuatGolTarif')
        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatGolTarif')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatGolTarif')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('buatTahunGolTarif')?.value)
                const tipe  = document.getElementById('buatTipeGolTarif')?.value
                if (modalBuat) modalBuat.style.display = 'none'
                const csrf  = document.querySelector('meta[name="csrf-token"]')?.content
                let ok = true
                for (let bulan = 1; bulan <= 12; bulan++) {
                    try {
                        const res = await fetch(API_PENDAPATAN, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                            body: JSON.stringify({ tahun, bulan, golongan_kode: 'TOTAL', sub_golongan_kode: 'JUMLAH', tipe, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual', nilai_rp: 0 }),
                        })
                        if (!res.ok) ok = false
                    } catch { ok = false }
                }
                window.AppNotify?.toast(ok ? `Data Golongan Tarif tahun ${tahun} berhasil dibuat.` : 'Sebagian data gagal dibuat.', ok ? 'success' : 'error')
                this._tahun = tahun; state.tahun = String(tahun); onChange()
            })
        }
    }
}
