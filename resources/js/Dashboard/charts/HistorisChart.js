import { chartColors, getChartDefaults, styleShadcnDatasets, onThemeChange } from '../utils/ThemeChart.js'
import { isGrowth, isDayaVA, formatNilai, renderHistorisTable } from './historis/HistorisTableRenderer.js'

const State = { chart: null, type: 'bar', lastData: null, tableVisible: false, initialized: false }
const el = (id) => document.getElementById(id)

function currentMetrik() {
    return el('histMetrik')?.value ?? ''
}

function getSatuan() {
    if (isGrowth(currentMetrik())) return '%'
    if (isDayaVA(currentMetrik())) return 'kVA'
    return el('histMetrik')?.selectedOptions?.[0]?.dataset?.satuan ?? ''
}

function getMetrikNama() {
    const base = el('histMetrik')?.selectedOptions?.[0]?.text?.split('(')[0]?.trim() || 'Metrik'
    return isDayaVA(currentMetrik()) ? base.replace(/\(VA\)$/i, '(kVA)') : base
}

function getSelectedGolongan() {
    return [...document.querySelectorAll('.cb-golongan:checked')].map(c => c.value)
}

function setWarning(msg, type = 'warning') {
    const box = el('histWarning')
    if (!box) return
    if (!msg) { box.style.display = 'none'; return }
    const styles = {
        warning: 'background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);color:#f59e0b;',
        error:   'background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.3);color:#ef4444;',
        info:    'background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);color:#10b981;',
    }
    box.style.cssText = `display:block;border-radius:7px;padding:8px 14px;font-size:0.78rem;${styles[type] || styles.warning}`
    box.textContent = msg
    if (type !== 'error') setTimeout(() => { if (box.textContent === msg) box.style.display = 'none' }, 5000)
}

function setLoading(loading) {
    const btn = el('histBtnGenerate')
    if (!btn) return
    btn.disabled = loading
    btn.innerHTML = loading
        ? '<i class="fa-solid fa-spinner fa-spin"></i> Loading...'
        : '<i class="fa-solid fa-chart-line"></i> Generate'
}

function updateGrowthHint() {
    const mode = el('histMode')
    if (!mode) return
    const g = isGrowth(currentMetrik())
    mode.disabled = g
    mode.title = g ? 'Growth/YoY selalu mode tahunan' : ''
    if (g) mode.value = 'tahunan'
}

function setupChips() {
    const container = document.querySelector('.golongan-chips')
    if (!container || container._chipsBound) return
    container._chipsBound = true

    container.addEventListener('click', (e) => {
        const chip = e.target.closest('.hist-gol-chip')
        const cb   = chip?.querySelector('.cb-golongan')
        if (!cb) return
        cb.checked = !cb.checked
        chip.classList.toggle('checked', cb.checked)
    })

    el('histSelectAll')?.addEventListener('click', e => {
        e.preventDefault()
        document.querySelectorAll('.cb-golongan').forEach(cb => {
            cb.checked = true
            cb.closest('.hist-gol-chip')?.classList.add('checked')
        })
    })

    el('histClearAll')?.addEventListener('click', e => {
        e.preventDefault()
        document.querySelectorAll('.cb-golongan').forEach(cb => {
            cb.checked = false
            cb.closest('.hist-gol-chip')?.classList.remove('checked')
        })
        const totalCb = document.querySelector('.cb-golongan[value="TOTAL"]')
        if (totalCb) {
            totalCb.checked = true
            totalCb.closest('.hist-gol-chip')?.classList.add('checked')
        }
    })
}

