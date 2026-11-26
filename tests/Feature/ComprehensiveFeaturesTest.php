<?php

namespace Tests\Feature;

use App\Models\DimGolongan;
use App\Models\DimMetrik;
use App\Models\DimPeriode;
use App\Models\FactHistoris;
use App\Models\RtDimSubGolongan;
use App\Models\User;
use App\Models\UserDevice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use PragmaRX\Google2FA\Google2FA;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ComprehensiveFeaturesTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'user', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);

        $this->user = User::factory()->create([
            'is_active' => true,
            'two_factor_enabled' => true,
            'two_factor_secret' => app(Google2FA::class)->generateSecretKey(),
        ]);
        $this->user->assignRole('user');

        $this->admin = User::factory()->create([
            'is_active' => true,
            'two_factor_enabled' => true,
            'two_factor_secret' => app(Google2FA::class)->generateSecretKey(),
        ]);
        $this->admin->assignRole('admin');
    }

    // ── InternalApiOnly Middleware ────────────────────────────────────────────

    public function test_internal_api_rejects_requests_without_token(): void
    {
        $this->withoutInternalApiToken()
            ->getJson('/api/chart/bpp?tahun=2026')
            ->assertStatus(404);
    }

    public function test_internal_api_rejects_expired_or_tampered_token(): void
    {
        $this->withHeaders([
            'X-Api-Token' => str_repeat('a', 64),
            'X-Api-Timestamp' => (string) (time() - 300),
        ])->getJson('/api/chart/bpp?tahun=2026')->assertStatus(404);
    }

    // ── Auth, 2FA, Profile, Settings, Language, Token Refresh ─────────────────

    public function test_guest_is_redirected_to_login_from_protected_routes(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
        $this->get('/stats')->assertRedirect('/login');
        $this->get('/profile')->assertRedirect('/login');
        $this->get('/settings')->assertRedirect('/login');
    }

    public function test_authenticated_user_without_2fa_session_is_redirected(): void
    {
        $this->actingAs($this->user)
            ->get('/dashboard')
            ->assertRedirect(route('2fa.verify'));
    }

    public function test_2fa_verify_and_check_flow(): void
    {
        $google2fa = app(Google2FA::class);
        $otp = $google2fa->getCurrentOtp($this->user->two_factor_secret);

        $this->actingAs($this->user)
            ->get(route('2fa.verify'))
            ->assertOk();

        // Wrong OTP increments attempts
        $this->actingAs($this->user)
            ->post(route('2fa.check'), ['otp' => '000000'])
            ->assertSessionHasErrors('otp');

        // Valid OTP unlocks dashboard
        $this->actingAs($this->user)
            ->post(route('2fa.check'), ['otp' => $otp])
            ->assertRedirect(route('dashboard'))
            ->assertSessionHas('2fa_verified', true);
    }

    public function test_2fa_setup_enable_and_disable_flow(): void
    {
        $freshUser = User::factory()->create(['is_active' => true, 'two_factor_enabled' => false]);
        $freshUser->assignRole('user');

        $this->actingAs($freshUser)
            ->get(route('2fa.setup'))
            ->assertOk();

        $freshUser->refresh();
        $otp = app(Google2FA::class)->getCurrentOtp($freshUser->two_factor_secret);

        $this->actingAs($freshUser)
            ->post(route('2fa.enable'), ['otp' => $otp])
            ->assertRedirect(route('dashboard'));

        $this->assertTrue((bool) $freshUser->fresh()->two_factor_enabled);

        $this->actingAs($freshUser)
            ->post(route('2fa.disable'), ['otp' => $otp])
            ->assertRedirect(route('dashboard'));

        $this->assertFalse((bool) $freshUser->fresh()->two_factor_enabled);
    }

    public function test_authenticated_user_with_2fa_can_access_web_pages_and_partials(): void
    {
        $this->actingAs($this->user)
            ->withSession(['2fa_verified' => true]);

        $this->get('/dashboard')->assertOk();
        $this->get('/stats')->assertOk();
        $this->get('/profile')->assertOk();
        $this->get('/settings')->assertOk();
        $this->get('/dashboard/stats-partial/bpp')->assertOk();
        $this->get('/dashboard/stats-partial/invalid-section')->assertNotFound();

        $this->get('/api/internal/token-refresh')
            ->assertOk()
            ->assertJsonStructure(['token', 'timestamp']);

        $this->get('/language/en')->assertRedirect();
        $this->assertEquals('en', session('locale'));
    }

    public function test_logout_clears_session(): void
    {
        $this->actingAs($this->user)
            ->withSession(['2fa_verified' => true])
            ->post(route('logout'))
            ->assertRedirect(route('login'));

        $this->assertGuest();
    }

    // ── Admin Panel ───────────────────────────────────────────────────────────

    public function test_non_admin_cannot_access_admin_panel(): void
    {
        $this->actingAs($this->user)
            ->withSession(['2fa_verified' => true])
            ->get(route('admin.dashboard'))
            ->assertStatus(403);
    }

    public function test_admin_can_manage_users_devices_and_logs(): void
    {
        Mail::fake();

        $this->actingAs($this->admin)
            ->withSession(['2fa_verified' => true]);

        $this->get(route('admin.dashboard'))->assertOk();
        $this->get(route('admin.users'))->assertOk();
        $this->get(route('admin.devices'))->assertOk();
        $this->get(route('admin.logs'))->assertOk();

        // Toggle user active status
        $this->post(route('admin.users.toggle', $this->user))->assertRedirect();
        $this->assertFalse((bool) $this->user->fresh()->is_active);

        // Reset 2FA
        $this->post(route('admin.users.reset2fa', $this->user))->assertRedirect();
        $this->assertFalse((bool) $this->user->fresh()->two_factor_enabled);

        // Device reject & revoke
        $device = UserDevice::create([
            'user_id' => $this->user->id,
            'device_name' => 'Test Browser',
            'device_token' => 'tok_abc',
            'ip_address' => '127.0.0.1',
            'status' => 'pending',
            'requested_at' => now(),
        ]);

        $this->post(route('admin.devices.reject', $device->id), ['reason' => 'Unknown IP'])
            ->assertRedirect();
        $this->assertEquals('rejected', $device->fresh()->status);

        $this->delete(route('admin.devices.revoke', $device->id))->assertRedirect();
        $this->assertDatabaseMissing('user_devices', ['id' => $device->id]);
    }

    // ── Stats & Historis ──────────────────────────────────────────────────────

    public function test_stats_api_returns_data_for_all_valid_sections(): void
    {
        $sections = [
            'bpp', 'losses', 'penjualan', 'babin', 'jamnyala',
            'goltarif', 'pendapatan', 'rpkwh', 'pelanggan', 'kva',
            'tunggakan', 'p2tl',
        ];

        foreach ($sections as $section) {
            $this->getJson("/api/stats/{$section}?tahun=2026&bulan=1")
                ->assertOk();
        }

        $this->getJson('/api/stats/unknown?tahun=2026&bulan=1')->assertNotFound();
        $this->getJson('/api/stats/database')->assertOk();
    }

    public function test_historis_pages_and_endpoints_work(): void
    {
        DimMetrik::create(['kode' => 'kwh_jual', 'nama' => 'KWH Jual', 'satuan' => 'KWH', 'kategori' => 'penjualan']);
        DimGolongan::create(['kode' => 'R1', 'nama' => 'Rumah Tangga', 'urutan' => 1, 'alias' => ['RT']]);
        DimPeriode::create(['tahun' => 2024, 'granularitas' => 'bulanan', 'metrik_tersedia' => ['kwh_jual']]);
        FactHistoris::create([
            'tahun' => 2024, 'bulan' => 1, 'is_triwulan' => 0, 'is_akumulasi' => 0,
            'is_jumlah_tahunan' => 0, 'golongan_kode' => 'R1', 'metrik_kode' => 'kwh_jual',
            'nilai' => 12345.0, 'sumber' => 'manual',
        ]);

        $this->actingAs($this->user)->withSession(['2fa_verified' => true]);

        $this->get('/historis')->assertOk();
        $this->getJson('/historis/metrik?dari=2024&sampai=2024')->assertOk();
        $this->getJson('/historis/chart?tahun_dari=2024&tahun_sampai=2024&metrik=kwh_jual&golongan[]=R1&mode=tahunan')->assertOk();
        $this->getJson('/historis/table?tahun=2024&metrik=kwh_jual')->assertOk();
        $this->get('/fact-historis')->assertOk();
        $this->getJson('/fact-historis/existing-data?tahun=2026&bulan=1')->assertOk();
    }

    // ── Remaining CRUD & Chart Endpoints ──────────────────────────────────────

    public function test_all_fact_crud_and_chart_endpoints(): void
    {
        Sanctum::actingAs($this->user);

        RtDimSubGolongan::create([
            'kode' => 'R1T', 'nama' => 'R1/TR 900VA', 'golongan_kode' => 'R', 'urutan' => 1,
        ]);

        // Dim Sub Golongan
        $this->getJson('/api/v1/dim/sub-golongan')->assertOk();

        // Babin
        $this->postJson('/api/v1/fact/babin', [
            'tahun' => 2026, 'bulan' => 1, 'is_akumulasi' => false,
            'area' => 'interkoneksi', 'tipe' => 'realisasi',
            'nilai_kwh' => 120000, 'nilai_rp' => 150000000, 'sumber' => 'manual',
        ])->assertStatus(201);

        // BPP
        $this->postJson('/api/v1/fact/bpp', [
            'tahun' => 2026, 'bulan' => 1, 'versi' => 'konsolidasi',
            'jenis_bpp' => 'pembangkit', 'nilai_rpkwh' => 1250.5, 'sumber' => 'manual',
        ])->assertStatus(201);

        // HJR
        $this->postJson('/api/v1/fact/hjr', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'tarif_kode' => 'R1', 'tegangan' => 'TR',
            'nilai_rpkwh' => 1450.0, 'sumber' => 'manual',
        ])->assertStatus(201);
        $this->getJson('/api/chart/hjr/calculated?tahun=2026')->assertOk();

        // Losses
        $this->postJson('/api/v1/fact/losses', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe_losses' => 'dengan_emin', 'tipe' => 'realisasi',
            'kategori' => 'jaringan', 'nilai_pct' => 5.5, 'nilai_kwh' => 1000, 'sumber' => 'manual',
        ])->assertStatus(201);

        // P2TL
        $this->postJson('/api/v1/fact/p2tl', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'jumlah_temuan' => 10, 'nilai_tagihan_rp' => 5000000, 'sumber' => 'manual',
        ])->assertStatus(201);

        // Pendapatan
        $this->postJson('/api/v1/fact/pendapatan', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'sub_golongan_kode' => 'R1T', 'golongan_kode' => 'R',
            'nilai_rp' => 25000000, 'sumber' => 'manual',
        ])->assertStatus(201);

        // Penjualan
        $this->postJson('/api/v1/fact/penjualan', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'sub_golongan_kode' => 'R1T', 'golongan_kode' => 'R',
            'nilai_kwh' => 50000, 'sumber' => 'manual',
        ])->assertStatus(201);

        // RPKWH
        $this->postJson('/api/v1/fact/rpkwh', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'sub_golongan_kode' => 'R1T', 'golongan_kode' => 'R',
            'nilai_rpkwh' => 1350, 'sumber' => 'manual',
        ])->assertStatus(201);

        // Jam Nyala
        $this->postJson('/api/v1/fact/jam-nyala', [
            'tahun' => 2026, 'bulan' => 1, 'is_triwulan' => false, 'is_akumulasi' => false,
            'tipe' => 'realisasi', 'golongan_kode' => 'R', 'nilai_jam' => 120.5, 'sumber' => 'manual',
        ])->assertStatus(201);
        $this->getJson('/api/v1/fact/jam-nyala/tahun-tersedia')->assertOk();
        $this->getJson('/api/v1/fact/jam-nyala/summary?tahun=2026')->assertOk();

        // KVA
        $this->postJson('/api/v1/fact/kva/buat-tahun', [
            'tahun' => 2026, 'tipe' => 'realisasi',
        ])->assertStatus(201);
        $this->getJson('/api/chart/kva?tahun=2026')->assertOk();

        // Tunggakan create-tahun
        $this->postJson('/api/v1/fact/tunggakan/create-tahun', ['tahun' => 2026])->assertOk();

        // Import logs
        $logRes = $this->postJson('/api/v1/import-logs', [
            'filename' => 'test.xlsx', 'sheet_name' => 'Sheet1',
            'tahun' => 2026, 'bulan' => 1, 'rows_inserted' => 10, 'user_id' => $this->user->id,
        ]);
        $logRes->assertStatus(201);
        $this->getJson('/api/v1/import-logs')->assertOk();
        $this->deleteJson('/api/v1/import-logs/'.$logRes->json('data.id'))->assertOk();
    }

    // ── Chatbot Validation ────────────────────────────────────────────────────

    public function test_chatbot_validates_question_and_handles_missing_python(): void
    {
        $this->postJson('/api/chatbot', [])->assertStatus(422);

        $this->postJson('/api/chatbot', ['question' => 'Berapa BPP bulan ini?'])
            ->assertOk()
            ->assertJsonStructure(['status', 'data']);
    }

    public function test_admin_with_bypass_2fa_can_access_admin_without_otp_while_standard_admin_still_requires_2fa(): void
    {
        $this->actingAs($this->admin)
            ->get(route('admin.dashboard'))
            ->assertRedirect(route('2fa.verify'));

        $directAdmin = User::factory()->create([
            'is_active' => true,
            'two_factor_enabled' => false,
            'bypass_2fa' => true,
        ]);
        $directAdmin->assignRole('admin');

        $this->actingAs($directAdmin)
            ->get(route('admin.dashboard'))
            ->assertOk();
    }
}
