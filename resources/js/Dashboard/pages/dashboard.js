import BppModule             from '../modules/BppModule.js'
import PenjualanModule       from '../modules/PenjualanModule.js'
import PendapatanBatamModule from '../modules/PendapatanBatamModule.js'
import GolTarifBatamModule   from '../modules/GolTarifBatamModule.js'
import RpkwhModule           from '../modules/RpkwhModule.js'
import PelangganModule       from '../modules/PelangganModule.js'
import KvaModule             from '../modules/KvaModule.js'
import BabinModule           from '../modules/BabinModule.js'
import JamNyalaModule        from '../modules/JamNyalaModule.js'
import LossesModule          from '../modules/LossesModule.js'
import TunggakanModule       from '../modules/TunggakanModule.js'
import P2tlModule            from '../modules/P2tlModule.js'
import ChatbotModule         from '../modules/ChatbotModule.js'

import FactChartService      from '../services/FactChartService.js'
import RpkwhService          from '../services/RpkwhService.js'
import PelangganService      from '../services/PelangganService.js'
import TunggakanService      from '../services/TunggakanService.js'

import BaseChart             from '../charts/BaseChart.js'
import PendapatanBatamChart  from '../charts/PendapatanBatamChart.js'
import GolTarifBatamChart    from '../charts/GolTarifBatamChart.js'
import RpkwhChart            from '../charts/RpkwhChart.js'
import BabinChart            from '../charts/BabinChart.js'

import { initStats }         from '../layout/UpdateStats.js'
import { onThemeChange }     from '../utils/ThemeChart.js'
import CustomSelect          from '../components/CustomSelect.js'

const CURRENT_YEAR = new Date().getFullYear()
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const STAT_SECTIONS = new Set([
    'bpp', 'losses', 'penjualan', 'babin', 'jamnyala', 'goltarif',
    'pendapatan', 'rpkwh', 'pelanggan', 'kva', 'tunggakan', 'p2tl',
])

