import { confirmAction, renderEditTable, upsert, populateGroupedTarif, TAHUN_INI } from '../utils/CrudHelper.js'
import * as T from './rpkwh/RpkwhTables.js'

const LABELS     = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
const COLORS     = ['#ff9800','#00ff88','#2196f3','#e91e63','#9c27b0','#00bcd4']
const API_RPKWH  = '/api/v1/fact/rpkwh'
const BULAN_NAMA = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER']

export default class RpkwhModule {
    constructor(chart, service = null) {
        this.chart      = chart
        this.service    = service
        this._tahun     = TAHUN_INI
        this._tahunLalu = TAHUN_INI - 1
        this._data      = null
    }

    render(data, state) {
        if (!data) return
        this._data      = data
        this._tahun     = data.tahun_efektif ?? TAHUN_INI
        this._tahunLalu = data.tahun_lalu    ?? (this._tahun - 1)

        if (!state.tarif || !data.rencanaData?.[state.tarif]) {
            state.tarif = data.rencanaData?.['JUMLAH'] ? 'JUMLAH' : (data.tarif?.[0] ?? null)
        }

        this._populateTahunOptions(data)
        this._renderKwh(data, state)
        populateGroupedTarif('filterTarifRpkwh', data.tarif, state.tarif || 'JUMLAH', {
            includeAllLabel: 'Semua Golongan', includeJumlahPerGroup: false, forceRefresh: true,
        })
        populateGroupedTarif('filterGolonganRpkwhEdit', data.tarif, state.editTarif, {
            includeAll: false, includeJumlahPerGroup: false, forceRefresh: true,
        })
        this._syncEditTarifState(state)

        this._renderRencanaRealisasi(data, state)
        this._renderGolongan(data, state)
        this._renderGrowth(data, state)
        this._renderBppHjr(data, state)
        this._renderAnalisa(data, state)
        this._renderPersen(data)
        this._renderEditTable(data, state)
    }

    _syncEditTarifState(state) {
        const sel = document.getElementById('filterGolonganRpkwhEdit')
        if (!sel) return
        if (!state.editTarif) state.editTarif = sel.options[0]?.value ?? null
        const valid = [...sel.options].some(o => o.value === state.editTarif)
        sel.value = valid ? state.editTarif : (sel.options[0]?.value ?? '')
        state.editTarif = sel.value
    }

    initFilters(state, onChange) {
        document.getElementById('filterTarifRpkwh')?.addEventListener('change', e => { state.tarif = e.target.value; onChange() })
        document.getElementById('filterViewRpkwh')?.addEventListener('change',  e => { state.view  = e.target.value; onChange() })
        document.getElementById('filterBulanRpkwh')?.addEventListener('change', e => { state.bulan = e.target.value; onChange() })
        document.getElementById('filterTahunRpkwh')?.addEventListener('change', e => { state.tahun = e.target.value; onChange() })
        document.getElementById('filterBulanKwh')?.addEventListener('change',   e => { state.kwhBulan = e.target.value; onChange() })
        document.getElementById('filterViewKwh')?.addEventListener('change',    e => { state.kwhView  = e.target.value; onChange() })
        document.getElementById('filterGolonganRpkwhEdit')?.addEventListener('change', e => {
            state.editTarif = e.target.value
            this._renderEditTable(this._data, state)
        })
        document.getElementById('filterTahunRpkwhAtas')?.addEventListener('change', async e => {
            const tahun = Number.parseInt(e.target.value)
            this._tahun = tahun
            if (this.service) {
                const data = await this.service.getData(tahun)
                if (data) { this._data = data; this.render(data, state); return }
            }
            onChange()
        })
        this._initCrud(onChange)
    }

    _populateTahunOptions(data) {
        if (!data.availableYears?.length) return
        const key = data.availableYears.join(',')
        ;['filterTahunRpkwhAtas', 'filterTahunRpkwh'].forEach(id => {
            const sel = document.getElementById(id)
            if (!sel) return
            if (sel.dataset.populated !== key) {
                sel.innerHTML = data.availableYears.map(y => `<option value="${y}">${y}</option>`).join('')
                sel.dataset.populated = key
            }
            sel.value = String(this._tahun)
        })
    }

