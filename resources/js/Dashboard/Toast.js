/**
 * Toast.js
 * Membaca flash session dari data-* attribute pada <body>
 * dan menampilkan notifikasi via AppNotify (ShadcnNotify).
 */
window.addEventListener('load', function () {
    const notify = window.AppNotify
    if (!notify) return

    const b = document.body.dataset
    if (b.flashSuccess) notify.toast(b.flashSuccess, 'success')
    if (b.flashError)   notify.toast(b.flashError, 'error')
    if (b.flashWarning) notify.toast(b.flashWarning, 'warning')
    if (b.flashPending) {
        notify.alert({
            title: 'Menunggu Persetujuan',
            text: b.flashPending,
            variant: 'info',
            confirmText: 'OK',
        })
    }
})
