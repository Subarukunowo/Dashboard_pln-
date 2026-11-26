export function convertVADisplay(vaValue) {
    const num = Number.parseFloat(vaValue)
    if (Number.isNaN(num) || vaValue === '' || vaValue === null || vaValue === undefined) return null
    if (num >= 1_000_000) {
        return { nilai: (num / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 3 }), satuan: 'MVA' }
    }
    return { nilai: (num / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 2 }), satuan: 'KVA' }
}

export function dominantVASatuan(entryTbody) {
    const inputs = entryTbody?.querySelectorAll('.data-input[data-metrik-kode="daya_va"]') ?? []
    const hasMVA = [...inputs].some(inp => inp.value && Number.parseFloat(inp.value) >= 1_000_000)
    return hasMVA ? 'MVA' : 'KVA'
}

export function renderEntryMetricRow(metric, golongans, data, isLocked) {
    const existingRows = data?.[metric.kode] ?? []
    const cells = golongans.map(gol =>
        metric.autoConvertVA ? _renderVACell(metric, gol, existingRows, isLocked) : _renderNormalCell(metric, gol, existingRows, isLocked)
    ).join('')

    const satuanCell = metric.autoConvertVA
        ? `<td class="td-satuan"><span id="satuan-daya_va">KVA</span></td>`
        : `<td class="td-satuan">${metric.satuan}</td>`

    return `<tr><td class="td-metrik">${metric.nama}</td>${satuanCell}${cells}</tr>`
}

function _renderVACell(metric, gol, existingRows, isLocked) {
    const row = existingRows.find(r => r.golongan_kode === gol.kode)
    const nilai = row?.nilai ?? ''
    const hasValue = nilai !== ''
    const conv = hasValue ? convertVADisplay(nilai) : null

    return `<td class="td-val">
        <input type="number" step="any" class="data-input${hasValue ? ' has-value' : ''}" data-metrik-kode="${metric.kode}" data-golongan="${gol.kode}"
            value="${hasValue ? nilai : ''}" placeholder="0" title="${hasValue ? `${Number(nilai).toLocaleString('id-ID')} VA` : ''}" ${isLocked ? 'disabled' : ''}>
        <span class="va-hint" data-golongan="${gol.kode}" style="display:block;font-size:0.72rem;color:var(--text-muted,#9e9e9e);margin-top:2px;text-align:right;min-height:1em;pointer-events:none;user-select:none;letter-spacing:0.01em;">${conv ? `${conv.nilai} ${conv.satuan}` : ''}</span>
    </td>`
}

function _renderNormalCell(metric, gol, existingRows, isLocked) {
    const row = existingRows.find(r => r.golongan_kode === gol.kode)
    const nilai = row?.nilai ?? ''
    const hasValue = nilai !== '' && nilai !== null && nilai !== undefined

    return `<td class="td-val">
        <input type="number" step="any" class="data-input${hasValue ? ' has-value' : ''}" data-metrik-kode="${metric.kode}" data-golongan="${gol.kode}"
            value="${hasValue ? nilai : ''}" placeholder="0" ${isLocked ? 'disabled' : ''}>
    </td>`
}

function _collectEntryGolongans() {
    const fallback = [
        { kode: 'S', nama: 'Sosial' }, { kode: 'R', nama: 'Rumah Tangga' },
        { kode: 'B', nama: 'Bisnis' }, { kode: 'I', nama: 'Industri' },
        { kode: 'P', nama: 'Publik' }, { kode: 'M', nama: 'Multiguna' },
        { kode: 'TOTAL', nama: 'Total' },
    ]
    const golongans = []
    for (const cb of document.querySelectorAll('.cb-golongan')) {
        if (!cb.value) continue
        golongans.push({
            kode: cb.value,
            nama: cb.closest('label')?.querySelector('.chip-text')?.textContent?.trim() ?? cb.value,
        })
    }
    return golongans.length ? golongans : fallback
}

export function buildEntryTableView(DOM, Config, State, data, onInputChange) {
    if (!DOM.entryThead || !DOM.entryTbody) return

    const golongans = _collectEntryGolongans()

    _ensureColgroup(DOM.entryTbody, golongans)
    _renderEntryHeader(DOM.entryThead, golongans, Config.golBadgeClass)

    DOM.entryTbody.innerHTML = Config.metrics.map(m => renderEntryMetricRow(m, golongans, data, State.isLocked)).join('')
    DOM.entryTbody.querySelectorAll('.data-input').forEach(input => input.addEventListener('input', onInputChange))
}

function _ensureColgroup(entryTbody, golongans) {
    const table = entryTbody.closest('table')
    table?.querySelector('colgroup')?.remove()
    if (!table) return
    const cg = document.createElement('colgroup')
    cg.innerHTML = `<col class="c-metrik"><col class="c-satuan">` + golongans.map(() => `<col class="c-data">`).join('')
    table.prepend(cg)
}

function _renderEntryHeader(entryThead, golongans, golBadgeClass) {
    const cols = golongans.map(g => {
        const badgeCls = golBadgeClass[g.kode] ?? 'h-t'
        return `<th class="${badgeCls}"><span class="gol-badge">${g.kode === 'TOTAL' ? '∑' : g.kode}</span>${g.nama}</th>`
    }).join('')
    entryThead.innerHTML = `<tr><th class="h-metrik">Metrik</th><th class="h-satuan">Satuan</th>${cols}</tr>`
}
