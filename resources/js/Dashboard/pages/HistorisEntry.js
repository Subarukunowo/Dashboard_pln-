import { convertVADisplay, dominantVASatuan, buildEntryTableView } from './historis/HistorisEntryTable.js'

const State = { isLocked: false, panelOpen: false, currentData: null }

const Config = {
    endpoints: { loadData: '/fact-historis/existing-data', saveData: '/fact-historis' },
    metrics: [
        { kode: 'daya_va',         nama: 'Daya Tersambung',           satuan: 'VA',        autoConvertVA: true },
        { kode: 'delta_gwh',       nama: 'Delta GWh',                 satuan: 'GWh'       },
        { kode: 'growth',          nama: 'Growth',                    satuan: '%'         },
        { kode: 'komposisi',       nama: 'Komposisi',                 satuan: '%'         },
        { kode: 'kwh_jual',        nama: 'KWH Jual',                  satuan: 'KWH'       },
        { kode: 'mwh_jual',        nama: 'MWH Jual',                  satuan: 'MWH'       },
        { kode: 'pelanggan',       nama: 'Pelanggan',                 satuan: 'pelanggan' },
        { kode: 'pertumbuhan_yoy', nama: 'Pertumbuhan YoY Kumulatif', satuan: '%'         },
        { kode: 'rpkwh',           nama: 'RP/KWH Jual',               satuan: 'Rp/KWh'    },
        { kode: 'rupiah',          nama: 'Rupiah Penjualan',          satuan: 'Rp'        },
    ],
    golBadgeClass: { S: 'h-s', R: 'h-r', B: 'h-b', I: 'h-i', P: 'h-p', M: 'h-m', TOTAL: 'h-t' },
    statusStyles: {
        success: 'background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);color:#10b981;',
        error:   'background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.3);color:#ef4444;',
        warning: 'background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);color:#f59e0b;',
        info:    'background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.3);color:#38bdf8;',
    },
    bulanNames: ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'],
}

const DOM = {}

function cacheElements() {
    [
        'inputTahun','inputBulan','btnLoadData','entrySaveBtn',
        'btnFillAll','btnClearAll','entryStatus','entryLocked',
        'entryTableWrap','entryThead','entryTbody',
        'entryPanel','entryChevron','entryToggleBtn',
    ].forEach(id => { DOM[id] = document.getElementById(id) })
}

const Utils = {
    getCsrfToken: () => document.querySelector('meta[name="csrf-token"]')?.content ?? '',
    getBulanName: num => Config.bulanNames[+num] || '',
    parseInteger: (val, fallback = null) => {
        const n = Number.parseInt(val, 10)
        return Number.isNaN(n) ? fallback : n
    },
    isValidDate: (tahun, bulan) => Number.isInteger(tahun) && Number.isInteger(bulan) && tahun >= 1900 && tahun <= 2100 && bulan >= 1 && bulan <= 12,
    getSatuan: metrikKode => Config.metrics.find(m => m.kode === metrikKode)?.satuan ?? null,
    convertVADisplay,
    dominantVASatuan: () => dominantVASatuan(DOM.entryTbody),
}

const UI = {
    setStatus(message, type = 'info') {
        if (!DOM.entryStatus) return
        const base = 'display:block;padding:8px 14px;border-radius:7px;font-size:0.78rem;margin-bottom:10px;'
        DOM.entryStatus.style.cssText = (Config.statusStyles[type] ?? Config.statusStyles.info) + base
        DOM.entryStatus.textContent = message
        if (type === 'success') {
            setTimeout(() => { if (DOM.entryStatus?.textContent === message) DOM.entryStatus.style.display = 'none' }, 4000)
        }
    },
    setLoading(loading) {
        if (DOM.entryTableWrap) DOM.entryTableWrap.style.display = loading ? 'none' : 'block'
        if (DOM.entryLocked)   DOM.entryLocked.style.display = 'none'
        if (DOM.entrySaveBtn)  DOM.entrySaveBtn.style.display = loading || State.isLocked ? 'none' : 'inline-flex'
        if (DOM.btnLoadData) {
            DOM.btnLoadData.disabled  = loading
            DOM.btnLoadData.innerHTML = loading ? '<i class="fas fa-spinner fa-spin"></i> Loading...' : '<i class="fas fa-rotate-right"></i> Muat Data'
        }
    },
    togglePanel() {
        if (!DOM.entryPanel) return
        State.panelOpen = !State.panelOpen
        DOM.entryPanel.hidden = !State.panelOpen
        DOM.entryToggleBtn?.setAttribute('aria-expanded', String(State.panelOpen))
        DOM.entryChevron?.classList.toggle('open', State.panelOpen)
    },
    showLocked(message) {
        if (DOM.entryLocked) {
            DOM.entryLocked.innerHTML = `<i class="fas fa-lock"></i> <strong>Periode Terkunci</strong><br>${message || 'Data sudah tidak dapat diedit.'}`
            DOM.entryLocked.style.display = 'block'
        }
        if (DOM.entryTableWrap) DOM.entryTableWrap.style.display = 'none'
        if (DOM.entrySaveBtn)   DOM.entrySaveBtn.style.display = 'none'
        State.isLocked = true
    },
    highlightSaved() {
        document.querySelectorAll('#entryTbody .data-input.has-value').forEach(inp => {
            inp.style.borderColor = '#10b981'; inp.style.background = 'rgba(16,185,129,0.05)'
            setTimeout(() => { inp.style.borderColor = ''; inp.style.background = '' }, 2000)
        })
    },
}

