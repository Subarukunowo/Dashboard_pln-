<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\UserDevice;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Spatie\Permission\Models\Role;

class DummyUserSeeder extends Seeder
{
    public function run(): void
    {
        $userRole = Role::firstOrCreate(['name' => 'user', 'guard_name' => 'web']);
        $adminRole = Role::firstOrCreate(['name' => 'admin', 'guard_name' => 'web']);
        $google2fa = new Google2FA;

        $accounts = [
            [
                'email' => 'dummy@plnbatam.local',
                'name' => 'Dummy Analyst',
                'role' => $userRole,
                'token' => hash('sha256', 'dummy-user-device'),
                'device' => 'Dummy Workstation (Chrome)',
                'two_factor_enabled' => true,
                'bypass_2fa' => false,
            ],
            [
                'email' => 'admin.dummy@plnbatam.local',
                'name' => 'Dummy Admin',
                'role' => $adminRole,
                'token' => hash('sha256', 'dummy-admin-device'),
                'device' => 'Dummy Admin Console (Chrome)',
                'two_factor_enabled' => true,
                'bypass_2fa' => false,
            ],
            [
                'email' => 'admin.direct@plnbatam.local',
                'name' => 'Admin Operasional (Direct)',
                'role' => $adminRole,
                'token' => hash('sha256', 'dummy-admin-direct-device'),
                'device' => 'Dummy Admin Direct Console',
                'two_factor_enabled' => false,
                'bypass_2fa' => true,
            ],
        ];

        foreach ($accounts as $acc) {
            $user = User::updateOrCreate(
                ['email' => $acc['email']],
                [
                    'name' => $acc['name'],
                    'password' => Hash::make('DummyPlnBatam!2026'),
                    'avatar' => '/assets/dummy-avatar.svg',
                    'two_factor_secret' => $acc['two_factor_enabled'] ? $google2fa->generateSecretKey() : null,
                    'two_factor_enabled' => $acc['two_factor_enabled'],
                    'bypass_2fa' => $acc['bypass_2fa'],
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );

            $user->syncRoles([$acc['role']->name]);

            UserDevice::updateOrCreate(
                ['device_token' => $acc['token']],
                [
                    'user_id' => $user->id,
                    'device_name' => $acc['device'],
                    'ip_address' => '127.0.0.1',
                    'status' => 'approved',
                    'requested_at' => now(),
                    'approved_at' => now(),
                ]
            );
        }
    }
}
