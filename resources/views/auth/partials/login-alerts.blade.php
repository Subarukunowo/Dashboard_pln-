<script>
document.addEventListener('DOMContentLoaded', function () {
    const notify = window.AppNotify;
    if (!notify) return;

    @if(session('pending'))
        notify.alert({
            title: 'Menunggu Persetujuan',
            text: '{{ addslashes(session('pending')) }}',
            subtext: 'Admin akan mengirim notifikasi email setelah perangkat disetujui.',
            variant: 'info',
            confirmText: 'Mengerti',
        });
    @endif

    @if(session('error'))
        notify.alert({
            title: 'Akses Ditolak',
            text: '{{ addslashes(session('error')) }}',
            variant: 'error',
            danger: true,
            confirmText: 'OK',
        });
    @endif

    @if(session('success'))
        notify.alert({
            title: 'Berhasil',
            text: '{{ addslashes(session('success')) }}',
            variant: 'success',
            confirmText: 'OK',
        });
    @endif
});
</script>