class Dashboard {
    constructor() {
        this.state = {
            global    : { month: 'all', year: String(CURRENT_YEAR) },
            bpp       : { type: 'BPP PEMBANGKIT', month: 'all', year: CURRENT_YEAR },
            penjualan : { view: 'bulanan', tarif: 'JUMLAH', month: 'all' },
            pendapatan: { view: 'bulanan', tarif: 'JUMLAH', bulan: 'all' },
            golTarif  : { tahun: String(CURRENT_YEAR), view: 'bulanan', bulan: '11', bulanRealisasi: 'all' },
            rpkwh     : { tarif: null, view: 'bulanan', bulan: '11', tahun: String(CURRENT_YEAR), kwhBulan: 'all', kwhView: 'bulanan' },
            pelanggan : { tarif: 'JUMLAH', bulan: 11 },
            kva       : { tarif: 'JUMLAH', bulan: 11, view: 'bulanan' },
            babin     : { view: 'bulanan', section: 'babin', tahun: CURRENT_YEAR, bulan: 'all' },
            jamNyala  : { tarif: 'ALL', bulan: 'all' },
            losses    : { emin: 'with' },
            tunggakan : {},
            p2tl      : { bulan: 'all' },
        }

        const rpkwhService     = new RpkwhService()
        const pelangganService = new PelangganService()
        const tunggakanService = new TunggakanService()
        const babinService     = new FactChartService('/api/chart/babin', { params: { metrik: 'kwh' } })

        this.bppModule       = new BppModule()
        this.penjualanModule = new PenjualanModule(null, MONTH_LABELS)
        this.chatbot         = new ChatbotModule()

        this.chartModules = [
            {
                key: 'pendapatan',
                service: new FactChartService('/api/chart/pendapatan'),
                module: new PendapatanBatamModule(new PendapatanBatamChart()),
                state: this.state.pendapatan,
                monthKey: 'bulan', monthSelectId: 'filterBulanPendapatan',
            },
            {
                key: 'golTarif',
                service: new FactChartService('/api/chart/pendapatan'),
                module: new GolTarifBatamModule(new GolTarifBatamChart()),
                state: this.state.golTarif,
                monthKey: 'bulanRealisasi', monthSelectId: 'filterBulanRealisasiGol',
            },
            {
                key: 'rpkwh',
                service: rpkwhService,
                module: new RpkwhModule(new RpkwhChart(), rpkwhService),
                state: this.state.rpkwh,
                monthKey: 'bulan', monthSelectId: 'filterBulanRpkwh',
            },
            {
                key: 'pelanggan',
                service: pelangganService,
                module: new PelangganModule(new BaseChart(), pelangganService),
                state: this.state.pelanggan,
                monthKey: 'bulan', monthSelectId: 'filterBulanPelanggan', numericMonth: true,
            },
            {
                key: 'kva',
                service: new FactChartService('/api/chart/kva', { params: (tahun) => ({ tahun_lalu: tahun - 1 }) }),
                module: new KvaModule(new BaseChart()),
                state: this.state.kva,
                monthKey: 'bulan', monthSelectId: 'filterBulanKva', numericMonth: true,
            },
            {
                key: 'babin',
                service: babinService,
                module: new BabinModule(new BabinChart(), (tahun) => babinService.getData(tahun)),
                state: this.state.babin,
                monthKey: 'bulan', monthSelectId: 'filterBulanBabin',
                yearKey: 'tahun', yearSelectId: 'filterTahunBabin',
            },
            {
                key: 'jamNyala',
                service: new FactChartService('/api/chart/jam-nyala', { params: { tipe: 'realisasi' } }),
                module: new JamNyalaModule(new BaseChart()),
                state: this.state.jamNyala,
                monthKey: 'bulan', monthSelectId: 'filterBulanJamNyala',
                yearKey: 'tahun', yearSelectId: 'muatTahunJamNyala',
            },
            {
                key: 'losses',
                service: new FactChartService('/api/chart/losses', { params: { tipe: 'realisasi' } }),
                module: new LossesModule(new BaseChart()),
                state: this.state.losses,
                monthKey: 'bulan', monthSelectId: 'filterBulanLosses',
                yearKey: 'tahun',
            },
            {
                key: 'tunggakan',
                service: tunggakanService,
                module: new TunggakanModule(new BaseChart(), tunggakanService),
                state: this.state.tunggakan,
                monthKey: 'bulan', monthSelectId: 'filterBulanTunggakan',
                yearKey: 'tahun',
            },
            {
                key: 'p2tl',
                service: new FactChartService('/api/chart/p2tl', {
                    params: { tipe: 'realisasi' },
                    transform: (result) => result?.data?.data ?? null,
                }),
                module: new P2tlModule(new BaseChart()),
                state: this.state.p2tl,
                monthKey: 'bulan', monthSelectId: 'filterBulanP2tl',
                yearKey: 'tahun',
            },
        ]
    }

    async init() {
        this._initChatbotEvents()
        this._initClock()
        this._initGlobalFilters()

        CustomSelect.initAll()
        document.getElementById('dashboardLayout')?.classList.add('loaded')

        this.bppModule.load(this.state.bpp.year).then(() => {
            this.bppModule.render(this.state.bpp)
            this.bppModule.initFilters(this.state.bpp, () => this.bppModule.render(this.state.bpp))
        })

        this.penjualanModule.load(CURRENT_YEAR).then(() => {
            this.penjualanModule.render(this.state.penjualan)
            this.penjualanModule.initFilters(this.state.penjualan, () => this.penjualanModule.render(this.state.penjualan))
        })

        this._loadAllModules()
    }

    _loadAllModules() {
        const jamNyalaEntry = this.chartModules.find(e => e.key === 'jamNyala')
        jamNyalaEntry?.module.init(
            jamNyalaEntry.state,
            () => jamNyalaEntry.module.render(jamNyalaEntry.data, jamNyalaEntry.state)
        )

        this.chartModules.forEach(entry => {
            entry.service.getData()
                .then(data => {
                    if (!data || (Array.isArray(data) && !data.length)) {
                        console.warn(`[Dashboard] Tidak ada data: ${entry.key}`)
                        return
                    }
                    entry.data = data
                    entry.module.render(data, entry.state)
                    entry.module.initFilters(entry.state, () => entry.module.render(entry.data, entry.state))
                })
                .catch(err => console.warn(`[Dashboard] Gagal load ${entry.key}:`, err))
        })

        document.addEventListener('sectionChange', (e) => this._showStatsForSection(e.detail.section))
        onThemeChange(() => this._rerenderAll())
        this._showStatsForSection('all')
    }

