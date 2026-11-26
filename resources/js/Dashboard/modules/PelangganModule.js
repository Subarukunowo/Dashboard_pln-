import { confirmAction, notify, renderEditTable, upsert, populateGroupedTarif, TAHUN_INI } from '../utils/CrudHelper.js'

const LABELS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
const API    = '/api/v1/fact/pelanggan'

export default class PelangganModule {
    constructor(chart, service) {
        this.chart   = chart
        this.service = service
        this._tahun  = TAHUN_INI
        this._data   = null
    }

    render(data, state) {
        if (!data) return
        this._data  = data
        this._tahun = data.tahun_efektif ?? TAHUN_INI

        const warning = document.getElementById('pelangganWarning')
        if (warning) warning.style.display = data.is_fallback ? 'inline-block' : 'none'

        const r     = data.rencanaData[state.tarif]   || new Array(12).fill(0)
        const rl    = data.realisasiData[state.tarif] || new Array(12).fill(0)
        const delta = this._buildMainCharts(r, rl)
        const gol   = this._buildGolonganCharts(data, state.bulan)

        this.#populateTahunOptions(data)
        populateGroupedTarif('filterTarifPelanggan', data.tarif, state.tarif || 'JUMLAH')
        populateGroupedTarif('filterGolonganEditPelanggan', data.tarif, state.tarif || 'JUMLAH', { forceRefresh: true })
        this.#renderBarTable(r, rl)
        this.#renderDeltaTable(LABELS, delta)
        this.#renderPieTable(gol.pieLabels, gol.pieData)
        this.#renderGolTable(gol.pieLabels, gol.pieTarget, gol.pieReal24)
        this.#renderRkapTable(data)
        this.#renderEditTable(data, state)
    }

    _buildMainCharts(r, rl) {
        this.chart.make('chartPelangganBar', 'bar', LABELS, [
            { label: 'Rencana',   data: r,  backgroundColor: '#ff9800' },
            { label: 'Realisasi', data: rl, backgroundColor: '#00ff88' },
        ])
        const delta = [], colors = []
        for (let i = 0; i < rl.length; i++) {
            const val = rl[i] - (r[i] || 0)
            delta.push(val)
            colors.push(val >= 0 ? '#00ff88' : '#f44336')
        }
        this.chart.make('chartPelangganDelta', 'bar', LABELS, [{ label: 'Delta', data: delta, backgroundColor: colors }])
        return delta
    }

    _buildGolonganCharts(data, bulan) {
        const pieLabels = [], pieData = [], pieTarget = [], pieReal24 = []
        for (const g of (data.golongan ?? [])) {
            pieLabels.push(g.replace(/ \(.\) ?/, ''))
            const tgt = (data.targetGolAkum[g] || [])[bulan] || 0
            pieData.push(tgt)
            pieTarget.push(tgt)
            pieReal24.push((data.realisasiGolAkum[g] || [])[bulan] || 0)
        }
        this.chart.pie('chartPelangganPie', pieLabels, pieData)
        this.chart.make('chartPelangganGol', 'bar', pieLabels, [
            { label: 'Target Tahun Ini', data: pieTarget, backgroundColor: '#ff9800' },
            { label: 'Realisasi Lalu',   data: pieReal24, backgroundColor: '#2196f3' },
        ])
        return { pieLabels, pieData, pieTarget, pieReal24 }
    }

    initFilters(state, onChange) {
        document.getElementById('filterTarifPelanggan')?.addEventListener('change', e => {
            state.tarif = e.target.value
            const editSel = document.getElementById('filterGolonganEditPelanggan')
            if (editSel) editSel.value = e.target.value
            onChange()
        })

        document.getElementById('filterGolonganEditPelanggan')?.addEventListener('change', e => {
            state.tarif = e.target.value
            const topSel = document.getElementById('filterTarifPelanggan')
            if (topSel) topSel.value = e.target.value
            onChange()
        })

        document.getElementById('filterBulanPelanggan')?.addEventListener('change', e => {
            state.bulan = Number.parseInt(e.target.value)
            onChange()
        })

        document.getElementById('filterTahunPelanggan')?.addEventListener('change', async e => {
            await this.#switchTahun(Number.parseInt(e.target.value), state, onChange)
        })

        this.#initCrud(state, onChange)
    }

