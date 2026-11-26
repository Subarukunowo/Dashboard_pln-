<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
@vite([
    'resources/css/components/shadcn-tokens.css',
    'resources/css/pages/admin.css',
    'resources/css/pages/admin-tailwind.css',
    'resources/css/components/shadcn-notify.css',
    'resources/js/Dashboard/components/ShadcnNotify.js',
])
<script>
document.addEventListener('DOMContentLoaded', function () {
    const notify = window.AppNotify;
    if (!notify) return;

    @if(session('success'))
        notify.toast('{{ addslashes(session('success')) }}', 'success');
    @endif
    @if(session('error'))
        notify.toast('{{ addslashes(session('error')) }}', 'error');
    @endif
    @if(session('warning'))
        notify.toast('{{ addslashes(session('warning')) }}', 'warning');
    @endif
    @if(session('info'))
        notify.toast('{{ addslashes(session('info')) }}', 'info');
    @endif
    @if(session('pending'))
        notify.alert({
            title: 'Menunggu Persetujuan',
            text: '{{ addslashes(session('pending')) }}',
            variant: 'info',
            confirmText: 'OK',
        });
    @endif
});
</script>
