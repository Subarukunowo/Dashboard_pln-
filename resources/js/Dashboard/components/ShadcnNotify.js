/**
 * ShadcnNotify.js
 * Native Top-Layer <dialog> modal + popover="manual" stackable Sonner-style toast engine.
 */

const ICONS = {
    success: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    error:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    danger:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    warning: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    info:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
}

let supportsDisplayTransition

function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
        return false
    }
    const probe = document.createElement('div')
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;'
    document.body.appendChild(probe)
    getComputedStyle(probe).display
    probe.style.display = 'none'
    supportsDisplayTransition = getComputedStyle(probe).display === 'block'
    probe.remove()
    return supportsDisplayTransition
}

function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay())
}

async function closeTopLayer(el, closeFn) {
    if (!el.isConnected) return
    if (!supportsTopLayerExit()) {
        el.setAttribute('data-closing', '')
        const anims = el.getAnimations ? el.getAnimations({ subtree: true }) : []
        if (anims.length > 0) {
            await Promise.race([
                Promise.allSettled(anims.map(a => a.finished)),
                new Promise(r => setTimeout(r, 300)),
            ])
        }
        if (!el.hasAttribute('data-closing')) return
        el.removeAttribute('data-closing')
    }
    closeFn()
}

function ensureToastRegion() {
    let region = document.getElementById('shadcnToastRegion')
    if (region) return region

    region = document.createElement('div')
    region.id = 'shadcnToastRegion'
    region.className = 'shadcn-toast-region'
    region.setAttribute('role', 'region')
    region.setAttribute('aria-label', 'Notifikasi')

    const live = document.createElement('div')
    live.id = 'shadcnToastLive'
    live.className = 'sr-only'
    live.setAttribute('aria-live', 'polite')
    region.appendChild(live)

    document.body.appendChild(region)
    return region
}

function announceToast(message) {
    const live = document.getElementById('shadcnToastLive')
    if (live) live.textContent = message
    if (typeof document.ariaNotify === 'function') {
        document.ariaNotify(message)
    }
}

export function toast(message, variant = 'info', duration = 3200) {
    if (!message || !document.body) return
    // Suppress while modal dialog is open so screen readers do not miss alerts
    if (document.querySelector('dialog:modal')) return

    const region = ensureToastRegion()
    const card = document.createElement('div')
    card.className = 'shadcn-toast'
    card.dataset.variant = variant
    card.setAttribute('popover', 'manual')

    const iconWrap = document.createElement('span')
    iconWrap.className = 'shadcn-toast-icon'
    iconWrap.innerHTML = ICONS[variant] || ICONS.info

    const body = document.createElement('div')
    body.className = 'shadcn-toast-body'
    body.textContent = message

    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'shadcn-toast-close'
    closeBtn.setAttribute('aria-label', 'Tutup notifikasi')
    closeBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'

    const progress = document.createElement('span')
    progress.className = 'shadcn-toast-progress'

    card.append(iconWrap, body, closeBtn, progress)
    region.appendChild(card)

    if (typeof card.showPopover === 'function') {
        card.showPopover()
    } else {
        card.classList.add('is-open')
    }
    announceToast(message)

    let remaining = duration
    let startAt = performance.now()
    let timerId = null
    let paused = false

    const dismiss = () => {
        clearTimeout(timerId)
        const wasFocused = card.contains(document.activeElement)
        const nextToast = card.nextElementSibling?.classList.contains('shadcn-toast')
            ? card.nextElementSibling
            : card.previousElementSibling?.classList.contains('shadcn-toast')
                ? card.previousElementSibling
                : null

        closeTopLayer(card, () => {
            if (typeof card.hidePopover === 'function') {
                try { card.hidePopover() } catch {}
            }
            card.remove()
            if (wasFocused) nextToast?.querySelector('.shadcn-toast-close')?.focus()
        })
    }

    const schedule = () => {
        if (duration <= 0) return
        startAt = performance.now()
        timerId = setTimeout(() => {
            if (card.contains(document.activeElement)) return
            dismiss()
        }, remaining)
    }

    const pause = () => {
        if (paused) return
        paused = true
        remaining = Math.max(400, remaining - (performance.now() - startAt))
        clearTimeout(timerId)
    }

    const resume = () => {
        if (!paused) return
        paused = false
        schedule()
    }

    closeBtn.addEventListener('click', dismiss)
    card.addEventListener('mouseenter', pause)
    card.addEventListener('mouseleave', resume)
    card.addEventListener('focusin', pause)
    card.addEventListener('focusout', () => { if (!card.contains(document.activeElement)) resume() })
    schedule()
}

