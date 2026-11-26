<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rt_fact_tunggakan', function (Blueprint $table) {
            if (! Schema::hasColumn('rt_fact_tunggakan', 'tipe')) {
                $table->enum('tipe', ['target', 'realisasi'])->default('realisasi')->after('bulan');
            }
            if (! Schema::hasColumn('rt_fact_tunggakan', 'pal')) {
                $table->decimal('pal', 25, 6)->default(0)->after('tipe');
            }
            if (! Schema::hasColumn('rt_fact_tunggakan', 'tagihan_susulan')) {
                $table->decimal('tagihan_susulan', 25, 6)->default(0)->after('pal_tunggakan');
            }
            if (! Schema::hasColumn('rt_fact_tunggakan', 'ratio_pct')) {
                $table->decimal('ratio_pct', 10, 6)->nullable()->after('pendapatan');
            }
        });

        if (Schema::hasColumn('rt_fact_tunggakan', 'ratio_tunggakan_pct')) {
            DB::table('rt_fact_tunggakan')
                ->whereNull('ratio_pct')
                ->update(['ratio_pct' => DB::raw('ratio_tunggakan_pct')]);

            Schema::table('rt_fact_tunggakan', function (Blueprint $table) {
                $table->dropColumn('ratio_tunggakan_pct');
            });
        }
    }

    public function down(): void
    {
        Schema::table('rt_fact_tunggakan', function (Blueprint $table) {
            if (! Schema::hasColumn('rt_fact_tunggakan', 'ratio_tunggakan_pct')) {
                $table->decimal('ratio_tunggakan_pct', 10, 6)->default(0)->after('pendapatan');
            }
        });

        if (Schema::hasColumn('rt_fact_tunggakan', 'ratio_pct')) {
            DB::table('rt_fact_tunggakan')
                ->whereNotNull('ratio_pct')
                ->update(['ratio_tunggakan_pct' => DB::raw('ratio_pct')]);
        }

        Schema::table('rt_fact_tunggakan', function (Blueprint $table) {
            foreach (['tipe', 'pal', 'tagihan_susulan', 'ratio_pct'] as $col) {
                if (Schema::hasColumn('rt_fact_tunggakan', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
