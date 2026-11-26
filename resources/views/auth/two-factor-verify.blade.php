<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verifikasi 2FA — PLN Dashboard</title>
    <style>
        * { margin:0; padding:0; box-sizing:border-box; }

        body {
            background:#09090b;
            color:#fafafa;
            font-family:'Plus Jakarta Sans','Inter',system-ui,sans-serif;
            display:flex;
            align-items:center;
            justify-content:center;
            min-height:100vh;
            padding:20px;
        }

        .card {
            background:#111114;
            border:1px solid rgba(255,255,255,0.08);
            box-shadow:0 20px 50px rgba(0,0,0,0.5);
            border-radius:14px;
            padding:44px 36px 36px;
            width:100%;
            max-width:400px;
            text-align:center;
        }

        .lock-icon {
            width:44px;
            height:44px;
            margin:0 auto 20px;
            display:block;
        }

        .label-brand {
            display:inline-block;
            font-size:11px;
            font-weight:600;
            color:#f59e0b;
            letter-spacing:0.1em;
            text-transform:uppercase;
            margin-bottom:8px;
        }

        h1 {
            font-size:1.25rem;
            font-weight:700;
            color:#fafafa;
            margin-bottom:6px;
        }

        .sub {
            color:#a1a1aa;
            font-size:0.84rem;
            line-height:1.5;
            margin-bottom:24px;
        }

        .divider {
            border:none;
            border-top:1px solid rgba(255,255,255,0.08);
            margin:0 0 24px;
        }

        /* OTP 6 kotak terpisah */
        .otp-group {
            display:flex;
            gap:8px;
            justify-content:center;
            margin-bottom:24px;
        }

        .otp-group input {
            width:44px;
            height:52px;
            background:#09090b;
            border:1px solid rgba(255,255,255,0.14);
            border-radius:8px;
            color:#fafafa;
            font-size:1.35rem;
            font-weight:600;
            font-variant-numeric:tabular-nums;
            text-align:center;
            outline:none;
            transition:border-color .15s, background .15s, box-shadow .15s;
        }

        .otp-group input:focus {
            border-color:#f59e0b;
            box-shadow:0 0 0 2px rgba(245,158,11,0.2);
            background:#18181b;
        }

        .sr-only {
            position:absolute;
            width:1px;
            height:1px;
            padding:0;
            margin:-1px;
            overflow:hidden;
            clip:rect(0,0,0,0);
            white-space:nowrap;
            border:0;
        }

        /* Hidden real input untuk submit form */
        #otp-hidden { display:none; }

        .error {
            background:rgba(244,67,54,0.08);
            border:1px solid rgba(244,67,54,0.3);
            border-radius:8px;
            padding:10px 14px;
            font-size:0.8rem;
            color:#f44336;
            margin-bottom:20px;
            text-align:left;
        }

        button[type="submit"] {
            width:100%;
            background:#f59e0b;
            color:#09090b;
            border:none;
            border-radius:8px;
            padding:12px;
            font-size:0.9rem;
            font-weight:700;
            cursor:pointer;
            letter-spacing:0.02em;
            transition:background .15s;
        }

        button[type="submit"]:hover { background:#fbbf24; }

        .logout-link {
            display:block;
            margin-top:18px;
            color:#a1a1aa;
            font-size:0.8rem;
            text-decoration:none;
            transition:color .15s;
        }

        .logout-link:hover { color:#fafafa; }
    </style>
</head>
<body>
<div class="card">

    <svg class="lock-icon" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="22" width="32" height="22" rx="5" fill="#ff9800" opacity="0.15"/>
        <rect x="8" y="22" width="32" height="22" rx="5" stroke="#ff9800" stroke-width="1.5"/>
        <path d="M16 22V16a8 8 0 1 1 16 0v6" stroke="#ff9800" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="24" cy="33" r="2.5" fill="#ff9800"/>
        <line x1="24" y1="35.5" x2="24" y2="39" stroke="#ff9800" stroke-width="1.5" stroke-linecap="round"/>
    </svg>

    <span class="label-brand">Keamanan Akun</span>
    <h1>Verifikasi 2FA</h1>
    <p class="sub">Masukkan kode 6 digit dari<br>Google Authenticator</p>

    <hr class="divider">

    @if($errors->any())
        <div class="error">{{ $errors->first() }}</div>
    @endif

    <form method="POST" action="{{ route('2fa.check') }}" id="otpForm">
        @csrf
        <input type="hidden" name="otp" id="otp-hidden">

        <fieldset class="otp-group" id="otpGroup" style="border:none; padding:0; margin:0 0 28px;">
            <legend class="sr-only">Kode OTP 6 digit</legend>

            <label for="otpDigit1" class="sr-only">Digit ke-1</label>
            <input type="text" id="otpDigit1" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">

            <label for="otpDigit2" class="sr-only">Digit ke-2</label>
            <input type="text" id="otpDigit2" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">

            <label for="otpDigit3" class="sr-only">Digit ke-3</label>
            <input type="text" id="otpDigit3" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">

            <label for="otpDigit4" class="sr-only">Digit ke-4</label>
            <input type="text" id="otpDigit4" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">

            <label for="otpDigit5" class="sr-only">Digit ke-5</label>
            <input type="text" id="otpDigit5" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">

            <label for="otpDigit6" class="sr-only">Digit ke-6</label>
            <input type="text" id="otpDigit6" maxlength="1" inputmode="numeric" class="otp-box" autocomplete="off">
        </fieldset>

        <button type="submit">Verifikasi</button>
    </form>

    <a href="{{ route('logout') }}" class="logout-link"
       onclick="event.preventDefault(); document.getElementById('logout-form').submit();">
        Keluar &amp; Login ulang
    </a>
    <form id="logout-form" method="POST" action="{{ route('logout') }}" style="display:none;">@csrf</form>
</div>

<script>
    const boxes = document.querySelectorAll('.otp-box');
    const hidden = document.getElementById('otp-hidden');
    const form   = document.getElementById('otpForm');

    boxes.forEach((box, i) => {
        box.addEventListener('input', e => {
            const v = e.target.value.replace(/\D/g, '');
            e.target.value = v;
            if (v && i < 5) boxes[i + 1].focus();
        });

        box.addEventListener('keydown', e => {
            if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
        });

        // Paste support — tempel semua digit sekaligus
        box.addEventListener('paste', e => {
            e.preventDefault();
            const digits = (e.clipboardData.getData('text').replace(/\D/g, '')).slice(0, 6);
            digits.split('').forEach((d, j) => {
                if (boxes[j]) boxes[j].value = d;
            });
            if (boxes[digits.length - 1]) boxes[digits.length - 1].focus();
        });
    });

    form.addEventListener('submit', e => {
        hidden.value = Array.from(boxes).map(b => b.value).join('');
    });

    boxes[0].focus();
</script>
</body>
</html>