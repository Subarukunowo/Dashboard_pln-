<?php

namespace App\Services\Concerns;

use App\Models\RtDimSubGolongan;
use Illuminate\Support\Facades\DB;

trait BuildsPelangganCharts
{
    public function getChartData(int $tahun, ?int $tahunLalu = null): array
    {
        $availableYears = DB::table('rt_fact_pelanggan')
            ->distinct()->orderByDesc('tahun')->pluck('tahun')->values()->all();

        $bulananYear = $this->repository->all([
            'tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 0,
        ]);

        if ($bulananYear->isEmpty()) {
            $tahun = $tahun - 1;
            $bulananYear = $this->repository->all([
                'tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 0,
            ]);
        }

        $tahunLalu = $tahunLalu ?? $tahun - 1;

        $rencanaRows = $bulananYear->where('tipe', 'target');
        $realisasiRows = $bulananYear->where('tipe', 'realisasi');

        $rencanaData = $this->pivotBySubGolongan($rencanaRows);
        $realisasiData = $this->pivotBySubGolongan($realisasiRows);

        $tarif = array_unique(array_merge(array_keys($rencanaData), array_keys($realisasiData)));
        sort($tarif);
        foreach ($tarif as $t) {
            $rencanaData[$t] = $rencanaData[$t] ?? array_fill(0, 12, 0);
            $realisasiData[$t] = $realisasiData[$t] ?? array_fill(0, 12, 0);
        }

        $targetGolRows = $this->repository->all([
            'tahun' => $tahun, 'tipe' => 'target', 'is_triwulan' => 0, 'is_akumulasi' => 1,
        ]);
        $realisasiGolRowsLalu = $this->repository->all([
            'tahun' => $tahunLalu, 'tipe' => 'realisasi', 'is_triwulan' => 0, 'is_akumulasi' => 1,
        ]);

        $targetGolAkum = $this->pivotByGolonganJumlah($targetGolRows);
        $realisasiGolAkum = $this->pivotByGolonganJumlah($realisasiGolRowsLalu);

        foreach ($this->golonganList as $g) {
            $key = self::PREFIX_JUMLAH.$this->golonganNama($g).' ('.$g.')';
            $targetGolAkum[$key] = $targetGolAkum[$key] ?? array_fill(0, 12, 0);
            $realisasiGolAkum[$key] = $realisasiGolAkum[$key] ?? array_fill(0, 12, 0);
        }

        $golongan = array_map(
            fn ($g) => self::PREFIX_JUMLAH.$this->golonganNama($g).' ('.$g.')',
            $this->golonganList
        );

        return [
            'tarif' => $tarif,
            'golongan' => $golongan,
            'rencanaData' => $rencanaData,
            'realisasiData' => $realisasiData,
            'targetGolAkum' => $targetGolAkum,
            'realisasiGolAkum' => $realisasiGolAkum,
            'rkapData' => $this->buildRkapData($tahun, $rencanaData, $realisasiData),
            'tahun_efektif' => $tahun,
            'tahun_lalu' => $tahunLalu,
            'availableYears' => $availableYears,
        ];
    }

    protected function resolveGolonganKode(?string $subGolonganKode): ?string
    {
        if (! $subGolonganKode) {
            return null;
        }

        static $map = null;
        if ($map === null) {
            $map = RtDimSubGolongan::pluck('golongan_kode', 'kode')->all();
        }

        return $map[$subGolonganKode] ?? null;
    }

    protected function pivotBySubGolongan($rows): array
    {
        $result = [];
        foreach ($rows as $row) {
            $key = $row->sub_golongan_kode;
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) $row->nilai_pelanggan;
        }

        return $result;
    }

    protected function pivotByGolonganJumlah($rows): array
    {
        $result = [];
        $map = array_flip($this->golonganJumlahKode);

        foreach ($rows as $row) {
            $kode = $row->sub_golongan_kode;
            if (! isset($map[$kode])) {
                continue;
            }

            $g = $map[$kode];
            $key = self::PREFIX_JUMLAH.$this->golonganNama($g).' ('.$g.')';
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) $row->nilai_pelanggan;
        }

        return $result;
    }

    protected function buildRkapData(int $tahun, ?array $targetBulanan = null, ?array $realBulanan = null): array
    {
        if ($targetBulanan === null || $realBulanan === null) {
            $rows = $this->repository->all(['tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 0]);
            $targetBulanan = $this->pivotBySubGolongan($rows->where('tipe', 'target'));
            $realBulanan = $this->pivotBySubGolongan($rows->where('tipe', 'realisasi'));
        }

        $golonganMap = [
            'S' => 'Sosial (S)', 'R' => 'Rumah Tangga (R)', 'B' => 'Bisnis (B)',
            'I' => 'Industri (I)', 'P' => 'Publik (P)', 'M' => 'Multiguna (M)',
        ];

        $rkapData = [];
        $grandTarget = [1 => 0, 2 => 0, 3 => 0, 4 => 0];
        $grandReal = [1 => 0, 2 => 0, 3 => 0, 4 => 0];

        foreach ($golonganMap as $kode => $label) {
            $jumlahKode = $this->golonganJumlahKode[$kode];
            $targetBul = $targetBulanan[$jumlahKode] ?? array_fill(0, 12, 0);
            $realBul = $realBulanan[$jumlahKode] ?? array_fill(0, 12, 0);

            [$target, $real] = $this->sumQuarterlyPairs($targetBul, $realBul, $grandTarget, $grandReal);
            $rkapData[] = $this->formatRkapRow($label, $target, $real);
        }

        $rkapData[] = $this->formatRkapRow('JUMLAH', $grandTarget, $grandReal);

        return $rkapData;
    }

    private function sumQuarterlyPairs(array $targetBul, array $realBul, array &$grandTarget, array &$grandReal): array
    {
        $target = [];
        $real = [];

        foreach ($this->twGroups as $tw => $bulanIdx) {
            $target[$tw] = array_sum(array_map(fn ($i) => $targetBul[$i] ?? 0, $bulanIdx));
            $real[$tw] = array_sum(array_map(fn ($i) => $realBul[$i] ?? 0, $bulanIdx));
            $grandTarget[$tw] += $target[$tw];
            $grandReal[$tw] += $real[$tw];
        }

        return [$target, $real];
    }

    private function formatRkapRow(string $label, array $target, array $real): array
    {
        $targetTotal = $target[1] + $target[2] + $target[3] + $target[4];
        $realTotal = $real[1] + $real[2] + $real[3] + $real[4];

        return [
            'golongan' => $label,
            'targetTw1' => $target[1],
            'targetTw2' => $target[2],
            'targetTw3' => $target[3],
            'targetTw4' => $target[4],
            'targetTotal' => $targetTotal,
            'realTw1' => $real[1],
            'realTw2' => $real[2],
            'realTw3' => $real[3],
            'realTw4' => $real[4],
            'realTotal' => $realTotal,
            'pencapaian' => $targetTotal > 0 ? $realTotal / $targetTotal : 0,
        ];
    }
}