function attachLightDismissFallback(dialog) {
    if ('closedBy' in HTMLDialogElement.prototype) {
        dialog.setAttribute('closedby', 'any')
        return
    }
    const outside = (e) => {
        const r = dialog.getBoundingClientRect()
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    dialog.addEventListener('pointerdown', e => { pressedOutside = outside(e) })
    dialog.addEventListener('pointerup', e => { if (pressedOutside && outside(e)) closeTopLayer(dialog, () => dialog.close('')) })
}

export function showDialog({
    title,
    text = '',
    subtext = '',
    variant = 'info',
    confirmText = 'OK',
    cancelText = null,
    danger = false,
} = {}) {
    return new Promise((resolve) => {
        const dialog = document.createElement('dialog')
        dialog.className = 'shadcn-dialog'
        dialog.dataset.variant = danger ? 'danger' : variant
        const titleId = `shadcn-dlg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        dialog.setAttribute('aria-labelledby', titleId)
        attachLightDismissFallback(dialog)

        const form = document.createElement('form')
        form.method = 'dialog'
        form.className = 'shadcn-dialog-form'

        const header = document.createElement('div')
        header.className = 'shadcn-dialog-header'

        const badge = document.createElement('span')
        badge.className = 'shadcn-dialog-badge'
        badge.innerHTML = ICONS[danger ? 'danger' : variant] || ICONS.info

        const copy = document.createElement('div')
        const h1 = document.createElement('h1')
        h1.id = titleId
        h1.className = 'shadcn-dialog-title'
        h1.textContent = title || 'Informasi'

        copy.appendChild(h1)
        if (text) {
            const p = document.createElement('p')
            p.className = 'shadcn-dialog-desc'
            p.textContent = text
            copy.appendChild(p)
        }
        if (subtext) {
            const small = document.createElement('small')
            small.className = 'shadcn-dialog-sub'
            small.textContent = subtext
            copy.appendChild(small)
        }

        header.append(badge, copy)

        const actions = document.createElement('div')
        actions.className = 'shadcn-dialog-actions'

        if (cancelText) {
            const cancelBtn = document.createElement('button')
            cancelBtn.type = 'submit'
            cancelBtn.value = 'cancel'
            cancelBtn.className = 'shadcn-btn shadcn-btn-cancel'
            cancelBtn.textContent = cancelText
            if (danger) cancelBtn.autofocus = true
            actions.appendChild(cancelBtn)
        }

        const okBtn = document.createElement('button')
        okBtn.type = 'submit'
        okBtn.value = 'confirm'
        okBtn.className = `shadcn-btn ${danger ? 'shadcn-btn-danger' : 'shadcn-btn-primary'}`
        okBtn.textContent = confirmText
        if (!cancelText || !danger) okBtn.autofocus = true
        actions.appendChild(okBtn)

        form.append(header, actions)
        dialog.appendChild(form)
        document.body.appendChild(dialog)

        dialog.addEventListener('cancel', (e) => {
            e.preventDefault()
            closeTopLayer(dialog, () => dialog.close(''))
        })

        dialog.addEventListener('close', () => {
            const confirmed = dialog.returnValue === 'confirm'
            dialog.returnValue = ''
            dialog.remove()
            resolve(confirmed)
        })

        dialog.showModal()
    })
}

export function confirm(title, text = '', options = {}) {
    return showDialog({
        title,
        text,
        variant: options.variant || 'warning',
        confirmText: options.confirmText || 'Lanjutkan',
        cancelText: options.cancelText || 'Batal',
        danger: Boolean(options.danger),
    })
}

export function confirmForm(formEl, title, text = '', options = {}) {
    if (!formEl) return false
    confirm(title, text, options).then((ok) => {
        if (ok) formEl.submit()
    })
    return false
}

const AppNotify = { toast, alert: showDialog, confirm, confirmForm }
window.AppNotify = AppNotify
export default AppNotify
