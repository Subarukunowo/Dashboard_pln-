<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Setup 2FA — PLN Dashboard</title>
    <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { background:#09090b; color:#fafafa; font-family:'Plus Jakarta Sans','Inter',system-ui,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:20px; }
        .card { background:#111114; border:1px solid rgba(255,255,255,0.08); box-shadow:0 20px 50px rgba(0,0,0,0.5); border-radius:14px; padding:36px; width:100%; max-width:440px; }
        h1 { font-size:1.25rem; font-weight:700; color:#fafafa; margin-bottom:6px; letter-spacing:-0.01em; }
        p { color:#a1a1aa; font-size:0.85rem; margin-bottom:22px; }
        .qr-box { background:#ffffff; border-radius:10px; padding:16px; text-align:center; margin-bottom:18px; }
        .qr-box img { width:180px; height:180px; }
        .secret-box { background:#09090b; border:1px solid rgba(255,255,255,0.12); border-radius:8px; padding:10px 14px; font-family:'JetBrains Mono',monospace; font-size:0.85rem; color:#f59e0b; text-align:center; margin-bottom:18px; letter-spacing:2px; }
        .steps { color:#a1a1aa; font-size:0.82rem; margin-bottom:20px; line-height:1.8; }
        .steps span { color:#fafafa; font-weight:600; }
        label[for="otp"] { display:block; font-size:0.75rem; font-weight:600; color:#a1a1aa; margin-bottom:6px; }
        input { width:100%; background:#09090b; border:1px solid rgba(255,255,255,0.14); border-radius:8px; padding:12px 16px; color:#fafafa; font-size:1.2rem; font-variant-numeric:tabular-nums; text-align:center; letter-spacing:8px; outline:none; margin-bottom:14px; }
        input:focus { border-color:#f59e0b; box-shadow:0 0 0 2px rgba(245,158,11,0.2); }
        button { width:100%; background:#f59e0b; color:#09090b; border:none; border-radius:8px; padding:12px; font-size:0.92rem; font-weight:700; cursor:pointer; transition:background .15s; }
        button:hover { background:#fbbf24; }
        .error { background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.35); border-radius:8px; padding:10px 14px; font-size:0.8rem; color:#f87171; margin-bottom:16px; }
    </style>
</head>
<body>
<div class="card">
    <h1>Aktifkan 2FA</h1>
    <p>Scan QR code dengan Google Authenticator</p>

    <div class="qr-box">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data={{ urlencode($qrCodeUrl) }}" alt="QR Code">
    </div>

    <div class="steps">
        <span>1.</span> Buka Google Authenticator di HP<br>
        <span>2.</span> Tap + → Scan QR code<br>
        <span>3.</span> Masukkan 6 digit kode di bawah
    </div>

    <div class="secret-box">{{ $secret }}</div>

    @if($errors->any())
        <div class="error">{{ $errors->first() }}</div>
    @endif

    <form method="POST" action="{{ route('2fa.enable') }}">
        @csrf
        <label for="otp">Kode OTP</label>
        <input id="otp" type="text" name="otp" placeholder="000000" maxlength="6" inputmode="numeric" autocomplete="one-time-code">
        <button type="submit">Verifikasi & Aktifkan</button>
    </form>
</div>
</body>
</html>