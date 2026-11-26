/**
 * ThemeChart.js — Shadcn Chart Design System Adapter for Chart.js
 * Membaca CSS design tokens (--chart-1..6, --popover, --border, --muted-foreground)
 * secara dinamis dan otomatis merender ulang chart saat tema atau aksen berubah.
 */

const FALLBACK_DARK = {
    grid: 'rgba(255, 255, 255, 0.06)',
    tick: '#a1a1aa',
    legend: '#d4d4d8',
    datalabel: '#e4e4e7',
    tooltip_bg: '#18181b',
    tooltip_fg: '#fafafa',
    tooltip_sub: '#a1a1aa',
    border: 'rgba(255, 255, 255, 0.12)',
    card: '#111114',
    palette: ['#f59e0b', '#10b981', '#38bdf8', '#a78bfa', '#fb7185', '#14b8a6'],
}

const FALLBACK_LIGHT = {
    grid: 'rgba(15, 23, 42, 0.08)',
    tick: '#64748b',
    legend: '#334155',
    datalabel: '#1e293b',
    tooltip_bg: '#ffffff',
    tooltip_fg: '#09090b',
    tooltip_sub: '#64748b',
    border: '#e2e8f0',
    card: '#ffffff',
    palette: ['#d97706', '#059669', '#0284c7', '#7c3aed', '#e11d48', '#0d9488'],
}

function readVar(styles, name, fallback) {
    const v = styles.getPropertyValue(name)?.trim()
    return v || fallback
}

/** Kembalikan palet warna shadcn aktif sesuai tema Light/Dark */
export function chartColors() {
    const isLight = document.body.classList.contains('light-mode')
    const base = isLight ? FALLBACK_LIGHT : FALLBACK_DARK
    const styles = getComputedStyle(document.body)

    const palette = [
        readVar(styles, '--chart-1', base.palette[0]),
        readVar(styles, '--chart-2', base.palette[1]),
        readVar(styles, '--chart-3', base.palette[2]),
        readVar(styles, '--chart-4', base.palette[3]),
        readVar(styles, '--chart-5', base.palette[4]),
        readVar(styles, '--chart-6', base.palette[5]),
    ]

    return {
        isLight,
        grid: readVar(styles, '--chart-grid', base.grid),
        tick: readVar(styles, '--muted-foreground', base.tick),
        legend: readVar(styles, '--secondary-foreground', base.legend),
        datalabel: readVar(styles, '--foreground', base.datalabel),
        tooltip_bg: readVar(styles, '--popover', base.tooltip_bg),
        tooltip_fg: readVar(styles, '--popover-foreground', base.tooltip_fg),
        tooltip_sub: readVar(styles, '--muted-foreground', base.tooltip_sub),
        border: readVar(styles, '--border-strong', base.border),
        card: readVar(styles, '--card', base.card),
        palette,
    }
}

export function chartPalette() {
    return chartColors().palette
}

/** Petakan warna neon lama ke palet shadcn --chart-* */
export function mapShadcnColor(color) {
    if (!color || typeof color !== 'string') return color
    const p = chartColors()
    const key = color.trim().toLowerCase()

    const map = {
        '#ff9800': p.palette[0],
        '#ffa726': p.palette[0],
        '#00ff88': p.palette[1],
        '#00e676': p.palette[1],
        '#00c853': p.palette[1],
        '#2196f3': p.palette[2],
        '#4fc3f7': p.palette[2],
        '#9c27b0': p.palette[3],
        '#f44336': p.palette[4],
        '#e91e63': p.palette[4],
        '#00bcd4': p.palette[5],
        '#555': p.isLight ? '#94a3b8' : '#52525b',
        '#555555': p.isLight ? '#94a3b8' : '#52525b',
        '#888': p.tick,
        '#888888': p.tick,
    }

    if (map[key]) return map[key]

    // Tangani rgba(255,152,0,...) atau rgba(79,195,247,...)
    if (key.includes('255,152,0') || key.includes('255, 152, 0')) return hexToRgba(p.palette[0], 0.85)
    if (key.includes('79,195,247') || key.includes('79, 195, 247')) return hexToRgba(p.palette[2], 0.85)
    if (key.includes('33,150,243') || key.includes('33, 150, 243')) return hexToRgba(p.palette[2], 0.14)

    return color
}

export function hexToRgba(hex, alpha = 1) {
    if (!hex || typeof hex !== 'string') return `rgba(245, 158, 11, ${alpha})`
    if (hex.startsWith('rgb')) return hex
    const clean = hex.replace('#', '')
    const full = clean.length === 3
        ? clean.split('').map(ch => ch + ch).join('')
        : clean
    const num = Number.parseInt(full, 16)
    if (Number.isNaN(num)) return hex
    const r = (num >> 16) & 255
    const g = (num >> 8) & 255
    const b = num & 255
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function makeVerticalGradient(ctx, color, topAlpha = 0.24, bottomAlpha = 0.01) {
    if (!ctx?.getContext) return hexToRgba(color, 0.14)
    const context = ctx.getContext('2d')
    const height = ctx.clientHeight || 280
    const gradient = context.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, hexToRgba(color, topAlpha))
    gradient.addColorStop(1, hexToRgba(color, bottomAlpha))
    return gradient
}

