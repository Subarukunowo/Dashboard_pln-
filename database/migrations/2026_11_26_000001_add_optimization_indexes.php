<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->addIndexIfMissing('user_devices', ['status', 'requested_at'], 'user_devices_status_requested_idx');
        $this->addIndexIfMissing('user_devices', ['user_id', 'status'], 'user_devices_user_status_idx');
        $this->addIndexIfMissing('activity_logs', ['created_at'], 'activity_logs_created_idx');
        $this->addIndexIfMissing('activity_logs', ['user_id', 'created_at'], 'activity_logs_user_created_idx');
    }

    public function down(): void
    {
        $this->dropIndexIfExists('user_devices', 'user_devices_status_requested_idx');
        $this->dropIndexIfExists('user_devices', 'user_devices_user_status_idx');
        $this->dropIndexIfExists('activity_logs', 'activity_logs_created_idx');
        $this->dropIndexIfExists('activity_logs', 'activity_logs_user_created_idx');
    }

    private function addIndexIfMissing(string $table, array $columns, string $name): void
    {
        if (! Schema::hasTable($table) || Schema::hasIndex($table, $name)) {
            return;
        }

        Schema::table($table, fn (Blueprint $blueprint) => $blueprint->index($columns, $name));
    }

    private function dropIndexIfExists(string $table, string $name): void
    {
        if (! Schema::hasTable($table) || ! Schema::hasIndex($table, $name)) {
            return;
        }

        Schema::table($table, fn (Blueprint $blueprint) => $blueprint->dropIndex($name));
    }
};