    #populateTahunOptions(data) {
        if (!data.availableYears?.length) return
        const key = data.availableYears.join(',')
        const sel = document.getElementById('filterTahunPelanggan')
        if (!sel) return
        if (sel.dataset.populated !== key) {
            sel.innerHTML = data.availableYears.map(y => `<option value="${y}">${y}</option>`).join('')
            sel.dataset.populated = key
        }
        sel.value = String(this._tahun)
    }

    #renderBarTable(r, rl) {
        const tbody = document.getElementById('pelangganSideTable')
        if (!tbody) return
        tbody.innerHTML = LABELS.map((bln, i) => {
            const d     = (rl[i] || 0) - (r[i] || 0)
            const color = d >= 0 ? 'var(--accent-green)' : '#f44336'
            return `<tr>
                <td>${bln}</td>
                <td style="color:#ff9800;">${(r[i] || 0).toLocaleString('id-ID')}</td>
                <td style="color:var(--accent-green);">${(rl[i] || 0).toLocaleString('id-ID')}</td>
                <td style="color:${color}; font-weight:600;">${d >= 0 ? '+' : ''}${d.toLocaleString('id-ID')}</td>
            </tr>`
        }).join('')
    }

    #renderDeltaTable(labels, delta) {
        const tbody = document.getElementById('tabelPelangganDelta')
        if (!tbody) return
        tbody.innerHTML = labels.map((bln, i) => {
            const d     = delta[i] || 0
            const color = d >= 0 ? '#00ff88' : '#f44336'
            return `<tr><td>${bln}</td><td style="color:${color}; font-weight:600;">${d >= 0 ? '+' : ''}${d.toLocaleString('id-ID')}</td></tr>`
        }).join('')
    }

    #renderPieTable(labels, data) {
        const tbody = document.getElementById('pelangganPieTable')
        if (!tbody) return
        const total = data.reduce((a, b) => a + b, 0)
        tbody.innerHTML = labels.map((lbl, i) => {
            const pct = total ? ((data[i] / total) * 100).toFixed(1) : '0.0'
            return `<tr><td>${lbl}</td><td style="color:var(--accent-green);">${(data[i] || 0).toLocaleString('id-ID')}</td><td style="color:#aaa;">${pct}%</td></tr>`
        }).join('')
    }

    #renderGolTable(labels, target, real24) {
        const tbody = document.getElementById('tabelPelangganGol')
        if (!tbody) return
        tbody.innerHTML = labels.map((lbl, i) => `<tr>
            <td>${lbl}</td>
            <td style="color:#ff9800;">${(target[i] || 0).toLocaleString('id-ID')}</td>
            <td style="color:#2196f3;">${(real24[i] || 0).toLocaleString('id-ID')}</td>
        </tr>`).join('')
    }

    #renderRkapTable(data) {
        const tbody = document.getElementById('tabelRkapPelanggan')
        if (!tbody || !data.rkapData) return
        tbody.innerHTML = data.rkapData.map(d =>
            '<tr>' +
            '<td style="border-right:1px solid #444;">' + d.golongan + '</td>' +
            '<td>' + d.targetTw1.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.targetTw2.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.targetTw3.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.targetTw4.toLocaleString('id-ID') + '</td>' +
            '<td style="border-right:1px solid #444;">' + d.targetTotal.toLocaleString('id-ID') + '</td>' +
            '<td style="border-left:1px solid #444;">' + d.realTw1.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.realTw2.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.realTw3.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.realTw4.toLocaleString('id-ID') + '</td>' +
            '<td>' + d.realTotal.toLocaleString('id-ID') + '</td>' +
            '<td style="color:' + (d.pencapaian >= 1 ? '#00ff88' : '#f44336') + ';font-weight:600;">' +
            (d.pencapaian * 100).toFixed(2) + '%</td>' +
            '</tr>'
        ).join('')
    }

    #renderEditTable(data, state) {
        const isReadOnly = this._tahun < TAHUN_INI
        const tarif      = state.tarif
        const r          = data.rencanaData?.[tarif]   ?? new Array(12).fill(null)
        const rl         = data.realisasiData?.[tarif] ?? new Array(12).fill(null)

        const rows = LABELS.map((bln, i) => ({
            label: bln,
            fields: [
                { key: 'nilai_target',    value: r[i]  ?? '', color: '#ff9800' },
                { key: 'nilai_realisasi', value: rl[i] ?? '', color: '#00ff88' },
            ],
        }))

        renderEditTable(
            'pelangganEditContainer',
            rows,
            isReadOnly,
            async (ri, values) => {
                const bulan = ri + 1
                const base  = { tahun: this._tahun, bulan, sub_golongan_kode: tarif, is_triwulan: 0, is_akumulasi: 0, sumber: 'manual', nilai_pelanggan: 0 }
                if (values.nilai_target !== null)
                    await upsert(API, { tahun: this._tahun, bulan, sub_golongan_kode: tarif, tipe: 'target', is_triwulan: 0, is_akumulasi: 0 },
                        { ...base, tipe: 'target', nilai_pelanggan: values.nilai_target })
                if (values.nilai_realisasi !== null)
                    await upsert(API, { tahun: this._tahun, bulan, sub_golongan_kode: tarif, tipe: 'realisasi', is_triwulan: 0, is_akumulasi: 0 },
                        { ...base, tipe: 'realisasi', nilai_pelanggan: values.nilai_realisasi })
            },
            ['Bulan', 'Target', 'Realisasi'],
            (ri, values) => {
                if (values.nilai_target    !== null) r[ri]  = values.nilai_target
                if (values.nilai_realisasi !== null) rl[ri] = values.nilai_realisasi
                const delta = this._buildMainCharts(r, rl)
                this.#renderBarTable(r, rl)
                this.#renderDeltaTable(LABELS, delta)
            }
        )

        const w = document.getElementById('pelangganEditWarning')
        if (w) w.style.display = isReadOnly ? 'inline-block' : 'none'
    }

    async #switchTahun(tahun, state, onChange) {
        this._tahun = tahun
        state.tahun = tahun
        if (this.service?.getData) {
            const data = await this.service.getData(tahun)
            if (data) {
                this._data = data
                this.render(data, state)
                return
            }
        }
        onChange()
    }

    #initCrud(state, onChange) {
        const btnMuat    = document.getElementById('btnMuatPelanggan')
        const btnHapus   = document.getElementById('btnHapusPelanggan')
        const modalMuat  = document.getElementById('modalMuatPelanggan')
        const modalHapus = document.getElementById('modalHapusPelanggan')

        if (btnMuat && !btnMuat._bound) {
            btnMuat._bound = true
            btnMuat.addEventListener('click', () => { modalMuat.style.display = 'flex' })
            document.getElementById('btnBatalMuatPelanggan')?.addEventListener('click', () => { modalMuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiMuatPelanggan')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('muatTahunPelanggan').value)
                const tipe  = document.getElementById('muatTipePelanggan').value
                try {
                    await this.service.muatData(tahun, tipe)
                    modalMuat.style.display = 'none'
                    await this.#switchTahun(tahun, state, onChange)
                } catch { window.AppNotify?.toast('Gagal memuat data', 'error') }
            })
        }

        if (btnHapus && !btnHapus._bound) {
            btnHapus._bound = true
            btnHapus.addEventListener('click', () => { modalHapus.style.display = 'flex' })
            document.getElementById('btnBatalHapusPelanggan')?.addEventListener('click', () => { modalHapus.style.display = 'none' })
            document.getElementById('btnKonfirmasiHapusPelanggan')?.addEventListener('click', async () => {
                const tahun = document.getElementById('hapusTahunPelanggan').value
                const tipe  = document.getElementById('hapusTipePelanggan').value
                const ok = await confirmAction('Hapus Data Pelanggan?', `Hapus data pelanggan tahun ${tahun} (${tipe})? Tidak dapat dibatalkan.`)
                if (!ok) return
                try {
                    await this.service.hapusData(tahun, tipe)
                    modalHapus.style.display = 'none'
                    await this.#switchTahun(Number.parseInt(tahun), state, onChange)
                } catch { notify('Gagal menghapus data', 'error') }
            })
        }

        const modalBuat = document.getElementById('modalBuatPelanggan')
        const btnBuat   = document.getElementById('btnBuatPelanggan')
        if (btnBuat && !btnBuat._bound) {
            btnBuat._bound = true
            btnBuat.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'flex' })
            document.getElementById('btnBatalBuatPelanggan')?.addEventListener('click', () => { if (modalBuat) modalBuat.style.display = 'none' })
            document.getElementById('btnKonfirmasiBuatPelanggan')?.addEventListener('click', async () => {
                const tahun = Number.parseInt(document.getElementById('buatTahunPelanggan')?.value)
                const tipe  = document.getElementById('buatTipePelanggan')?.value
                if (modalBuat) modalBuat.style.display = 'none'

                const csrf  = document.querySelector('meta[name="csrf-token"]')?.content
                let ok = true
                try {
                    const res = await fetch(`${API}/buat-tahun`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                        body: JSON.stringify({ tahun, tipe }),
                    })
                    if (!res.ok) ok = false
                } catch { ok = false }

                window.AppNotify?.toast(ok ? `Data Pelanggan tahun ${tahun} berhasil dibuat.` : 'Gagal membuat data.', ok ? 'success' : 'error')
                await this.#switchTahun(tahun, state, onChange)
            })
        }
    }
}
