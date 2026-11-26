<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Perangkat Terdaftar</title>
    @vite(['resources/css/components/shadcn-tokens.css', 'resources/css/components/shadcn-notify.css', 'resources/js/Dashboard/components/ShadcnNotify.js'])
    <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { background:#09090b; color:#fafafa; font-family:'Plus Jakarta Sans','Inter',system-ui,sans-serif; padding:40px 20px; }
        .container { max-width:640px; margin:0 auto; }
        h1 { font-size:1.25rem; font-weight:700; letter-spacing:-0.01em; margin-bottom:20px; }
        .device-card { background:#111114; border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:16px 20px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; gap:12px; }
        .device-card.current { border-color:rgba(16,185,129,0.45); background:rgba(16,185,129,0.04); }
        .device-info { font-size:0.85rem; }
        .device-name { font-weight:600; margin-bottom:4px; }
        .device-meta { color:#a1a1aa; font-size:0.76rem; }
        .current-badge { display:inline-block; font-size:0.7rem; font-weight:600; color:#10b981; background:rgba(16,185,129,0.12); padding:2px 8px; border-radius:9999px; margin-left:8px; }
        .btn-remove { background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.35); color:#f87171; border-radius:7px; padding:6px 14px; font-size:0.78rem; font-weight:500; cursor:pointer; }
        .btn-remove:hover { background:rgba(239,68,68,0.2); }
        .btn-back { display:inline-block; margin-top:20px; color:#a1a1aa; font-size:0.82rem; text-decoration:none; }
        .btn-back:hover { color:#fafafa; }
        .success { background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.35); border-radius:8px; padding:10px 14px; font-size:0.82rem; color:#34d399; margin-bottom:16px; }
    </style>
</head>
<body>
<div class="container">
    <h1>Perangkat Terdaftar</h1>

    @if(session('success'))
        <div class="success">{{ session('success') }}</div>
    @endif

    @foreach($devices as $device)
        <div class="device-card {{ $device->device_token === $currentToken ? 'current' : '' }}">
            <div class="device-info">
                <div class="device-name">
                    {{ $device->device_name }}
                    @if($device->device_token === $currentToken)
                        <span class="current-badge">● Perangkat ini</span>
                    @endif
                </div>
                <div class="device-meta">
                    IP: {{ $device->ip_address }} ·
                    Terakhir aktif: {{ $device->last_seen_at->diffForHumans() }}
                </div>
            </div>
            <form method="POST" action="{{ route('devices.destroy', $device->id) }}" data-confirm="Hapus perangkat ini?">
                @csrf @method('DELETE')
                <button class="btn-remove" type="submit">
                    Hapus
                </button>
            </form>
        </div>
    @endforeach

    <a href="{{ route('dashboard') }}" class="btn-back">← Kembali ke Dashboard</a>
</div>
<script>
document.querySelectorAll('form[data-confirm]').forEach(form => {
    form.addEventListener('submit', e => {
        e.preventDefault();
        window.AppNotify?.confirmForm(form, {
            title: 'Hapus Perangkat?',
            text: form.dataset.confirm,
            confirmText: 'Ya, Hapus',
            tone: 'danger',
        });
    });
});
</script>
</body>
</html>