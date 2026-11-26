<?php

namespace App\Services;

use App\Models\DimGolongan;
use App\Models\DimPeriode;
use App\Models\FactHistoris;
use App\Services\Concerns\BuildsHistorisDatasets;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class HistorisQueryService
{
    use BuildsHistorisDatasets;

    private const TW_BULAN = [1 => 3, 2 => 6, 3 => 9, 4 => 12];

    private const TW_RANGE = [
        1 => [1, 2, 3],
        2 => [4, 5, 6],
        3 => [7, 8, 9],
        4 => [10, 11, 12],
    ];

    private const COLORS = [
        'S' => '#ff9800',
        'R' => '#00ff88',
        'B' => '#2196f3',
        'I' => '#e91e63',
        'P' => '#9c27b0',
        'M' => '#00bcd4',
        'TOTAL' => '#ffffff',
        'JUMLAH' => '#aaaaaa',
    ];

    public function getChartData(
        int $dari,
        int $sampai,
        string $metrik,
        array $golongans,
        string $mode = 'tahunan'
    ): array {
        $originalMode = $mode;
        $isMixed = $this->isMixed($dari, $sampai);
        if ($isMixed && $mode === 'bulanan') {
            $mode = 'triwulan';
        }

        $metrikNorm = strtolower(trim($metrik));
        $raw = FactHistoris::whereBetween('tahun', [$dari, $sampai])
            ->where('metrik_kode', $metrikNorm)
            ->whereIn('golongan_kode', $golongans)
            ->where('is_akumulasi', 0)
            ->where('bulan', '>', 0)
            ->select(['golongan_kode', 'tahun', 'bulan', 'nilai', 'is_triwulan', 'is_jumlah_tahunan'])
            ->orderBy('tahun')
            ->orderBy('bulan')
            ->get();

        Log::info('HistorisQueryService.getChartData', [
            'metrik' => $metrikNorm,
            'golongan' => $golongans,
            'range' => "$dari-$sampai",
            'mode' => $mode,
            'rows' => $raw->count(),
        ]);

        $tree = [];
        foreach ($raw as $r) {
            $tree[$r->golongan_kode][$r->tahun][$r->bulan] = [
                'nilai' => (float) $r->nilai,
                'is_triwulan' => (bool) $r->is_triwulan,
                'is_jumlah' => (bool) $r->is_jumlah_tahunan,
            ];
        }

        $golonganNames = DimGolongan::whereIn('kode', $golongans)->pluck('nama', 'kode')->all();

        $result = match ($mode) {
            'bulanan' => $this->buildBulanan($tree, $golongans, $dari, $sampai, $golonganNames),
            'triwulan' => $this->buildTriwulan($tree, $golongans, $dari, $sampai, $golonganNames),
            default => $this->buildTahunan($tree, $golongans, $dari, $sampai, $golonganNames),
        };

        if ($originalMode === 'bulanan' && $this->isEmptyResult($result)) {
            $result = $this->buildTriwulan($tree, $golongans, $dari, $sampai, $golonganNames);
            if (! $this->isEmptyResult($result)) {
                $result['warning'] = "Data {$metrik} ({$dari}–{$sampai}) hanya tersedia dalam format triwulan.";
                $result['mode'] = 'triwulan';
            }
        }

        if ($this->isEmptyResult($result) && $originalMode !== 'tahunan') {
            $result = $this->buildTahunan($tree, $golongans, $dari, $sampai, $golonganNames);
            if (! $this->isEmptyResult($result)) {
                $result['warning'] = 'Data detail tidak tersedia, menampilkan agregat tahunan.';
                $result['mode'] = 'tahunan';
            }
        }

        if ($this->isEmptyResult($result)) {
            return [
                'labels' => [],
                'datasets' => [],
                'mode' => $originalMode,
                'warning' => "Tidak ada data untuk {$metrik} ({$dari}–{$sampai}) mode {$originalMode}.",
            ];
        }

        $result['mixed'] = $isMixed && $originalMode !== $result['mode'];

        return $result;
    }

    public function getAvailableMetrik(int $dari, int $sampai): array
    {
        $kodes = FactHistoris::whereBetween('tahun', [$dari, $sampai])
            ->where('is_akumulasi', 0)
            ->where('is_jumlah_tahunan', 0)
            ->where('bulan', '>', 0)
            ->selectRaw('LOWER(metrik_kode) as metrik_kode')
            ->distinct()
            ->pluck('metrik_kode')
            ->toArray();

        if (empty($kodes)) {
            $kodes = $this->collectPeriodMetrikCodes($dari, $sampai);
        }

        $info = $this->metrikInfo();
        $result = [];
        foreach (array_unique($kodes) as $kode) {
            if (isset($info[$kode])) {
                $result[] = $info[$kode];
            }
        }

        $order = ['kwh_jual', 'mwh_jual', 'rupiah', 'pelanggan', 'daya_va', 'rpkwh', 'pertumbuhan_yoy'];
        usort($result, fn ($a, $b) => (array_search($a['kode'], $order) ?? 99) <=> (array_search($b['kode'], $order) ?? 99));

        return $result;
    }

    private function collectPeriodMetrikCodes(int $dari, int $sampai): array
    {
        $periodes = DimPeriode::whereBetween('tahun', [$dari, $sampai])->get(['metrik_tersedia']);
        $all = [];
        foreach ($periodes as $p) {
            $metrik = is_string($p->metrik_tersedia) ? json_decode($p->metrik_tersedia, true) : $p->metrik_tersedia;
            foreach ((array) $metrik as $m) {
                if ($m) {
                    $all[strtolower($m)] = true;
                }
            }
        }

        return array_keys($all);
    }

    public function isMixed(int $dari, int $sampai): bool
    {
        return DimPeriode::whereBetween('tahun', [$dari, $sampai])
            ->distinct('granularitas')
            ->count('granularitas') > 1;
    }

    public function convertBulananToTriwulan(array $bulananPerBulan): array
    {
        $result = [];
        foreach (self::TW_RANGE as $tw => $bulanList) {
            $sum = 0;
            $found = false;
            foreach ($bulanList as $b) {
                if (isset($bulananPerBulan[$b]) && $bulananPerBulan[$b] !== null) {
                    $sum += $bulananPerBulan[$b];
                    $found = true;
                }
            }
            $result["TW{$tw}"] = $found ? $sum : null;
        }

        return $result;
    }

    public function saveTriwulanFromBulanan(
        int $tahun,
        string $golonganKode,
        string $metrikKode,
        ?string $satuan = null
    ): array {
        $metrikNorm = strtolower(trim($metrikKode));

        $bulanan = FactHistoris::where('tahun', $tahun)
            ->where('golongan_kode', $golonganKode)
            ->where('metrik_kode', $metrikNorm)
            ->where('is_triwulan', 0)
            ->where('is_akumulasi', 0)
            ->where('is_jumlah_tahunan', 0)
            ->where('bulan', '>', 0)
            ->pluck('nilai', 'bulan')
            ->toArray();

        $saved = [];

        foreach (self::TW_RANGE as $tw => $bulanList) {
            $representBulan = self::TW_BULAN[$tw];
            $allPresent = true;
            $sum = 0;

            foreach ($bulanList as $b) {
                if (! isset($bulanan[$b])) {
                    $allPresent = false;
                    break;
                }
                $sum += (float) $bulanan[$b];
            }

            if (! $allPresent) {
                $saved["tw{$tw}"] = null;

                continue;
            }

            FactHistoris::updateOrCreate(
                [
                    'tahun' => $tahun,
                    'bulan' => $representBulan,
                    'golongan_kode' => $golonganKode,
                    'metrik_kode' => $metrikNorm,
                    'is_triwulan' => 1,
                    'is_akumulasi' => 0,
                    'is_jumlah_tahunan' => 0,
                ],
                [
                    'nilai' => $sum,
                    'satuan' => $satuan ?? $this->defaultSatuan($metrikNorm),
                    'sumber' => 'manual',
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );

            $saved["tw{$tw}"] = $sum;
        }

        return $saved;
    }

    public function saveAllTriwulanForTahun(int $tahun): int
    {
        $combinations = FactHistoris::where('tahun', $tahun)
            ->where('is_triwulan', 0)
            ->where('is_akumulasi', 0)
            ->where('is_jumlah_tahunan', 0)
            ->where('bulan', '>', 0)
            ->select('golongan_kode', DB::raw('LOWER(metrik_kode) as metrik_kode'), 'satuan')
            ->distinct()
            ->get();

        $count = 0;
        foreach ($combinations as $combo) {
            $result = $this->saveTriwulanFromBulanan(
                $tahun, $combo->golongan_kode, $combo->metrik_kode, $combo->satuan
            );
            $count += count(array_filter($result));
        }

        return $count;
    }

    private function defaultSatuan(string $metrikKode): string
    {
        return [
            'kwh_jual' => 'KWH',
            'mwh_jual' => 'MWH',
            'rupiah' => 'Rp',
            'pelanggan' => 'pelanggan',
            'daya_va' => 'VA',
            'rpkwh' => 'Rp/kWh',
            'pertumbuhan_yoy' => '%',
        ][$metrikKode] ?? '';
    }

    private function metrikInfo(): array
    {
        return [
            'kwh_jual' => ['kode' => 'kwh_jual',        'nama' => 'Energi Jual',         'satuan' => 'KWH',    'kategori' => 'energy'],
            'mwh_jual' => ['kode' => 'mwh_jual',        'nama' => 'Energi Jual (MWH)',    'satuan' => 'MWH',    'kategori' => 'energy'],
            'rupiah' => ['kode' => 'rupiah',          'nama' => 'Pendapatan Penjualan', 'satuan' => 'Rp',     'kategori' => 'revenue'],
            'pelanggan' => ['kode' => 'pelanggan',       'nama' => 'Jumlah Pelanggan',     'satuan' => 'org',    'kategori' => 'customer'],
            'daya_va' => ['kode' => 'daya_va',         'nama' => 'Daya Tersambung',      'satuan' => 'VA',     'kategori' => 'capacity'],
            'rpkwh' => ['kode' => 'rpkwh',           'nama' => 'Rp/kWh Jual',          'satuan' => 'Rp/kWh', 'kategori' => 'tariff'],
            'pertumbuhan_yoy' => ['kode' => 'pertumbuhan_yoy', 'nama' => '% Pertumbuhan YoY',    'satuan' => '%',      'kategori' => 'growth'],
        ];
    }
}
