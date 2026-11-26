/**
 * CrudHelper — utilitas reusable untuk operasi CRUD tabel edit & dropdown tarif.
 */
import { apiFetch } from '@/Dashboard/utils/apiClient'

const CSRF      = () => document.querySelector('meta[name="csrf-token"]')?.content
const TAHUN_INI = new Date().getFullYear()
const GRUP_ORDER = ['S', 'R', 'B', 'I', 'P', 'M']
const GRUP_LABEL = { S: 'Sosial', R: 'Rumah Tangga', B: 'Bisnis', I: 'Industri', P: 'Publik', M: 'Multiguna' }

const getGrup = (t) => {
    if (t === 'JUMLAH' || t.startsWith('JUMLAH-') || t.toLowerCase().includes('jumlah')) return '__JUMLAH__'
    const m = t.match(/^([A-Z])/)
    return m?.[1] ?? 'LAIN'
}

export function populateGroupedTarif(selectId, tarifs, currentTarif, { includeAllLabel = 'Semua', includeAll = true, dataMap = null, includeJumlahPerGroup = true, forceRefresh = false } = {}) {
    const sel = document.getElementById(selectId)
    if (!sel || !tarifs?.length) return
    const key = tarifs.join(',')

    if (forceRefresh ? sel.dataset.populated !== key : sel.options.length === 0) {
        sel.innerHTML = ''
        if (includeAll) {
            const optAll = document.createElement('option')
            optAll.value = 'JUMLAH'
            optAll.textContent = includeAllLabel
            sel.appendChild(optAll)
        }
        const { grouped, jumlahItems } = _groupTarifs(tarifs, dataMap)
        _appendOptgroups(sel, grouped, jumlahItems, dataMap, includeJumlahPerGroup)
        sel.dataset.populated = key
    }

    if (currentTarif !== undefined) sel.value = currentTarif
}

function _groupTarifs(tarifs, dataMap) {
    const grouped = {}
    const jumlahItems = {}
    for (const t of tarifs) {
        if (t === 'JUMLAH') continue
        const key = getGrup(t)
        if (key === '__JUMLAH__') {
            jumlahItems[t.replace('JUMLAH-', '')] = t
        } else {
            const golKode = dataMap?.[t]?.golongan_kode ?? key
            const grpKey  = GRUP_LABEL[golKode] ? golKode : key
            grouped[grpKey] ??= []
            grouped[grpKey].push(t)
        }
    }
    return { grouped, jumlahItems }
}

function _appendOptgroups(sel, grouped, jumlahItems, dataMap, includeJumlahPerGroup) {
    for (const key of GRUP_ORDER) {
        const items = grouped[key] ?? []
        const jumlahVal = includeJumlahPerGroup ? jumlahItems[key] : null
        if (!items.length && !jumlahVal) continue

        const grp = document.createElement('optgroup')
        grp.label = GRUP_LABEL[key] ?? key
        items.forEach(t => {
            const opt = document.createElement('option')
            opt.value = t
            opt.textContent = dataMap?.[t]?.nama ?? t
            grp.appendChild(opt)
        })
        if (jumlahVal) {
            const opt = document.createElement('option')
            opt.value = jumlahVal
            opt.textContent = jumlahVal
            grp.appendChild(opt)
        }
        sel.appendChild(grp)
    }
}

export function renderEditTable(containerId, rows, isReadOnly, onSave, headers = [], onAfterSave = null) {
    const container = document.getElementById(containerId)
    if (!container) return

    const headHtml = _buildEditHeadHtml(headers)
    const bodyHtml = _buildEditBodyHtml(containerId, rows, isReadOnly)

    container.innerHTML = `<table style="width:100%;border-collapse:collapse;">${headHtml}<tbody>${bodyHtml}</tbody></table>`
    if (!isReadOnly) _bindEditSaveButtons(container, containerId, rows, onSave, onAfterSave)
}

function _buildEditHeadHtml(headers) {
    if (!headers.length) return ''
    const cols = headers.map(h => `<th style="padding:8px 10px;color:var(--text-secondary, #a1a1aa);text-align:left;">${h}</th>`).join('')
    return `<thead style="position:sticky;top:0;background:var(--secondary, #18181b);z-index:1;">
        <tr style="font-size:0.65rem;text-transform:uppercase;">${cols}<th style="padding:8px 10px;color:var(--text-secondary, #a1a1aa);text-align:center;">Aksi</th></tr>
    </thead>`
}