    _rerenderAll() {
        this.bppModule.render(this.state.bpp)

        this.chartModules.forEach(entry => {
            if (!entry.data) return
            try { entry.module.render(entry.data, entry.state) } catch {}
        })

        if (this.penjualanModule.data) {
            try { this.penjualanModule.render(this.state.penjualan) } catch {}
        }
    }

    _showStatsForSection(section) {
        document.querySelectorAll('[data-stat-section]').forEach(el => {
            el.style.display = 'none'
        })

        if (section === 'all') return
        if (!STAT_SECTIONS.has(section)) {
            console.warn('[Stats] unknown section:', section)
            return
        }

        document.querySelectorAll(`[data-stat-section="${section}"]`).forEach(el => {
            el.style.display = 'block'
        })

        const year  = parseInt(this.state.global.year) || CURRENT_YEAR
        const month = new Date().getMonth() + 1
        initStats(section, { year, month })
    }

    _initClock() {
        this.updateClock()
        setInterval(() => this.updateClock(), 1000)
    }

    updateClock() {
        const el = document.getElementById('clock')
        if (!el) return
        const now    = new Date()
        const locale = document.documentElement.lang === 'en' ? 'en-US' : 'id-ID'
        el.textContent = now.toLocaleDateString(locale, {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        }) + ' | ' + now.toLocaleTimeString(locale)
    }

    _initChatbotEvents() {
        const bubble   = document.getElementById('chat-bubble')
        const sendBtn  = document.getElementById('send-btn')
        const closeBtn = document.querySelector('.close-btn')

        bubble?.addEventListener('click',   e => this.chatbot.toggle(e))
        closeBtn?.addEventListener('click', e => this.chatbot.toggle(e))
        sendBtn?.addEventListener('click',  e => this.chatbot.send(e))
        this.chatbot.input?.addEventListener('keypress', e => {
            if (e.key === 'Enter') this.chatbot.send(e)
        })
    }

    _initGlobalFilters() {
        document.getElementById('filterMonth')?.addEventListener('change', e => {
            const month = e.target.value
            this.state.global.month    = month
            this.state.bpp.month       = month
            this.state.penjualan.month = month

            this._syncSelectValue('filterBulanBpp', month)
            this._syncSelectValue('filterBulanPenjualan', month)

            this.bppModule.render(this.state.bpp)
            this.penjualanModule.render(this.state.penjualan)

            this.chartModules.forEach(entry => {
                entry.state[entry.monthKey] = entry.numericMonth
                    ? (month === 'all' ? 11 : parseInt(month))
                    : month
                this._syncSelectValue(entry.monthSelectId, month)
                if (entry.data) entry.module.render(entry.data, entry.state)
            })
        })

        document.getElementById('filterYear')?.addEventListener('change', async e => {
            const year = parseInt(e.target.value)
            this.state.global.year = String(year)
            this.state.bpp.year    = year

            await this.bppModule.load(year)
            this.bppModule.render(this.state.bpp)
            this.penjualanModule.render(this.state.penjualan)

            this.chartModules.forEach(entry => {
                if (entry.yearKey) entry.state[entry.yearKey] = year
                if (entry.yearSelectId) this._syncSelectValue(entry.yearSelectId, String(year))

                entry.service.getData(year)
                    .then(data => {
                        if (!data) return
                        entry.data = data
                        entry.module.render(data, entry.state)
                    })
                    .catch(err => console.warn(`[Dashboard] Gagal reload ${entry.key}:`, err))
            })
        })
    }

    _syncSelectValue(id, value) {
        const el = document.getElementById(id)
        if (el) el.value = value
    }
}

document.addEventListener('DOMContentLoaded', () => new Dashboard().init())