function handleDataInputChange() {
    this.classList.toggle('has-value', this.value !== '')
    if (this.dataset.metrikKode !== 'daya_va') return
    const conv = this.value !== '' ? convertVADisplay(this.value) : null
    const hint = this.closest('td')?.querySelector('.va-hint')
    if (hint) hint.textContent = conv ? `${conv.nilai} ${conv.satuan}` : ''
    this.title = this.value ? `${Number(this.value).toLocaleString('id-ID')} VA` : ''
    const satuanSpan = document.getElementById('satuan-daya_va')
    if (satuanSpan) satuanSpan.textContent = dominantVASatuan(DOM.entryTbody)
}

function buildEntryTable(data) {
    buildEntryTableView(DOM, Config, State, data, handleDataInputChange)
}

async function loadEntryData() {
    const tahun = Utils.parseInteger(DOM.inputTahun?.value)
    const bulan = Utils.parseInteger(DOM.inputBulan?.value)
    if (!Utils.isValidDate(tahun, bulan)) { UI.setStatus('Pilih tahun dan bulan terlebih dahulu', 'warning'); return }

    UI.setStatus('Memuat data...', 'info'); UI.setLoading(true)
    try {
        const res = await fetch(`${Config.endpoints.loadData}?tahun=${tahun}&bulan=${bulan}`, { headers: { Accept: 'application/json' } })
        const ct  = res.headers.get('content-type') ?? ''
        if (!ct.includes('application/json')) {
            const text = await res.text()
            if (text.trim().startsWith('<')) throw new Error('Session habis. Silakan refresh atau login ulang.')
            throw new Error(`Response tidak valid (${ct})`)
        }
        const result = await res.json()
        if (!res.ok || result.locked || !result.success) { UI.showLocked(result.message || 'Data terkunci'); return }

        State.isLocked = false
        State.currentData = result.data ?? {}
        buildEntryTable(State.currentData)
        if (DOM.entryTableWrap) DOM.entryTableWrap.style.display = 'block'
        if (DOM.entrySaveBtn)   DOM.entrySaveBtn.style.display   = 'inline-flex'
        UI.setStatus(`✓ ${Utils.getBulanName(bulan)} ${tahun} dimuat${result.reason ? ` • ${result.reason}` : ''}`, 'success')
    } catch (err) {
        UI.setStatus(`Gagal memuat: ${err.message}`, 'error')
    } finally {
        UI.setLoading(false)
    }
}

async function saveEntryData() {
    if (State.isLocked) { UI.setStatus('Data terkunci, tidak dapat disimpan', 'error'); return }
    const tahun = Utils.parseInteger(DOM.inputTahun?.value)
    const bulan = Utils.parseInteger(DOM.inputBulan?.value)
    if (!Utils.isValidDate(tahun, bulan)) { UI.setStatus('Pilih tahun dan bulan terlebih dahulu', 'warning'); return }

    const entries = []
    document.querySelectorAll('#entryTbody .data-input').forEach(input => {
        const nilai = Number.parseFloat(input.value)
        if (!Number.isNaN(nilai) && input.dataset.metrikKode && input.dataset.golongan) {
            entries.push({ metrik_kode: input.dataset.metrikKode, golongan_kode: input.dataset.golongan, nilai, satuan: Utils.getSatuan(input.dataset.metrikKode) })
        }
    })
    if (!entries.length) { UI.setStatus('Tidak ada data untuk disimpan', 'warning'); return }

    const btn = DOM.entrySaveBtn, originalHtml = btn?.innerHTML
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...' }

    try {
        const csrf = Utils.getCsrfToken()
        if (!csrf) throw new Error('CSRF token tidak ditemukan')
        const res = await fetch(Config.endpoints.saveData, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            body: JSON.stringify({ tahun, bulan, data: entries }),
        })
        const result = await res.json()
        if (!res.ok || !result.success) throw new Error(result.message ?? `HTTP ${res.status}`)
        UI.setStatus(`✓ ${result.message}`, 'success')
        UI.highlightSaved()
        return true
    } catch (err) {
        UI.setStatus(`Gagal: ${err.message}`, 'error')
        return false
    } finally {
        if (btn && originalHtml) { btn.disabled = false; btn.innerHTML = originalHtml }
    }
}

function setAllInputs(value, msg) {
    if (State.isLocked) return
    document.querySelectorAll('#entryTbody .data-input').forEach(input => {
        input.value = value
        input.classList.toggle('has-value', value !== '')
        input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    UI.setStatus(msg, 'info')
}

function init() {
    cacheElements()
    DOM.entryToggleBtn?.addEventListener('click', UI.togglePanel.bind(UI))
    DOM.btnLoadData?.addEventListener('click',   e => { e?.preventDefault(); loadEntryData() })
    DOM.entrySaveBtn?.addEventListener('click',  e => { e?.preventDefault(); saveEntryData() })
    DOM.btnFillAll?.addEventListener('click',    () => setAllInputs(0, 'Semua field diisi dengan 0'))
    DOM.btnClearAll?.addEventListener('click',   () => setAllInputs('', 'Form dikosongkan'))
    document.querySelectorAll('.cb-golongan').forEach(cb => cb.closest('.hist-gol-chip')?.classList.toggle('checked', cb.checked))
}

globalThis.HistorisEntry = {
    load: loadEntryData, save: saveEntryData, buildTable: buildEntryTable,
    togglePanel: () => UI.togglePanel(), setStatus: (m, t) => UI.setStatus(m, t),
    getState: () => ({ ...State }), utils: Utils,
}
globalThis.entryBuildTable  = buildEntryTable
globalThis.loadEntryData    = loadEntryData
globalThis.saveEntryData    = saveEntryData
globalThis.toggleEntryPanel = () => UI.togglePanel()

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