function _buildEditBodyHtml(containerId, rows, isReadOnly) {
    const disabledStyle = isReadOnly ? 'opacity:0.45; pointer-events:none;' : ''
    return rows.map((row, ri) => {
        const cells = row.fields.map(f => `<td style="padding:4px 6px;">
            <input type="number" data-row="${ri}" data-field="${f.key}" value="${f.value ?? ''}" placeholder="—" ${isReadOnly ? 'disabled' : ''}
                style="width:100px;padding:5px 8px;border-radius:6px;border:1px solid var(--input-border, rgba(255,255,255,0.14));
                       background:var(--background, #09090b);color:${isReadOnly ? 'var(--text-muted)' : 'var(--text-primary)'};
                       font-size:0.75rem;font-variant-numeric:tabular-nums;text-align:right;" />
        </td>`).join('')

        return `<tr style="border-bottom:1px solid var(--border-color);${disabledStyle}" data-row="${ri}">
            <td style="padding:8px 10px;color:var(--text-secondary);font-size:0.75rem;white-space:nowrap;">${row.label}</td>
            ${cells}
            <td style="padding:4px 6px;text-align:center;">
                <button id="btnSaveRow_${containerId}_${ri}" data-row="${ri}" ${isReadOnly ? 'disabled' : ''}
                    style="padding:4px 10px;border-radius:6px;border:none;background:${isReadOnly ? 'var(--muted)' : 'var(--primary, #f59e0b)'};
                           color:${isReadOnly ? 'var(--text-muted)' : 'var(--primary-foreground, #09090b)'};
                           font-size:0.72rem;cursor:${isReadOnly ? 'not-allowed' : 'pointer'};font-weight:600;">
                    ${isReadOnly ? '<i class="fa-solid fa-lock" aria-hidden="true"></i>' : 'Simpan'}
                </button>
            </td>
        </tr>`
    }).join('')
}

function _bindEditSaveButtons(container, containerId, rows, onSave, onAfterSave) {
    rows.forEach((_, ri) => {
        const btn = document.getElementById(`btnSaveRow_${containerId}_${ri}`)
        if (!btn) return
        btn.addEventListener('click', async () => {
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>'
            btn.disabled = true
            const values = {}
            container.querySelectorAll(`input[data-row="${ri}"]`).forEach(inp => {
                values[inp.dataset.field] = inp.value === '' ? null : Number.parseFloat(inp.value)
            })
            try {
                await onSave(ri, values)
                btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Tersimpan'
                btn.style.background = 'var(--success, #10b981)'
                btn.style.color = '#ffffff'
                if (onAfterSave) onAfterSave(ri, values)
            } catch {
                btn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i> Gagal'
                btn.style.background = 'var(--destructive, #ef4444)'
                btn.style.color = '#ffffff'
            } finally {
                btn.disabled = false
                setTimeout(() => {
                    btn.textContent = 'Simpan'
                    btn.style.background = 'var(--primary, #f59e0b)'
                    btn.style.color = 'var(--primary-foreground, #09090b)'
                }, 2000)
            }
        })
    })
}

export async function upsert(endpoint, uniqueParams, payload) {
    const qs    = new URLSearchParams({ ...uniqueParams, per_page: 1 }).toString()
    const heads = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF() }

    const checkRes = await apiFetch(`${endpoint}?${qs}`)
    const check    = await checkRes.json()
    const existing = check.data?.data?.[0] ?? check.data?.[0]

    const url = existing?.id ? `${endpoint}/${existing.id}` : endpoint
    const method = existing?.id ? 'PUT' : 'POST'
    const res = await apiFetch(url, { method, headers: heads, body: JSON.stringify(payload) })
    if (!res.ok) throw new Error(`${method} failed: ${res.status}`)
    return res.json()
}

export async function deleteByFilter(endpoint, params) {
    const qs  = new URLSearchParams(params).toString()
    const res = await apiFetch(`${endpoint}?${qs}`, {
        method:  'DELETE',
        headers: { Accept: 'application/json', 'X-CSRF-TOKEN': CSRF() },
    })
    if (!res.ok) throw new Error(`DELETE failed: ${res.status}`)
    return res.status === 204 ? null : res.json()
}

export async function batchCreate(endpoint, makeRow) {
    const heads   = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF() }
    const results = []
    for (let bulan = 1; bulan <= 12; bulan++) {
        try {
            const res = await apiFetch(endpoint, { method: 'POST', headers: heads, body: JSON.stringify(makeRow(bulan)) })
            results.push({ bulan, ok: res.ok })
        } catch {
            results.push({ bulan, ok: false })
        }
    }
    return results
}

export function notify(msg, icon = 'info') {
    window.AppNotify?.toast(msg, icon, 3200)
}

export async function confirmAction(title, text) {
    if (window.AppNotify) {
        return window.AppNotify.confirm(title, text, { danger: true, confirmText: 'Hapus' })
    }
    return false
}

export { TAHUN_INI }