    _renderKwh(data, state) {
        const kwhData = data.analisaData
        if (!kwhData?.length) return
        const akum     = state.kwhView === 'akumulasi'
        const filtered = (state.kwhBulan !== undefined && state.kwhBulan !== 'all')
            ? [kwhData[Number.parseInt(state.kwhBulan)]] : kwhData

        this.chart.renderKwhTargetRealisasi(filtered, akum, this._tahun, this._tahunLalu)
        this.chart.renderKwhDelta(filtered, akum)
        this.chart.renderKwhPencapaian(filtered)
        this.chart.renderKwhPertumbuhan(filtered)
        T.renderKwhMainTable(filtered, akum)
        T.renderKwhDeltaTable(filtered, akum)
        T.renderKwhPencapaianTable(filtered)
        T.renderKwhPertumbuhanTable(filtered)
        T.renderKwhRingkasanTable(filtered, akum)
    }

    _initCrud(onChange) {
        const btnMuat = document.getElementById('btnMuatRpkwh')
        const btnHapus = document.getElementById('btnHapusRpkwh')
        const btnBuat = document.getElementById('btnBuatRpkwh')
        const modalMuat = document.getElementById('modalMuatRpkwh')
        const modalHapus = document.getElementById('modalHapusRpkwh')
        const modalBuat = document.getElementById('modalBuatRpkwh')

        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatRpkwh')?.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatRpkwh')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunRpkwh')?.value)
                const tipe  = document.getElementById('muatTipeRpkwh')?.value
                try { await this.service?.muatData(tahun, tipe); if (modalMuat) modalMuat.style.display = 'none'; this._tahun = tahun; onChange() }
                catch { window.AppNotify?.toast('Gagal memuat data', 'error') }
            })
        }

        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusRpkwh')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusRpkwh')?.addEventListener('click', () => this._confirmDeleteRpkwh(modalHapus, onChange))
        }

        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatRpkwh')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatRpkwh')?.addEventListener('click', () => this._confirmBuatRpkwh(modalBuat, onChange))
        }
    }

    async _confirmDeleteRpkwh(modalHapus, onChange) {
        const btnKonfirmasi = document.getElementById('btnKonfirmasiHapusRpkwh')
        const tahun = document.getElementById('hapusTahunRpkwh')?.value
        const tipe  = document.getElementById('hapusTipeRpkwh')?.value
        const ok = await confirmAction('Hapus Data RPKWH?', `Hapus data tahun ${tahun} (${tipe})? Tidak dapat dibatalkan.`)
        if (!ok) return

        if (btnKonfirmasi) { btnKonfirmasi.disabled = true; btnKonfirmasi.textContent = 'Menghapus...' }
        try {
            if (this.service?.hapusData) {
                await this.service.hapusData(tahun, tipe)
            } else {
                const res = await fetch(`${API_RPKWH}/hapus`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content },
                    body: JSON.stringify({ tahun: Number.parseInt(tahun), tipe }),
                })
                if (!res.ok) throw new Error('Gagal menghapus data')
            }
            if (modalHapus) modalHapus.style.display = 'none'
            window.AppNotify?.toast(`Data RPKWH tahun ${tahun} (${tipe}) berhasil dihapus.`, 'success')
            document.getElementById('filterTarifRpkwh')?.removeAttribute('data-populated')
            document.getElementById('filterGolonganRpkwhEdit')?.removeAttribute('data-populated')
            onChange()
        } catch (err) {
            window.AppNotify?.toast(err?.message ?? 'Gagal menghapus data', 'error')
        } finally {
            if (btnKonfirmasi) { btnKonfirmasi.disabled = false; btnKonfirmasi.textContent = 'Hapus' }
        }
    }

    async _confirmBuatRpkwh(modalBuat, onChange) {
        const tahun = Number.parseInt(document.getElementById('buatTahunRpkwh')?.value)
        const tipe  = document.getElementById('buatTipeRpkwh')?.value
        if (modalBuat) modalBuat.style.display = 'none'
        try {
            const res = await fetch(`${API_RPKWH}/buat-tahun`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content },
                body: JSON.stringify({ tahun, tipe }),
            })
            const json = await res.json()
            window.AppNotify?.toast(res.ok ? (json.message ?? `Data RPKWH tahun ${tahun} berhasil dibuat.`) : (json.message ?? 'Gagal membuat data'), res.ok ? 'success' : 'error')
        } catch {
            window.AppNotify?.toast('Gagal membuat data', 'error')
        }
        this._tahun = tahun
        onChange()
    }

    _renderEditTable(data, state) {
        const isReadOnly = this._tahun < TAHUN_INI
        const tarif      = state.editTarif ?? (data.tarif?.[0] ?? '')
        const rencana    = data.rencanaData?.[tarif]   ?? new Array(12).fill(null)
        const realisasi  = data.realisasiData?.[tarif] ?? new Array(12).fill(null)
        const golMatch   = tarif.match(/\(([A-Z])\)/)
        const golKode    = golMatch ? golMatch[1] : (tarif.charAt(0) || 'S')

        const rows = BULAN_NAMA.map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'nilai_target',    value: rencana[i]   ?? '', color: '#ff9800' },
                { key: 'nilai_realisasi', value: realisasi[i] ?? '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'rpkwhEditContainer', rows, isReadOnly,
            async (ri, values) => {
                const bulan = ri + 1
                const base  = { tahun: this._tahun, bulan, golongan_kode: golKode, sub_golongan_kode: tarif, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual' }
                if (values.nilai_target    !== null) await upsert(API_RPKWH, { tahun: this._tahun, bulan, sub_golongan_kode: tarif, tipe: 'target', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'target', nilai_rpkwh: values.nilai_target })
                if (values.nilai_realisasi !== null) await upsert(API_RPKWH, { tahun: this._tahun, bulan, sub_golongan_kode: tarif, tipe: 'realisasi', is_triwulan: 0, is_akumulasi: 0 }, { ...base, tipe: 'realisasi', nilai_rpkwh: values.nilai_realisasi })
            },
            ['Bulan', 'Target (Rp/kWh)', 'Realisasi (Rp/kWh)'],
            (ri, values) => {
                if (values.nilai_target    !== null) rencana[ri]   = values.nilai_target
                if (values.nilai_realisasi !== null) realisasi[ri] = values.nilai_realisasi
                this._renderRencanaRealisasi({ rencanaData: { [tarif]: rencana }, realisasiData: { [tarif]: realisasi } }, { ...state, tarif, view: 'bulanan' })
            }
        )

        const w = document.getElementById('rpkwhEditWarning')
        if (w) w.style.display = isReadOnly ? 'inline-block' : 'none'
    }

    _renderRencanaRealisasi(data, state) {
        const akum   = state.view === 'akumulasi'
        const r      = data.rencanaData?.[state.tarif]   ?? new Array(12).fill(0)
        const rl     = data.realisasiData?.[state.tarif] ?? new Array(12).fill(0)
        const toAkum = arr => { let run = 0; return arr.map(v => (run += Number(v || 0))) }
        const dR     = akum ? toAkum(r)  : r
        const dRl    = akum ? toAkum(rl) : rl

        this.chart.make('chartRencanaRealisasi', 'bar', LABELS, [
            { label: 'Rencana',   data: dR,  backgroundColor: '#ff9800' },
            { label: 'Realisasi', data: dRl, backgroundColor: '#00ff88' },
        ], v => v.toFixed(0) + ' Rp/kWh')

        const delta = [], deltaCol = []
        for (let i = 0; i < dRl.length; i++) {
            const val = (dRl[i] ?? 0) - (dR[i] ?? 0)
            delta.push(val); deltaCol.push(val >= 0 ? '#00ff88' : '#f44336')
        }
        this.chart.make('chartDeltaRpkwh', 'bar', LABELS, [{ label: 'Delta', data: delta, backgroundColor: deltaCol }], v => v.toFixed(0) + ' Rp/kWh')
        T.renderRencanaTable(dR, dRl)
        T.renderDeltaRencanaTable(LABELS, delta)
    }

    _renderGolongan(data, state) {
        const akum        = state.view === 'akumulasi'
        const idx         = (state.bulan && state.bulan !== 'all') ? Number.parseInt(state.bulan) : 11
        const isTahunLalu = String(state.tahun) === String(this._tahunLalu)
        const labels = [], nilaiGol = []

        for (const g of (data.golongan ?? [])) {
            labels.push(g.replace(/ \(.\) ?/, ''))
            if (isTahunLalu) nilaiGol.push(akum ? (data.realisasiGolAkum?.[g]?.[idx] ?? 0) : (data.realisasiGolBul?.[g]?.[idx] ?? 0))
            else             nilaiGol.push(akum ? (data.targetGolAkum?.[g]?.[idx] ?? 0)    : (data.targetGolBul?.[g]?.[idx] ?? 0))
        }

        const judulEl = document.getElementById('judulPieRpkwh')
        if (judulEl) judulEl.textContent = (isTahunLalu ? 'Realisasi' : 'Target') + ' RPKWH ' + state.tahun + (akum ? ' (Akumulasi)' : ' (Bulanan)') + ' — ' + (LABELS[idx] ?? '')

        this.chart.pie('chartPieRpkwh', labels, nilaiGol)
        T.renderPieTable(labels, nilaiGol)
    }

    _renderGrowth(data, state) {
        const growthMap = (state.view === 'akumulasi') ? (data.growthAkum ?? {}) : (data.growthBul ?? {})
        const datasets  = (data.golongan ?? []).map((g, i) => ({
            label: g.replace(/ \(.\) ?/, ''), data: growthMap[g] ?? new Array(12).fill(0),
            borderColor: COLORS[i % COLORS.length], tension: 0.4, fill: false, pointRadius: 3,
        }))
        this.chart.make('chartGrowthRpkwh', 'line', LABELS, datasets, v => (v * 100).toFixed(1) + '%')
        T.renderGrowthTable(data.golongan ?? [], growthMap)
    }

    _renderBppHjr(data, state) {
        const bppData = data.bppData ?? {}, hjrData = data.hjrData ?? {}
        const listTarif = Object.keys(hjrData)
        if (!state.selectedTarif && listTarif.length > 0) state.selectedTarif = listTarif[0]
        const sel = state.selectedTarif
        if (sel && this.chart.bppVsHjr) {
            this.chart.bppVsHjr('chartBppHjr', bppData[sel] ?? new Array(12).fill(0), hjrData[sel] ?? new Array(12).fill(0), LABELS)
        }
        T.renderBppHjrTable(hjrData[sel] ?? [], bppData[sel] ?? [])
    }

    _renderAnalisa(data, state) {
        const a = data.analisaData ?? []
        if (!a.length) return
        const akum = state.view === 'akumulasi'
        const labels = [], tLalu = [], rLalu = [], tIni = [], rIni = [], delta = [], deltaCol = []

        for (const d of a) {
            labels.push(d.bulan)
            tLalu.push(akum ? (d.akumLalu ?? 0) : (d.targetLalu ?? 0))
            rLalu.push(akum ? (d.realisasiAkumLalu ?? 0) : (d.realisasiLalu ?? 0))
            tIni.push(akum  ? (d.akumIni ?? 0) : (d.targetIni ?? 0))
            rIni.push(akum  ? (d.realisasiAkumIni ?? 0) : (d.realisasiIni ?? 0))
            const dv = akum ? (d.deltaAkum ?? 0) : (d.deltaRpkwh ?? 0)
            delta.push(dv); deltaCol.push(dv >= 0 ? '#00ff88' : '#f44336')
        }

        this.chart.make('chartAnalisaTargetRealisasi', 'bar', labels, [
            { label: `Target ${this._tahunLalu}`,    data: tLalu, backgroundColor: '#555'    },
            { label: `Realisasi ${this._tahunLalu}`, data: rLalu, backgroundColor: '#2196f3' },
            { label: `Target ${this._tahun}`,        data: tIni,  backgroundColor: '#ff9800' },
            { label: `Realisasi ${this._tahun}`,     data: rIni,  backgroundColor: '#00ff88' },
        ], v => v.toFixed(0) + ' Rp/kWh')
        this.chart.make('chartAnalisaDelta', 'bar', labels, [{ label: 'Delta', data: delta, backgroundColor: deltaCol }], v => v.toFixed(0) + ' Rp/kWh')
        T.renderAnalisaTable(a, akum)
        T.renderAnalisaDeltaTable(labels, delta)
        T.renderAnalisaDetailTable(a, akum)
    }

    _renderPersen(data) {
        const p = data.persenData ?? []
        if (!p.length) return
        const labels = [], target = [], real = []
        for (const d of p) { labels.push(d.bulan); target.push(d.target ?? 0); real.push(d.realisasi ?? 0) }
        this.chart.make('chartPersenRpkwh', 'bar', labels, [
            { label: 'Target',    data: target, backgroundColor: '#ff9800' },
            { label: 'Realisasi', data: real,   backgroundColor: '#00ff88' },
        ], v => v.toFixed(0) + ' Rp/kWh')
        T.renderPersenTable(p)
    }
}