function renderChart(data) {
    const canvas = el('histChart')
    if (!canvas) { setWarning('Canvas tidak ditemukan', 'error'); return false }

    const metrik  = currentMetrik()
    const satuan  = getSatuan()
    const growth  = isGrowth(metrik)
    const nLabels = data.labels?.length || 0
    const step    = nLabels > 80 ? Math.ceil(nLabels / 60) : 1

    if (el('chart-title'))       el('chart-title').textContent       = getMetrikNama()
    if (el('histChartSubtitle')) el('histChartSubtitle').textContent = `${el('histDari')?.value || '?'} – ${el('histSampai')?.value || '?'} | Satuan: ${satuan || '-'}`

    if (State.chart) { State.chart.destroy(); State.chart = null }

    try {
        const c        = chartColors()
        const defaults = getChartDefaults(v => growth ? Number(v).toFixed(1) + '%' : formatNilai(v, satuan, metrik))

        const rawDatasets = (data.datasets || []).map((d, idx) => {
            const col = d.borderColor || d.backgroundColor || c.palette[idx % c.palette.length]
            return {
                label: d.label, data: d.data || [], borderColor: col, backgroundColor: col,
                fill: State.type === 'line', spanGaps: true,
                pointRadius: State.type === 'line' && nLabels <= 24 ? 2.5 : 0,
            }
        })

        State.chart = new Chart(canvas, {
            type: State.type,
            data: { labels: data.labels || [], datasets: styleShadcnDatasets(rawDatasets, State.type, canvas) },
            options: {
                ...defaults,
                animation: { duration: 320 },
                plugins: {
                    ...defaults.plugins,
                    tooltip: {
                        ...defaults.plugins.tooltip,
                        callbacks: {
                            label: ctx => {
                                const v = ctx.raw, lbl = ctx.dataset.label
                                if (v == null) return `${lbl}: —`
                                if (growth) return `${lbl}: ${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
                                const displaySat = isDayaVA(metrik) ? 'kVA' : satuan
                                return `${lbl}: ${formatNilai(v, satuan, metrik)}${displaySat ? ' ' + displaySat : ''}`
                            },
                        },
                    },
                },
                scales: {
                    y: {
                        ...defaults.scales.y,
                        grid: { ...defaults.scales.y.grid, color: growth ? ctx => ctx.tick.value === 0 ? c.border : c.grid : c.grid },
                        beginAtZero: !growth,
                    },
                    x: {
                        ...defaults.scales.x,
                        ticks: { ...defaults.scales.x.ticks, maxRotation: 40, callback: function (val, idx) { return idx % step === 0 ? this.getLabelForValue(val) : '' } },
                    },
                },
            },
        })
        return true
    } catch (e) {
        console.error('Chart error:', e)
        setWarning(`Render chart gagal: ${e.message}`, 'error')
        return false
    }
}

function showTable() {
    State.tableVisible = true
    const card = el('histCardTable')
    if (card) card.style.display = 'block'
    const btn = el('histBtnTable')
    if (btn) { btn.classList.add('active'); btn.innerHTML = '<i class="fa-solid fa-table"></i> Tabel ✓' }
    setTimeout(() => card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
}

function hideTable() {
    State.tableVisible = false
    const card = el('histCardTable')
    if (card) card.style.display = 'none'
    const btn = el('histBtnTable')
    if (btn) { btn.classList.remove('active'); btn.innerHTML = '<i class="fa-solid fa-table"></i> Tabel' }
}

async function loadChart() {
    const dari = el('histDari')?.value, sampai = el('histSampai')?.value
    const metrik = currentMetrik(), mode = el('histMode')?.value
    const golongan = getSelectedGolongan()

    if (!dari || !sampai || !metrik) { setWarning('Lengkapi filter: Metrik, Dari, dan Sampai'); return }
    if (!golongan.length) { setWarning('Pilih minimal satu golongan tarif'); return }

    setLoading(true); setWarning('')
    try {
        const params = new URLSearchParams({ tahun_dari: dari, tahun_sampai: sampai, metrik, mode })
        golongan.forEach(g => params.append('golongan[]', g))

        const res = await fetch(`/historis/chart?${params}`, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        const json = await res.json()
        if (!json?.chart?.labels || !json?.chart?.datasets) throw new Error('Format response tidak valid')
        if (json.warning) setWarning(json.warning, 'warning')

        State.lastData = json.chart
        renderHistorisTable(json.chart, { satuan: getSatuan(), growth: isGrowth(metrik), metrik })
        if (renderChart(json.chart)) {
            const chartCard = el('histCardChart')
            if (chartCard) { chartCard.style.display = 'block'; setTimeout(() => State.chart?.resize?.(), 100) }
            if (State.tableVisible) showTable()
        }
    } catch (e) {
        setWarning(`Gagal memuat data: ${e.message}`, 'error')
    } finally {
        setLoading(false)
    }
}

async function updateMetrikList() {
    const dari = el('histDari')?.value, sampai = el('histSampai')?.value
    if (!dari || !sampai) return
    try {
        const res = await fetch(`/historis/metrik?dari=${dari}&sampai=${sampai}`)
        if (!res.ok) return
        const list = await res.json()
        const sel = el('histMetrik')
        const cur = sel?.value
        if (sel && list?.length) {
            sel.innerHTML = list.map(m => {
                const isDaya = m.kode.toLowerCase() === 'daya_va'
                const displaySatuan = isDaya ? 'kVA' : m.satuan
                const displayName   = isDaya ? m.nama.replace(/\(VA\)$/i, '(kVA)') : m.nama
                return `<option value="${m.kode}" data-satuan="${displaySatuan}" ${m.kode === cur ? 'selected' : ''}>${displayName} (${displaySatuan})</option>`
            }).join('')
        }
        updateGrowthHint()
    } catch (e) { console.warn('updateMetrikList error:', e) }
}

function bindEvents() {
    if (State.initialized) return
    el('histBtnGenerate')?.addEventListener('click', e => { e.preventDefault(); loadChart() })
    el('histBtnBar')?.addEventListener('click',      e => { e.preventDefault(); State.type = 'bar';  el('histBtnBar')?.classList.add('active'); el('histBtnLine')?.classList.remove('active'); if (State.lastData) renderChart(State.lastData) })
    el('histBtnLine')?.addEventListener('click',     e => { e.preventDefault(); State.type = 'line'; el('histBtnLine')?.classList.add('active'); el('histBtnBar')?.classList.remove('active'); if (State.lastData) renderChart(State.lastData) })
    el('histBtnTable')?.addEventListener('click',    e => { e.preventDefault(); State.tableVisible ? hideTable() : showTable() })
    el('histBtnHideTable')?.addEventListener('click',e => { e.preventDefault(); hideTable() })
    el('histMetrik')?.addEventListener('change', updateGrowthHint)
    el('histDari')?.addEventListener('change',   updateMetrikList)
    el('histSampai')?.addEventListener('change', updateMetrikList)
    setupChips()
    State.initialized = true
}

globalThis.HistorisChart = {
    load: loadChart,
    render: renderChart,
    renderTable: (d) => renderHistorisTable(d, { satuan: getSatuan(), growth: isGrowth(currentMetrik()), metrik: currentMetrik() }),
    setChartType: (t) => { State.type = t; if (State.lastData) renderChart(State.lastData) },
    showTable,
    hideTable,
    getState: () => ({ ...State }),
}

function init() {
    if (State.initialized) return
    if (typeof Chart === 'undefined') { setTimeout(init, 300); return }
    bindEvents()
    updateGrowthHint()
    onThemeChange(() => { if (State.lastData) renderChart(State.lastData) })
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
