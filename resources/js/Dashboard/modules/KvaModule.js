import { confirmAction, notify, renderEditTable, TAHUN_INI } from '../utils/CrudHelper.js'
import {
    renderBarTable,
    renderDeltaTable,
    renderPieTable,
    renderGolTable,
    renderPerbandinganTable,
    renderDeltaPerbandinganTable,
    renderRkapTable,
    renderPerbandinganDetailTable,
    buildGolonganKvaEditHtml,
} from './kva/KvaTables.js'

const API_KVA_UPDATE = '/api/v1/fact/kva/update-nilai'
const API_KVA_TAHUN  = '/api/v1/fact/kva/buat-tahun'
const API_KVA_DELETE = '/api/v1/fact/kva/hapus-tahun'
const BULAN_NAMA     = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER']
const GRUP_ORDER     = ['S', 'R', 'B', 'I', 'P', 'M']
const GRUP_LABEL     = { S: 'Sosial', R: 'Rumah Tangga', B: 'Bisnis', I: 'Industri', P: 'Publik', M: 'Multiguna' }

const toAkum = (arr) => {
    let run = 0
    return arr.map(v => (run += Number(v || 0)))
}

function csrfHeaders() {
    return { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content }
}

export default class KvaModule {
    constructor(chart) {
        this.chart      = chart
        this._rawData   = null
        this._tahun     = TAHUN_INI
        this._editTarif = null
    }

