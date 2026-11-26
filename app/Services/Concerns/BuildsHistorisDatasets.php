<?php

namespace App\Services\Concerns;

trait BuildsHistorisDatasets
{
    private function buildTahunan(array $tree, array $golongans, int $dari, int $sampai, array $golonganNames = []): array
    {
        $labels = range($dari, $sampai);
        $datasets = [];

        foreach ($golongans as $kode) {
            $values = [];
            foreach ($labels as $tahun) {
                $values[] = $this->resolveNilaiTahunan($tree[$kode][$tahun] ?? []);
            }
            $datasets[] = $this->makeDataset($kode, $values, $golonganNames);
        }

        return [
            'labels' => array_map('strval', $labels),
            'datasets' => $datasets,
            'mode' => 'tahunan',
        ];
    }

    private function buildTriwulan(array $tree, array $golongans, int $dari, int $sampai, array $golonganNames = []): array
    {
        $labels = $this->buildTriwulanLabels($dari, $sampai);
        $datasets = [];

        foreach ($golongans as $kode) {
            $values = $this->extractTriwulanValues($tree[$kode] ?? [], $dari, $sampai);
            $datasets[] = $this->makeDataset($kode, $values, $golonganNames);
        }

        return ['labels' => $labels, 'datasets' => $datasets, 'mode' => 'triwulan'];
    }

    private function buildTriwulanLabels(int $dari, int $sampai): array
    {
        $labels = [];
        for ($t = $dari; $t <= $sampai; $t++) {
            foreach (self::TW_BULAN as $tw => $_) {
                $labels[] = "{$t}-TW{$tw}";
            }
        }

        return $labels;
    }

    private function extractTriwulanValues(array $yearMap, int $dari, int $sampai): array
    {
        $values = [];
        for ($t = $dari; $t <= $sampai; $t++) {
            $bulanData = $yearMap[$t] ?? [];
            $isTw = $this->hasTriwulan($bulanData);

            foreach (self::TW_BULAN as $tw => $representBulan) {
                if ($isTw) {
                    $row = $bulanData[$representBulan] ?? null;
                    $values[] = ($row && ! $row['is_jumlah']) ? $row['nilai'] : null;
                } else {
                    $values[] = $this->sumBulananToTw($bulanData, $tw);
                }
            }
        }

        return $values;
    }

    private function buildBulanan(array $tree, array $golongans, int $dari, int $sampai, array $golonganNames = []): array
    {
        $tahunDenganBulanan = $this->collectYearsWithBulanan($tree, $golongans, $dari, $sampai);
        if (empty($tahunDenganBulanan)) {
            return ['labels' => [], 'datasets' => [], 'mode' => 'bulanan'];
        }

        $labels = $this->buildBulananLabels($tahunDenganBulanan);
        $datasets = [];
        foreach ($golongans as $kode) {
            $values = $this->extractBulananValues($tree[$kode] ?? [], $tahunDenganBulanan);
            $datasets[] = $this->makeDataset($kode, $values, $golonganNames);
        }

        return ['labels' => $labels, 'datasets' => $datasets, 'mode' => 'bulanan'];
    }

    private function collectYearsWithBulanan(array $tree, array $golongans, int $dari, int $sampai): array
    {
        $years = [];
        for ($t = $dari; $t <= $sampai; $t++) {
            foreach ($golongans as $kode) {
                if ($this->hasBulanan($tree[$kode][$t] ?? [])) {
                    $years[] = $t;
                    break;
                }
            }
        }

        return $years;
    }

    private function buildBulananLabels(array $years): array
    {
        $bulanNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        $labels = [];
        foreach ($years as $t) {
            foreach ($bulanNames as $bn) {
                $labels[] = "{$t}-{$bn}";
            }
        }

        return $labels;
    }

    private function extractBulananValues(array $yearMap, array $years): array
    {
        $values = [];
        foreach ($years as $t) {
            $bulanData = $yearMap[$t] ?? [];
            for ($b = 1; $b <= 12; $b++) {
                $row = $bulanData[$b] ?? null;
                $values[] = ($row && ! $row['is_jumlah'] && ! $row['is_triwulan']) ? $row['nilai'] : null;
            }
        }

        return $values;
    }

    private function hasTriwulan(array $bulanData): bool
    {
        foreach ($bulanData as $row) {
            if (! empty($row['is_triwulan'])) {
                return true;
            }
        }

        return false;
    }

    private function hasBulanan(array $bulanData): bool
    {
        foreach ($bulanData as $row) {
            if (! $row['is_jumlah'] && ! $row['is_triwulan']) {
                return true;
            }
        }

        return false;
    }

    private function sumBulananToTw(array $bulanData, int $tw): ?float
    {
        $sum = 0;
        $found = false;
        foreach (self::TW_RANGE[$tw] as $b) {
            $row = $bulanData[$b] ?? null;
            if ($row && ! $row['is_jumlah']) {
                $sum += $row['nilai'];
                $found = true;
            }
        }

        return $found ? $sum : null;
    }

    private function resolveNilaiTahunan(array $bulanData): ?float
    {
        foreach ($bulanData as $row) {
            if (! empty($row['is_jumlah'])) {
                return $row['nilai'];
            }
        }
        $sum = 0;
        $found = false;
        foreach ($bulanData as $row) {
            if (empty($row['is_jumlah'])) {
                $sum += $row['nilai'];
                $found = true;
            }
        }

        return $found ? $sum : null;
    }

    private function makeDataset(string $kode, array $values, array $golonganNames = []): array
    {
        $color = self::COLORS[$kode] ?? '#aaaaaa';

        return [
            'label' => $golonganNames[$kode] ?? $kode,
            'golongan' => $kode,
            'data' => $values,
            'borderColor' => $color,
            'backgroundColor' => $color,
        ];
    }

    private function isEmptyResult(array $result): bool
    {
        if (empty($result['datasets'])) {
            return true;
        }
        foreach ($result['datasets'] as $ds) {
            if (! empty(array_filter($ds['data'] ?? [], fn ($v) => $v !== null))) {
                return false;
            }
        }

        return true;
    }
}
