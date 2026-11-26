<?php

namespace App\Repositories;

use App\Models\RtFactBabin;
use App\Models\RtFactBpp;
use App\Models\RtFactHjr;
use App\Models\RtFactJamNyala;
use App\Models\RtFactLosses;
use App\Models\RtFactPendapatan;
use App\Models\RtFactPenjualan;
use App\Models\RtFactProduksi;
use App\Models\RtFactRpkwh;
use App\Repositories\Concerns\ResolvesStatsOperations;
use App\Repositories\Concerns\ResolvesStatsPeriods;
use App\Repositories\Contracts\StatsRepositoryInterface;

class StatsRepository implements StatsRepositoryInterface
{
    use ResolvesStatsOperations;
    use ResolvesStatsPeriods;

    public function getBppStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactBpp::class, $tahun, $bulan, ['versi' => 'konsolidasi']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactBpp::where('versi', 'konsolidasi')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan']],
            ]))
            ->select('tahun', 'bulan', 'jenis_bpp', 'nilai_rpkwh')
            ->get();

        $cur = $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b)->pluck('nilai_rpkwh', 'jenis_bpp');
        $last = $rows->filter(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'])->pluck('nilai_rpkwh', 'jenis_bpp');

        $realisasi = (float) ($cur['pembangkit'] ?? 0);
        $target = (float) ($cur['transmisi'] ?? 0);
        $prevReal = (float) ($last['pembangkit'] ?? 0);

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'bpp_distribusi_tm' => (float) ($cur['distribusi_tm'] ?? 0),
            'bpp_distribusi_tr' => (float) ($cur['distribusi_tr'] ?? 0),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getLossesStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactProduksi::class, $tahun, $bulan, ['tipe_losses' => 'dengan_emin']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactProduksi::where('tipe_losses', 'dengan_emin')
            ->where(function ($q) use ($t, $b, $prev) {
                $q->where(fn ($c) => $c->where('tahun', $t)->where('bulan', '<=', $b))
                    ->orWhere(fn ($p) => $p->where('tahun', $prev['tahun'])->where('bulan', $prev['bulan']));
            })
            ->get();

        $curRow = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b);
        $prevRow = $rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan']);
        $akumRows = $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan <= $b);

        $jaringan = $curRow && (float) $curRow->prod_netto != 0.0
            ? round(($this->calcLossesJaringanKwh($curRow) / (float) $curRow->prod_netto) * 100, 4)
            : 0.0;
        $prevJaringan = $prevRow && (float) $prevRow->prod_netto != 0.0
            ? round(($this->calcLossesJaringanKwh($prevRow) / (float) $prevRow->prod_netto) * 100, 4)
            : 0.0;

        $akumLosses = $akumRows->sum(fn ($row) => $this->calcLossesJaringanKwh($row));
        $akumNetto = $akumRows->sum(fn ($row) => (float) ($row->prod_netto ?? 0));
        $akumulasi = $akumNetto != 0.0 ? round(($akumLosses / $akumNetto) * 100, 4) : 0.0;

        $target = (float) RtFactLosses::where('tahun', $t)->where('bulan', $b)
            ->where('tipe', 'target')->where('kategori', 'jaringan')
            ->where('tipe_losses', 'dengan_emin')->where('is_triwulan', 0)->where('is_akumulasi', 0)
            ->value('nilai_pct') ?? 0;

        return [
            'realisasi' => $jaringan,
            'target' => $target,
            'mom_selisih' => $jaringan - $prevJaringan,
            'mom_pct' => $this->selisihPct($jaringan, $prevJaringan),
            'losses_akumulasi' => $akumulasi,
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getPenjualanStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactPenjualan::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 1, 'sub_golongan_kode' => 'JUMLAH']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactPenjualan::where('is_akumulasi', 1)->where('sub_golongan_kode', 'JUMLAH')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b, 'tipe' => 'realisasi'],
                ['tahun' => $t, 'bulan' => 12, 'tipe' => 'target'],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'nilai_kwh')
            ->get();

        $realisasi = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi')->nilai_kwh ?? 0);
        $target = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === 12 && $x->tipe === 'target')->nilai_kwh ?? 0);
        $prevReal = (float) ($rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->nilai_kwh ?? 0);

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

    public function getBabinStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactBabin::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 0]);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactBabin::where('is_akumulasi', 0)
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'area', 'nilai_kwh')
            ->get();

        $curRealRows = $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi');
        $realisasi = (float) $curRealRows->sum('nilai_kwh');
        $target = (float) $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target')->sum('nilai_kwh');
        $prevReal = (float) $rows->filter(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->sum('nilai_kwh');
        $curArea = $curRealRows->pluck('nilai_kwh', 'area');

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'capai_pct' => $target > 0 ? round(($realisasi / $target) * 100, 2) : 0,
            'interkoneksi_realisasi' => (float) ($curArea['interkoneksi'] ?? 0),
            'sembulang_realisasi' => (float) ($curArea['sembulang'] ?? 0),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getJamNyalaStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactJamNyala::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 0]);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactJamNyala::where('is_akumulasi', 0)
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->selectRaw('tahun, bulan, tipe, AVG(nilai_jam) as avg_jam, AVG(pct_pencapaian) as avg_pct')
            ->groupBy('tahun', 'bulan', 'tipe')
            ->get();

        $curReal = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi');
        $curTgt = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target');
        $lastReal = $rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi');

        $realisasi = (float) ($curReal->avg_jam ?? 0);
        $target = (float) ($curTgt->avg_jam ?? 0);
        $prevReal = (float) ($lastReal->avg_jam ?? 0);
        $avgPct = (float) ($curReal->avg_pct ?? 0);

        return [
            'realisasi' => round($realisasi, 2),
            'target' => round($target, 2),
            'mom_selisih' => round($realisasi - $prevReal, 2),
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'avg_pencapaian' => $avgPct > 1 ? round($avgPct, 2) : round($avgPct * 100, 2),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getGolTarifStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactHjr::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 1]);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactHjr::where('is_akumulasi', 1)
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->selectRaw('tahun, bulan, tipe, tegangan, AVG(nilai_rpkwh) as avg_rpkwh')
            ->groupBy('tahun', 'bulan', 'tipe', 'tegangan')
            ->get();

        $curReal = $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi')->pluck('avg_rpkwh', 'tegangan');
        $curTgt = $rows->filter(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target')->pluck('avg_rpkwh', 'tegangan');
        $lastReal = $rows->filter(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->pluck('avg_rpkwh', 'tegangan');

        $realisasi = round((float) ($curReal['TR'] ?? 0), 2);
        $target = round((float) ($curTgt['TR'] ?? 0), 2);
        $prevReal = round((float) ($lastReal['TR'] ?? 0), 2);

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'hjr_tr' => $realisasi,
            'hjr_tm' => round((float) ($curReal['TM'] ?? 0), 2),
            'hjr_tt' => round((float) ($curReal['TT'] ?? 0), 2),
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getPendapatanStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactPendapatan::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 1, 'sub_golongan_kode' => 'JUMLAH']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactPendapatan::where('is_akumulasi', 1)->where('sub_golongan_kode', 'JUMLAH')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b, 'tipe' => 'realisasi'],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
                ['tahun' => $t, 'bulan' => 12, 'tipe' => 'target'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'nilai_rp', 'nilai_rp_lalu')
            ->get();

        $curRow = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi');
        $prevRow = $rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi');
        $tgtRow = $rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === 12 && $x->tipe === 'target');

        $realisasi = (float) ($curRow->nilai_rp ?? 0);
        $prevReal = (float) ($prevRow->nilai_rp ?? 0);
        $target = (float) ($tgtRow->nilai_rp ?? 0);
        $rpLalu = (float) ($curRow->nilai_rp_lalu ?? 0);

        return [
            'realisasi' => $realisasi,
            'target' => $target,
            'mom_selisih' => $realisasi - $prevReal,
            'mom_pct' => $this->selisihPct($realisasi, $prevReal),
            'capai_pct' => $target > 0 ? round(($realisasi / $target) * 100, 2) : 0,
            'growth_yoy' => $rpLalu > 0 ? $this->selisihPct($realisasi, $rpLalu) : null,
            'is_fallback' => $r['is_fallback'],
            'period' => $this->periodLabel($t, $b, $r['fallback_label']),
        ];
    }

    public function getRpkwhStats(int $tahun, int $bulan): array
    {
        $r = $this->resolveYearBulan(RtFactRpkwh::class, $tahun, $bulan,
            ['tipe' => 'realisasi', 'is_akumulasi' => 1, 'sub_golongan_kode' => 'JUMLAH']);
        [$t, $b] = [$r['tahun'], $r['bulan']];
        $prev = $this->prevMonth($t, $b);

        $rows = RtFactRpkwh::where('is_akumulasi', 1)->where('sub_golongan_kode', 'JUMLAH')
            ->tap(fn ($q) => $this->wherePeriodConditions($q, [
                ['tahun' => $t, 'bulan' => $b],
                ['tahun' => $prev['tahun'], 'bulan' => $prev['bulan'], 'tipe' => 'realisasi'],
            ]))
            ->select('tahun', 'bulan', 'tipe', 'nilai_rpkwh')
            ->get();

        $realisasi = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'realisasi')->nilai_rpkwh ?? 0);
        $target = (float) ($rows->first(fn ($x) => (int) $x->tahun === $t && (int) $x->bulan === $b && $x->tipe === 'target')->nilai_rpkwh ?? 0);
        $prevReal = (float) ($rows->first(fn ($x) => (int) $x->tahun === $prev['tahun'] && (int) $x->bulan === $prev['bulan'] && $x->tipe === 'realisasi')->nilai_rpkwh ?? 0);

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
}