    #getLabels() {
        return [...document.querySelectorAll('#filterBulanKva option')].map(o => o.textContent.trim())
    }

    render(data, state) {
        if (!data) return
        this._rawData = data
        this._tahun   = data.tahun_efektif ?? TAHUN_INI

        const warning = document.getElementById('kvaWarning')
        if (warning) warning.style.display = (this._tahun < TAHUN_INI) ? 'inline-block' : 'none'

        const labels   = this.#getLabels()
        const sliceIdx = (state.bulan ?? 11) + 1
        const akum     = state.view === 'akumulasi'

        this.#renderMainCharts(data, state.tarif, akum, labels.slice(0, sliceIdx), sliceIdx)
        this.#renderGolonganSection(data, state.bulan ?? 11)
        this.#renderPerbandinganSection(data, labels, akum)

        this.#populateTarifDropdown(data, 'filterTarifKva', state.tarif)
        if (this._editTarif === null) this._editTarif = state.tarif || data.tarif?.[0] || 'JUMLAH'
        this.#populateTarifDropdown(data, 'filterTarifKvaEdit', this._editTarif)

        renderRkapTable(data)
        this.#renderEditTable(data, state)
        this.#renderEditGolonganTable(data, state)
        this.#updateEditWarning()
    }

    #renderMainCharts(data, tarif, akum, slicedLabels, sliceIdx) {
        const r         = data.rencanaData[tarif]   || new Array(12).fill(0)
        const rl        = data.realisasiData[tarif] || new Array(12).fill(0)
        const slicedR   = (akum ? toAkum(r)  : r).slice(0, sliceIdx)
        const slicedRl  = (akum ? toAkum(rl) : rl).slice(0, sliceIdx)
        const delta     = [], deltaCol = []

        for (let i = 0; i < slicedRl.length; i++) {
            const v = slicedRl[i] - slicedR[i]
            delta.push(v)
            deltaCol.push(v >= 0 ? '#00ff88' : '#f44336')
        }

        this.chart.make('chartKvaBar', 'bar', slicedLabels, [
            { label: 'Rencana',   data: slicedR,  backgroundColor: '#ff9800' },
            { label: 'Realisasi', data: slicedRl, backgroundColor: '#00ff88' },
        ])
        this.chart.make('chartKvaDelta', 'bar', slicedLabels, [{ label: 'Delta', data: delta, backgroundColor: deltaCol }])
        renderBarTable(slicedLabels, slicedR, slicedRl)
        renderDeltaTable(slicedLabels, delta)
    }

    #renderGolonganSection(data, bulanIdx) {
        const pieLabels = [], pieData = [], pieTarget = [], pieReal = []
        for (const g of (data.golongan ?? [])) {
            pieLabels.push(g.replace(/ \(.\) ?/, ''))
            const t = data.targetGolAkum[g][bulanIdx] || 0
            pieData.push(t)
            pieTarget.push(data.targetGolAkum[g][bulanIdx])
            pieReal.push(data.realisasiGolAkum[g][bulanIdx])
        }
        this.chart.pie('chartKvaPie', pieLabels, pieData)
        this.chart.make('chartKvaGol', 'bar', pieLabels, [
            { label: 'Target Thn Ini', data: pieTarget, backgroundColor: '#ff9800' },
            { label: 'Real Thn Lalu',  data: pieReal,   backgroundColor: '#2196f3' },
        ])
        renderPieTable(pieLabels, pieData)
        renderGolTable(pieLabels, pieTarget, pieReal)
    }

    #renderPerbandinganSection(data, labels, akum) {
        const p = data.perbandinganData ?? []
        const tLalu = [], rLalu = [], tIni = [], rIni = [], deltaPerb = [], deltaCol = []
        for (const d of p) {
            tLalu.push(akum ? d.akum2024          : d.target2024)
            rLalu.push(akum ? d.realisasiAkum2024 : d.realisasi2024)
            tIni.push(akum  ? d.akum2025          : d.target2025)
            rIni.push(akum  ? d.realisasiAkum2025 : d.realisasi2025)
            const dv = akum ? d.deltaAkumKva : d.deltaKva
            deltaPerb.push(dv)
            deltaCol.push(dv >= 0 ? '#00ff88' : '#f44336')
        }
        const pLabels = labels.slice(0, p.length)
        this.chart.make('chartKvaPerbandingan', 'bar', pLabels, [
            { label: 'Target Thn Lalu',    data: tLalu, backgroundColor: '#555'    },
            { label: 'Realisasi Thn Lalu', data: rLalu, backgroundColor: '#2196f3' },
            { label: 'Target Thn Ini',     data: tIni,  backgroundColor: '#ff9800' },
            { label: 'Realisasi Thn Ini',  data: rIni,  backgroundColor: '#00ff88' },
        ])
        this.chart.make('chartKvaDeltaPerbandingan', 'bar', pLabels, [{ label: 'Delta', data: deltaPerb, backgroundColor: deltaCol }])
        renderPerbandinganTable(p, labels, akum)
        renderDeltaPerbandinganTable(pLabels, deltaPerb)
        renderPerbandinganDetailTable(data, labels, akum)
    }

    initFilters(state, onChange) {
        document.getElementById('filterTarifKva')?.addEventListener('change', e => { state.tarif = e.target.value; onChange() })
        document.getElementById('filterBulanKva')?.addEventListener('change', e => { state.bulan = Number.parseInt(e.target.value); onChange() })
        document.getElementById('filterViewKva')?.addEventListener('change',  e => { state.view  = e.target.value; onChange() })
        document.getElementById('filterTarifKvaEdit')?.addEventListener('change', e => {
            this._editTarif = e.target.value
            if (this._rawData) this.#renderEditTable(this._rawData, state)
        })
        this.#initCrud(state, onChange)
    }

    #populateTarifDropdown(data, selectId, currentTarif) {
        const sel = document.getElementById(selectId)
        if (!sel || sel.options.length > 0 || !data.golonganDropdown) return

        const optAll = document.createElement('option')
        optAll.value = 'JUMLAH'; optAll.textContent = 'Semua'
        sel.appendChild(optAll)

        GRUP_ORDER.forEach(key => {
            const items = data.golonganDropdown[key]
            if (!items?.length) return
            const grp = document.createElement('optgroup')
            grp.label = GRUP_LABEL[key] ?? key
            items.forEach(item => {
                const opt = document.createElement('option')
                opt.value = item.kode
                opt.textContent = item.nama ? `${item.kode} — ${item.nama}` : item.kode
                grp.appendChild(opt)
            })
            sel.appendChild(grp)
        })
        sel.value = currentTarif || 'JUMLAH'
    }

    #renderEditGolonganTable(data, state) {
        const container = document.getElementById('kvaEditGolonganContainer')
        if (!container || !data.golongan) return

        const isReadOnly = this._tahun < TAHUN_INI
        const bulanIdx   = state.bulan ?? 11
        container.innerHTML = buildGolonganKvaEditHtml(data, { bulanIdx, isReadOnly })
        if (isReadOnly) return

        data.golongan.forEach((gol, ri) => {
            const btn = document.getElementById(`btnSaveKvaGol_${ri}`)
            if (!btn) return
            btn.addEventListener('click', () => this.#saveGolRow(btn, container, gol, ri, bulanIdx))
        })
    }

    async #saveGolRow(btn, container, gol, ri, bulanIdx) {
        btn.textContent = 'Menyimpan...'; btn.disabled = true
        const values = {}
        container.querySelectorAll(`input[data-row="${ri}"]`).forEach(inp => {
            values[inp.dataset.field] = inp.value === '' ? null : Number.parseFloat(inp.value)
        })
        const kodeGolongan = 'JUMLAH-' + gol.match(/\(([A-Z])\)/)?.[1]
        try {
            if (values.nilai_kva_target    !== null) await this.#saveNilaiKva(this._tahun, bulanIdx + 1, kodeGolongan, 'target', values.nilai_kva_target)
            if (values.nilai_kva_realisasi !== null) await this.#saveNilaiKva(this._tahun, bulanIdx + 1, kodeGolongan, 'realisasi', values.nilai_kva_realisasi)
            btn.textContent = 'Tersimpan'; btn.style.background = '#10b981'
        } catch {
            btn.textContent = 'Gagal'; btn.style.background = '#ef4444'
        } finally {
            btn.disabled = false
            setTimeout(() => { btn.textContent = 'Simpan'; btn.style.background = '#f59e0b' }, 2000)
        }
    }

    #renderEditTable(data, state) {
        const subGolKode   = this._editTarif ?? state.tarif ?? (data.tarif?.[0] ?? '')
        const targetArr    = data.rencanaData?.[subGolKode]   ?? new Array(12).fill(null)
        const realisasiArr = data.realisasiData?.[subGolKode] ?? new Array(12).fill(null)

        const rows = BULAN_NAMA.map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'nilai_kva_target',    value: targetArr[i]    ?? '', color: '#ff9800' },
                { key: 'nilai_kva_realisasi', value: realisasiArr[i] ?? '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'kvaEditContainer', rows, this._tahun < TAHUN_INI,
            async (ri, values) => {
                if (values.nilai_kva_target    !== null) await this.#saveNilaiKva(this._tahun, ri + 1, subGolKode, 'target', values.nilai_kva_target)
                if (values.nilai_kva_realisasi !== null) await this.#saveNilaiKva(this._tahun, ri + 1, subGolKode, 'realisasi', values.nilai_kva_realisasi)
            },
            ['Bulan', 'Target KVA', 'Realisasi KVA'],
            (ri, values) => {
                if (values.nilai_kva_target    !== null) targetArr[ri]    = values.nilai_kva_target
                if (values.nilai_kva_realisasi !== null) realisasiArr[ri] = values.nilai_kva_realisasi
                const sliceIdx = (state.bulan ?? 11) + 1
                this.#renderMainCharts(data, subGolKode, state.view === 'akumulasi', this.#getLabels().slice(0, sliceIdx), sliceIdx)
            }
        )
    }

    async #saveNilaiKva(tahun, bulan, subGolonganKode, tipe, nilaiKva) {
        const res = await fetch(API_KVA_UPDATE, {
            method: 'POST', headers: csrfHeaders(),
            body: JSON.stringify({ tahun, bulan, sub_golongan_kode: subGolonganKode, tipe, nilai_kva: nilaiKva }),
        })
        if (!res.ok) throw new Error('Gagal menyimpan nilai KVA')
        return res.json()
    }

    #updateEditWarning() {
        const isOld = this._tahun < TAHUN_INI
        const w1 = document.getElementById('kvaEditWarning')
        const w2 = document.getElementById('kvaEditWarning2')
        if (w1) w1.style.display = isOld ? 'inline-block' : 'none'
        if (w2) w2.style.display = isOld ? 'inline-block' : 'none'
    }

    #initCrud(state, onChange) {
        const modalMuat  = document.getElementById('modalMuatKva')
        const modalHapus = document.getElementById('modalHapusKva')
        const modalBuat  = document.getElementById('modalBuatKva')

        const btnMuat = document.getElementById('btnMuatKva')
        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatKva')?.addEventListener('click', () => { if (modalMuat) modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatKva')?.addEventListener('click', () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunKva')?.value)
                if (modalMuat) modalMuat.style.display = 'none'
                this._tahun = tahun; state.tahun = tahun; onChange()
            })
        }

        const btnHapus = document.getElementById('btnHapusKva')
        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusKva')?.addEventListener('click', () => { if (modalHapus) modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusKva')?.addEventListener('click', async () => {
                const tahun = document.getElementById('hapusTahunKva')?.value
                const tipe  = document.getElementById('hapusTipeKva')?.value
                const ok = await confirmAction('Hapus Data KVA?', `Hapus data KVA tahun ${tahun} (${tipe})? Tidak dapat dibatalkan.`)
                if (!ok) return
                if (modalHapus) modalHapus.style.display = 'none'
                try {
                    const res = await fetch(API_KVA_DELETE, { method: 'POST', headers: csrfHeaders(), body: JSON.stringify(tipe === 'semua' ? { tahun } : { tahun, tipe }) })
                    if (!res.ok) throw new Error()
                    onChange()
                } catch { notify('Gagal menghapus data KVA', 'error') }
            })
        }

        const btnBuat = document.getElementById('btnBuatKva')
        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatKva')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatKva')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('buatTahunKva')?.value)
                const tipe  = document.getElementById('buatTipeKva')?.value
                if (modalBuat) modalBuat.style.display = 'none'
                let ok = true
                try {
                    const res = await fetch(API_KVA_TAHUN, { method: 'POST', headers: csrfHeaders(), body: JSON.stringify({ tahun, tipe }) })
                    ok = res.ok
                } catch { ok = false }
                window.AppNotify?.toast(ok ? `Data KVA tahun ${tahun} berhasil dibuat.` : 'Gagal membuat data KVA.', ok ? 'success' : 'error')
                this._tahun = tahun; state.tahun = tahun; onChange()
            })
        }
    }
}
