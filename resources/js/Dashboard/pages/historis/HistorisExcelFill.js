export const METRIK_ALIASES = {
    'daya tersambung': 'daya_va', 'delta gwh': 'delta_gwh', 'growth': 'growth',
    'growth kwh': 'growth', 'komposisi': 'komposisi', 'kwh jual': 'kwh_jual',
    'mwh jual': 'mwh_jual', 'pelanggan': 'pelanggan',
    'pertumbuhan yoy kumulatif': 'pertumbuhan_yoy', 'pertumbuhan': 'pertumbuhan_yoy',
    'rp/kwh jual': 'rpkwh', 'tarif': 'rpkwh', 'rp/kwh': 'rpkwh',
    'rupiah pendapatan': 'rupiah', 'rupiah penjualan': 'rupiah', 'pendapatan': 'rupiah',
    'daya (va)': 'daya_va', 'delta (gwh)': 'delta_gwh', 'kwh': 'kwh_jual',
    'mwh': 'mwh_jual', 'penjualan': 'rupiah',
}

export const GOL_ALIASES = {
    S: ['sosial', 's (sosial)', 's'],
    R: ['rumah tangga', 'rumahtangga', 'rumah', 'residensial', 'r', 'rt'],
    B: ['bisnis', 'b (bisnis)', 'b'],
    I: ['industri', 'i (industri)', 'i'],
    P: ['publik', 'pemerintah', 'publik/ pemerintah', 'publik/pemerintah', 'p'],
    M: ['multiguna', 'multiguna v prabayar', 'meteran', 'm'],
    TOTAL: ['total', 'jumlah', 'grand total'],
}

const NAME_PATTERN = /^entries\[([^\]]+)\]\[([^\]]+)\]/i

export function buildColMap(headers) {
    const map = {}
    for (const [golCode, aliases] of Object.entries(GOL_ALIASES)) {
        const colIdx = headers.findIndex(h => aliases.includes(h))
        if (colIdx !== -1) map[golCode] = colIdx
    }
    return map
}

export function findMatch(inputs, metrikCode, golCode) {
    const mLow = metrikCode.toLowerCase(), gUp = golCode.toUpperCase()
    const byAttr = inputs.find(inp => (inp.dataset?.metrikKode || inp.dataset?.metrik || '').toLowerCase() === mLow && (inp.dataset?.golongan || '').toUpperCase() === gUp)
    if (byAttr) return byAttr

    const byName = inputs.find(inp => {
        const match = inp.name?.match(NAME_PATTERN)
        return match && match[1].toLowerCase() === mLow && match[2].toUpperCase() === gUp
    })
    if (byName) return byName

    return inputs.find(inp => inp.name && inp.name.toLowerCase().includes(mLow) && inp.name.toLowerCase().includes(golCode.toLowerCase())) || null
}

export function parseNum(v) {
    if (typeof v === 'number') return v
    if (v === null || v === undefined) return NaN
    let s = String(v).trim().replace(/[^0-9.,\-]/g, '')
    if (!s) return NaN
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
    } else if (s.includes(',')) {
        const parts = s.split(',')
        s = parts[parts.length - 1].length <= 2 ? s.replace(',', '.') : s.replace(/,/g, '')
    }
    return parseFloat(s)
}

export function fillDataFromRows(rows, inputs) {
    if (!rows || rows.length < 2) return { success: 0, skipped: 0, errors: ['No data rows'] }
    const headers = rows[0].map(h => String(h || '').trim().toLowerCase())
    const colMap  = buildColMap(headers)
    const stats   = { success: 0, skipped: 0, errors: [] }

    for (let r = 1; r < rows.length; r++) {
        _processImportRow(rows[r], colMap, inputs, stats)
    }
    return stats
}

function _processImportRow(row, colMap, inputs, stats) {
    if (!row || row.every(c => !c || String(c).trim() === '')) return
    const rawMetric = String(row[0] || '').trim().toLowerCase()
    if (!rawMetric) return
    const metricCode = METRIK_ALIASES[rawMetric]
    if (!metricCode) { stats.skipped++; return }

    for (const [golCode, colIdx] of Object.entries(colMap)) {
        if (colIdx >= row.length) continue
        const rawVal = row[colIdx]
        if (rawVal === '' || rawVal === null || rawVal === undefined) continue
        const num = parseNum(rawVal)
        if (Number.isNaN(num)) continue
        const inp = findMatch(inputs, metricCode, golCode)
        if (!inp) continue
        inp.value = num
        inp.classList.add('has-value')
        inp.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
        inp.dispatchEvent(new Event('change', { bubbles: true }))
        stats.success++
    }
}