/**
 * Normalisasi dataset agar mengikuti gaya shadcn/ui Chart:
 * - Bar: rounded top corners (6px), borderSkipped: false, maxBarThickness: 38
 * - Line/Area: smooth tension 0.35, pointRadius 0 saat diam, hover dot tegas, area gradient lembut
 */
export function styleShadcnDatasets(datasets, type = 'bar', canvasEl = null) {
    const c = chartColors()

    return (datasets || []).map((ds, idx) => {
        const rawBg = Array.isArray(ds.backgroundColor)
            ? ds.backgroundColor.map(mapShadcnColor)
            : mapShadcnColor(ds.backgroundColor)

        const fallbackColor = c.palette[idx % c.palette.length]
        const rawBorder = mapShadcnColor(ds.borderColor) || (typeof rawBg === 'string' && rawBg !== 'transparent' ? rawBg : fallbackColor)
        const isLine = (ds.type || type) === 'line'

        if (isLine) {
            const lineColor = rawBorder || fallbackColor
            const fillBg = ds.fill
                ? makeVerticalGradient(canvasEl, lineColor, 0.22, 0.01)
                : 'transparent'

            return {
                ...ds,
                borderColor: lineColor,
                backgroundColor: fillBg,
                borderWidth: ds.borderWidth ?? 2,
                tension: ds.tension ?? 0.35,
                pointRadius: ds.pointRadius !== undefined && ds.pointRadius <= 2 ? ds.pointRadius : 0,
                pointHoverRadius: ds.pointHoverRadius ?? 5,
                pointHitRadius: 14,
                pointBackgroundColor: lineColor,
                pointBorderColor: c.card,
                pointBorderWidth: 2,
                pointHoverBorderWidth: 2,
            }
        }

        // Bar dataset
        const barBg = rawBg && rawBg !== 'transparent' ? rawBg : rawBorder || fallbackColor
        return {
            ...ds,
            backgroundColor: barBg,
            hoverBackgroundColor: Array.isArray(barBg)
                ? barBg.map(col => hexToRgba(col, 0.88))
                : hexToRgba(barBg, 0.88),
            borderColor: 'transparent',
            borderWidth: 0,
            borderRadius: ds.borderRadius ?? 6,
            borderSkipped: ds.borderSkipped ?? false,
            barPercentage: ds.barPercentage ?? 0.72,
            categoryPercentage: ds.categoryPercentage ?? 0.78,
            maxBarThickness: ds.maxBarThickness ?? 38,
        }
    })
}

/** Buat Chart.js options defaults bergaya shadcn/ui */
export function getChartDefaults(yFmt = null) {
    const c = chartColors()
    const fontFamily = "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
    const monoFamily = "'JetBrains Mono', ui-monospace, monospace"

    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 280, easing: 'easeOutQuart' },
        interaction: {
            mode: 'index',
            intersect: false,
        },
        plugins: {
            legend: {
                position: 'top',
                align: 'end',
                labels: {
                    color: c.legend,
                    font: { family: fontFamily, size: 11.5, weight: '600' },
                    usePointStyle: true,
                    pointStyle: 'rectRounded',
                    boxWidth: 8,
                    boxHeight: 8,
                    padding: 14,
                },
            },
            tooltip: {
                enabled: true,
                backgroundColor: c.tooltip_bg,
                titleColor: c.tooltip_fg,
                bodyColor: c.tooltip_sub,
                borderColor: c.border,
                borderWidth: 1,
                cornerRadius: 8,
                padding: { top: 9, right: 12, bottom: 9, left: 12 },
                titleFont: { family: fontFamily, size: 12, weight: '700' },
                bodyFont: { family: monoFamily, size: 11.5, weight: '500' },
                titleMarginBottom: 6,
                boxPadding: 6,
                usePointStyle: true,
                boxWidth: 8,
                boxHeight: 8,
                caretSize: 0,
            },
            datalabels: { display: false },
        },
        scales: {
            y: {
                border: { display: false },
                grid: {
                    color: c.grid,
                    tickLength: 0,
                },
                ticks: {
                    color: c.tick,
                    padding: 8,
                    font: { family: monoFamily, size: 10.5, weight: '500' },
                    callback: yFmt ?? undefined,
                },
            },
            x: {
                border: { display: false },
                grid: { display: false },
                ticks: {
                    color: c.tick,
                    padding: 6,
                    font: { family: fontFamily, size: 11, weight: '500' },
                    maxRotation: 40,
                    autoSkip: true,
                },
            },
        },
    }
}

// ── Theme change listener registry ───────────────────────────────────────────
const _listeners = []
let _observed = false

function _setupObserver() {
    if (_observed) return
    _observed = true

    const obs = new MutationObserver(() => {
        _listeners.forEach(fn => { try { fn() } catch { /* noop */ } })
    })

    obs.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
    })
}

/**
 * Daftarkan callback yang dipanggil setiap kali tema berubah.
 * Mengembalikan fungsi unsubscribe.
 */
export function onThemeChange(callback) {
    _setupObserver()
    _listeners.push(callback)
    return () => {
        const i = _listeners.indexOf(callback)
        if (i !== -1) _listeners.splice(i, 1)
    }
}
