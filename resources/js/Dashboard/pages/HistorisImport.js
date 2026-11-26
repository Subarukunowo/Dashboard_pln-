import { fillDataFromRows } from './historis/HistorisExcelFill.js'

const CONFIG = { allowedExts: ['xlsx', 'xls', 'csv'], maxWaitMs: 15000, pollIntervalMs: 250 }
const $ = (id) => document.getElementById(id)

const els = {
    fileInput: $('excelFileInput'),
    btnPick:   $('btnPickExcel'),
    wrap:      $('entryTableWrap'),
    overlay:   $('tableDragOverlay'),
    status:    $('importStatusBar'),
    statusTxt: $('importStatusText'),
    progTrack: $('importProgressTrack'),
    progFill:  $('importProgressFill'),
    btnClear:  $('btnClearImport'),
}

const INPUT_SELECTORS = [
    '#entryTbody .data-input', 'tbody .data-input', '.entry-table .data-input',
    'input[data-metrik-kode]', 'input[name*="metrik"]', '#entryTbody input[name^="entries["]',
    'tbody input[name^="entries["]', '.entry-table input[type="number"]', '#entryTbody input[type="number"]',
]

function isValidFile(file) {
    if (!file) return false
    const ext = file.name.split('.').pop().toLowerCase()
    return CONFIG.allowedExts.includes(ext) && file.size <= 50 * 1024 * 1024
}

function tryFindInputs() {
    for (const sel of INPUT_SELECTORS) {
        try {
            const found = document.querySelectorAll(sel)
            if (found?.length > 0) return Array.from(found)
        } catch {}
    }
    return null
}

function waitForInputs() {
    return new Promise((resolve) => {
        const existing = tryFindInputs()
        if (existing?.length) { resolve(existing); return }

        let observer = null, timeout = null, pollInterval = null
        const cleanup = () => {
            if (observer) { observer.disconnect(); observer = null }
            if (timeout) { clearTimeout(timeout); timeout = null }
            if (pollInterval) { clearInterval(pollInterval); pollInterval = null }
        }
        const check = () => {
            const found = tryFindInputs()
            if (found?.length) { cleanup(); resolve(found) }
        }
        pollInterval = setInterval(check, CONFIG.pollIntervalMs)
        try {
            observer = new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length > 0)) check() })
            observer.observe(document.body, { childList: true, subtree: true })
        } catch {}
        timeout = setTimeout(() => { cleanup(); resolve(tryFindInputs() || []) }, CONFIG.maxWaitMs)
    })
}

function parseExcel(buf, fname, inputs) {
    try {
        progress(35, 60, 350)
        const wb   = XLSX.read(buf, { type: 'array' })
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })

        if (rows[1]?.[0]?.toString().length > 100 && (!rows[2] || !rows[2][0]?.toString().trim())) {
            status('error', 'Format Excel tidak sesuai. Pastikan tiap metrik berada pada baris terpisah (Kolom A).')
            return
        }

        const result = fillDataFromRows(rows, inputs)
        progress(60, 100, 260, () => {
            if (result.success > 0) {
                status('success', `<strong>${esc(fname)}</strong>: ${result.success} data berhasil diisi`)
            } else if (result.skipped > 0) {
                status('warning', 'File dibaca namun tidak ada data metrik yang cocok.')
            } else {
                status('error', 'Tidak ada data yang bisa diproses. Pastikan template Excel sesuai.')
            }
        })
    } catch (err) {
        status('error', `Error: ${err.message || 'Format file tidak valid'}`)
    }
}

async function onFileSelect(file) {
    if (!isValidFile(file)) { status('error', 'Format atau ukuran file tidak valid.'); return }
    status('loading', `Membaca <strong>${esc(file.name)}</strong>...`, true)
    progress(0, 15, 180)

    const inputs = await waitForInputs()
    if (!inputs?.length) {
        status('error', 'Input tabel tidak ditemukan. Klik "Muat Data" terlebih dahulu.')
        return
    }
    progress(15, 35, 250)

    const reader = new FileReader()
    reader.onload  = (e) => parseExcel(e.target.result, file.name, inputs)
    reader.onerror = () => status('error', 'Gagal membaca file')
    reader.readAsArrayBuffer(file)
}

function status(type, html, showProg = false) {
    if (!els.status) return
    els.status.style.display = 'block'
    els.statusTxt.innerHTML = html
    els.status.className = `import-status-bar import-status-${type}`
    if (els.progTrack) els.progTrack.style.display = showProg ? 'block' : 'none'
    if (!showProg && els.progFill) els.progFill.style.width = '0%'
}

function progress(from, to, dur, cb) {
    if (!els.progFill) { cb?.(); return }
    const start = performance.now()
    const step = (now) => {
        const p = Math.min((now - start) / dur, 1)
        els.progFill.style.width = `${from + (to - from) * p}%`
        if (p < 1) requestAnimationFrame(step)
        else cb?.()
    }
    requestAnimationFrame(step)
}

function esc(s) {
    if (!s) return ''
    const d = document.createElement('div')
    d.textContent = s
    return d.innerHTML
}

function reset() {
    if (els.status) els.status.style.display = 'none'
    if (els.fileInput) els.fileInput.value = ''
    if (els.progFill) els.progFill.style.width = '0%'
}

function init() {
    els.btnPick?.addEventListener('click', () => els.fileInput?.click())
    els.fileInput?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) onFileSelect(f) })
    els.btnClear?.addEventListener('click', reset)

    if (els.wrap) {
        ['dragenter', 'dragover'].forEach(ev =>
            els.wrap.addEventListener(ev, (e) => {
                if (!e.dataTransfer?.types?.includes('Files')) return
                e.preventDefault(); e.stopPropagation()
                els.overlay.style.display = 'flex'
            })
        )
        els.wrap.addEventListener('dragleave', (e) => { if (!els.wrap.contains(e.relatedTarget)) els.overlay.style.display = 'none' })
        els.wrap.addEventListener('drop', (e) => {
            e.preventDefault(); e.stopPropagation(); els.overlay.style.display = 'none'
            const file = e.dataTransfer.files[0]
            if (file && isValidFile(file)) onFileSelect(file)
            else status('error', 'Format file harus .xlsx, .xls, atau .csv')
        })
    }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
