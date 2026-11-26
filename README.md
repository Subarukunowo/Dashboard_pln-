<p align="center">
  <img src="public/logo/pln.png" alt="Logo PLN Batam" width="88" />
</p>

<h1 align="center">Dashboard Analytics PLN Commercial (PLN Batam)</h1>

<p align="center">
  Sistem dashboard analitik internal untuk pemantauan kinerja operasional, kelistrikan, pendapatan, pelanggan, serta pengelolaan data historis multi-tahun PLN Batam.
</p>

---

> **⚠️ Disclaimer Kerahasiaan Data Instansi Pemerintah / BUMN**
>
> Seluruh angka metrik operasional, nilai pendapatan/biaya (`Rp`), energi (`kWh`/`MWh`), daya (`kVA`/`MVA`), persentase capaian, jumlah perangkat, IP address, serta identitas sensitif pada **seluruh screenshot dan video demonstrasi** di repositori ini **secara sengaja disensor/disamarkan** (`•••`). Desain penyamaran ini diterapkan karena data yang diolah merepresentasikan data strategis dan keuangan internal instansi negara yang bersifat rahasia.

---

## Video Showcase (POV Admin & POV User)

- **Alur Gabungan End-to-End (POV Admin → POV User)**: [`docs/showcase/videos/pln-dashboard-pov-admin-and-user.mp4`](docs/showcase/videos/pln-dashboard-pov-admin-and-user.mp4)

---

## Galeri Fitur & Tampilan Aplikasi

### 1. Autentikasi & Panel Admin

| Autentikasi SSO Google | Admin Overview (Direct Admin Tanpa 2FA) |
| :---: | :---: |
| ![Halaman Login](docs/showcase/screenshots/01-auth-login.png) | ![Admin Dashboard](docs/showcase/screenshots/02-admin-dashboard.png) |

| Manajemen User & Status 2FA | Manajemen Perangkat | Activity Log Sistem |
| :---: | :---: | :---: |
| ![Manajemen User](docs/showcase/screenshots/03-admin-users.png) | ![Manajemen Perangkat](docs/showcase/screenshots/04-admin-devices.png) | ![Activity Log](docs/showcase/screenshots/05-admin-logs.png) |

### 2. Dashboard Analitik User (Bento Grid & Modul Kinerja)

| Bento Grid Overview (Semua Grafik) | Biaya Pokok Penyediaan (BPP & HJR) | Losses (Susut Jaringan) |
| :---: | :---: | :---: |
| ![Dashboard Bento Grid](docs/showcase/screenshots/06-user-dashboard-bento.png) | ![Modul BPP](docs/showcase/screenshots/07-user-bpp.png) | ![Modul Losses](docs/showcase/screenshots/08-user-losses.png) |

| Kinerja Penjualan | Realisasi Babin | Jam Nyala |
| :---: | :---: | :---: |
| ![Modul Penjualan](docs/showcase/screenshots/09-user-penjualan.png) | ![Modul Babin](docs/showcase/screenshots/10-user-babin.png) | ![Modul Jam Nyala](docs/showcase/screenshots/11-user-jamnyala.png) |

| Golongan Tarif Batam | Pendapatan Batam | Tarif Rata-Rata (Rp/kWh) |
| :---: | :---: | :---: |
| ![Modul Golongan Tarif](docs/showcase/screenshots/12-user-goltarif.png) | ![Modul Pendapatan](docs/showcase/screenshots/13-user-pendapatan.png) | ![Modul Rp/kWh](docs/showcase/screenshots/14-user-rpkwh.png) |

| Jumlah Pelanggan | Daya Tersambung (kVA) | Tunggakan & P2TL |
| :---: | :---: | :---: |
| ![Modul Pelanggan](docs/showcase/screenshots/15-user-pelanggan.png) | ![Modul kVA](docs/showcase/screenshots/16-user-kva.png) | ![Modul Tunggakan](docs/showcase/screenshots/17-user-tunggakan.png) |

