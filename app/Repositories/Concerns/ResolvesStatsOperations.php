<?php

namespace App\Repositories\Concerns;

use App\Models\RtFactKva;
use App\Models\RtFactP2tl;
use App\Models\RtFactPelanggan;
use App\Models\RtFactTunggakan;

trait ResolvesStatsOperations
{
    public function getPelangganStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactPelanggan::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 0, 'is_triwulan' => 0, 'sub_golongan_kode' => 'JUMLAH']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactPelanggan::where('is_akumulasi', 0)->where('is_triwulan', 0)->where('sub_golongan_kode', 'JUMLAH')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
                ['tahun' => $t - 1, 'bulan' => $b, 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'nilai_pelanggan')
            ->get();

        $realisasi = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi')->nilai_pelanggan ?? 0);
        $target = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target')->nilai_pelanggan ?? 0);
        $prevReal = (float) ($rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->nilai_pelanggan ?? 0);
        $yoy = (float) ($rows->first(fn ($x) => (int) $x->tahun === ($t - 1) && (int) $x->bulan === $b && $x->tipe === 'realisasi')->nilai_pelanggan ?? 0);

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'capai_pct' => $target > 0 ? round(($realisasi / $target) * 100, 2) : 0,
            'growth_yoy' => $yoy > 0 ? $this->selisihPct($realisasi, $yoy) : null,
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getKvaStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactKva::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 0, 'is_triwulan' => 0, 'sub_golongan_kode' => 'JUMLAH']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactKva::where('is_akumulasi', 0)->where('is_triwulan', 0)->where('sub_golongan_kode', 'JUMLAH')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'nilai_kva')
            ->get();

        $realisasi = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi')->nilai_kva ?? 0);
        $target = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target')->nilai_kva ?? 0);
        $prevReal = (float) ($rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->nilai_kva ?? 0);

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'capai_pct' => $target > 0 ? round(($realisasi / $target) * 100, 2) : 0,
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getTunggakanStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactTunggakan::class, $tahun, $bulan, ['tipe' => 'realisasi']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactTunggakan::query()
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'jumlah_tunggakan', 'pendapatan', 'ratio_pct')
            ->get();

        $row = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi');
        $prevRow = $rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi');
        $tgtRow = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target');

        $realisasi = (float) ($row->jumlah_tunggakan ?? 0);
        $prevReal = (float) ($prevRow->jumlah_tunggakan ?? 0);

        return [
            'realisasi' => $realisasi,
            'target' => (float) ($tgtRow->jumlah_tunggakan ?? 0),
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'pendapatan' => (float) ($row->pendapatan ?? 0),
            'ratio_pct' => (float) ($row->ratio_pct ?? 0),
            'target_ratio' => (float) ($tgtRow->ratio_pct ?? 0),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getP2tlStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactP2tl::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 0]);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);
        $prevCut = $prev['bulan'] === 12 ? $b : $prev['bulan'];

        $agg = RtFactP2tl::where('tahun', $t)->where('bulan', '<=', $b)->where('is_akumulasi', 0)
            ->selectRaw("
                SUM(CASE WHEN tipe = 'realisasi' THEN jumlah_pemeriksaan ELSE 0 END) as p,
                SUM(CASE WHEN tipe = 'realisasi' THEN jumlah_temuan ELSE 0 END) as t,
                SUM(CASE WHEN tipe = 'realisasi' THEN nilai_tagihan_rp ELSE 0 END) as rp,
                SUM(CASE WHEN tipe = 'realisasi' THEN temuan_kwh ELSE 0 END) as kwh,
                SUM(CASE WHEN tipe = 'realisasi' AND bulan <= ? THEN jumlah_temuan ELSE 0 END) as prev_t,
                SUM(CASE WHEN tipe = 'target' THEN jumlah_temuan ELSE 0 END) as target_t
            ", [$prevCut])
            ->first();

        $temuan = (int) ($agg->t ?? 0);
        $prevTemuan = (int) ($agg->prev_t ?? 0);

        return [
            'realisasi' => $temuan,
            'target' => (int) ($agg->target_t ?? 0),
            'mom_selisih' => $temuan - $prevTemuan,
            'mom_pct' => $this->selisihPct($temuan, $prevTemuan),
            'total_pemeriksaan' => (int) ($agg->p ?? 0),
            'total_tagihan_rp' => (float) ($agg->rp ?? 0),
            'total_kwh' => (float) ($agg->kwh ?? 0),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }
}