| Penertiban Pemakaian Tenaga Listrik (P2TL) | Statistik Database | Data Historis Multi-Tahun |
| :---: | :---: | :---: |
| ![Modul P2TL](docs/showcase/screenshots/18-user-p2tl.png) | ![Database Stats](docs/showcase/screenshots/19-user-database-stats.png) | ![Data Historis](docs/showcase/screenshots/20-user-data-historis.png) |

### 3. Entry Data, Profil, & Pengaturan

| Entry Data Historis & Import Excel | Profil Pengguna & Perangkat 2FA | Pengaturan Tampilan & Tema |
| :---: | :---: | :---: |
| ![Entry Data Historis](docs/showcase/screenshots/21-user-input-historis.png) | ![Profil Pengguna](docs/showcase/screenshots/22-user-profile.png) | ![Pengaturan](docs/showcase/screenshots/23-user-settings.png) |

---

## Alur Sistem & Arsitektur Keamanan

Akses ke data analitik diproteksi melalui autentikasi berlapis dan rotasi token HMAC jangka pendek untuk komunikasi API internal.

```mermaid
sequenceDiagram
    participant U as User / Admin
    participant OAuth as Google OAuth
    participant 2FA as Two-Factor Auth
    participant JS as Frontend (JS)
    participant API as Internal API
    participant DB as MySQL (dashboard_pln)

    U->>OAuth: Request Login
    OAuth-->>U: Auth Callback + Device Check
    alt Admin Direct (bypass_2fa = true)
        2FA-->>U: Akses Admin Langsung
    else User / Admin Standar
        U->>2FA: Verifikasi OTP Authenticator App
        2FA-->>U: Session Valid & Akses Terbuka
    end

    loop Setiap 50 Detik
        JS->>API: GET /api/internal/token-refresh (Via Session)
        API-->>JS: Return HMAC Token Baru (TTL 60s)
    end

    U->>JS: Interaksi Menu & Filter Analitik
    JS->>API: Request Data (Header: X-Api-Token & Timestamp)
    API->>DB: Query Agregat Fact & Dimensi Terindeks
    DB-->>API: Data Agregat
    API-->>JS: Response JSON
    JS-->>U: Render Grafik Bento Grid & Tabel
```

## Keamanan & Pengendalian Kualitas

1. **Google OAuth, Device Approval, & Dual Admin Access**: Autentikasi utama menggunakan SSO Google dengan validasi perangkat dan OTP Google Authenticator (`2FA`). Admin memiliki kendali penuh menyetujui/menolak/mencabut perangkat, mereset 2FA, serta mendukung akun admin operasional dengan flag `bypass_2fa` yang terisolasi pada role `admin`.
2. **Rotasi Token HMAC & Sanctum Stateful API**: Endpoint data mengambil token HMAC 60 detik secara otomatis melalui `/api/internal/token-refresh` yang disertakan bersama `X-Api-Token` dan `X-Api-Timestamp`.
3. **Rate Limiting Ketat**:
   - Login Google OAuth dibatasi `10` request/menit.
   - Verifikasi OTP 2FA dibatasi `5` percobaan/menit.
   - Endpoint pemuatan chart API & chatbot dibatasi untuk mencegah penyalahgunaan.
4. **Kualitas Kode & Pengujian**: Konfigurasi ketat pada `phpunit.xml` (`failOnWarning`, `failOnDeprecation`, `failOnNotice`, `failOnRisky`), Laravel Pint, batas maksimal 400 baris per file & maksimal 3 loop per fungsi, serta dukungan konfigurasi `sonar-project.properties`.

## Stack Teknologi

- **Backend**: Laravel 12 (PHP 8.2+), Sanctum, Laravel Socialite (Google OAuth), PragmaRX Google2FA, Spatie Laravel Permission, Maatwebsite Excel
- **Database**: MySQL (`dashboard_pln`) dengan skema Fact/Dimensi dan indeks komposit teroptimasi
- **Frontend**: Blade, Vite 7, Tailwind CSS v4, Chart.js (`Plus Jakarta Sans` & `JetBrains Mono`), Shadcn-styled Native Top-Layer `<dialog>` + `popover="manual"` Toast Notification (`ShadcnNotify`), AdminLTE 3
