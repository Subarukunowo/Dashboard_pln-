<?php

namespace App\Services\ETL;

use App\Services\ETL\Concerns\NormalizesEtlValues;

class Transformer
{
    use NormalizesEtlValues;

    protected const JENIS_MAP = [
        'mwh jual' => 'mwh_jual', 'kwh jual' => 'kwh_jual',
        'rupiah penjualan' => 'rupiah', 'penjualan (ribuan' => 'rupiah',
        'pelanggan' => 'pelanggan', 'pelanggan akumulasi' => 'pelanggan',
        'daya tersambung' => 'daya_va', 'rp/kwh jual' => 'rpkwh',
        '% pertumbuhan' => 'pertumbuhan_yoy', 'growth' => 'pertumbuhan_yoy',
    ];

    protected const GOLONGAN_MAP = [
        'sosial' => 'S', 's (sosial)' => 'S',
        'residensial' => 'R', 'rumahtangga' => 'R', 'rumah tangga' => 'R', 'r (residensial)' => 'R',
        'bisnis' => 'B', 'b (bisnis)' => 'B',
        'industri' => 'I', 'i (industri)' => 'I',
        'publik' => 'P', 'pemerintah' => 'P', 'publik/ pemerintah' => 'P', 'p (publik/ pemerintah)' => 'P',
        'multiguna' => 'M', 'multiguna / prabayar' => 'M', 'multiguna /prabayar' => 'M', 'm (multiguna)' => 'M',
        'jumlah' => 'TOTAL', 'total' => 'TOTAL',
    ];

    protected const SATUAN_MAP = [
        'kwh_jual' => 'KWH', 'mwh_jual' => 'MWH', 'rupiah' => 'Rp',
        'pelanggan' => 'pelanggan', 'daya_va' => 'VA',
        'rpkwh' => 'Rp/kWh', 'pertumbuhan_yoy' => '%',
    ];

    /**
     * ✅ Dynamic key validation - NO MORE hardcoded array
     */
    private function isValidDataKey(string $key, int $tahun): bool
    {
        $keyUpper = strtoupper(trim($key));

        // Plain month names (for 1997-2004, 2025+ eras)
        if (preg_match('/^(JAN|FEB|MAR|APR|MEI|JUN|JUL|AGU|SEP|OKT|NOV|DES)$/i', $keyUpper)) {
            return true;
        }

        // Month with hyphen + 2-digit year: JAN-05 to DES-99
        if (preg_match('/^(JAN|FEB|MAR|APR|MEI|JUN|JUL|AGU|SEP|OKT|NOV|DES)-\d{2}$/i', $keyUpper)) {
            return true;
        }

        // Month with underscore + 4-digit year (fallback)
        if (preg_match('/^(JAN|FEB|MAR|APR|MEI|JUN|JUL|AGU|SEP|OKT|NOV|DES)_\d{4}$/i', $keyUpper)) {
            return true;
        }

        // Special columns with optional year suffix
        if (preg_match('/^(JUMLAH|TOTAL|MUTASI|RKAP|PENCAPAIAN|RATA-RATA)(_|\s+)?\d{4}?$/i', $keyUpper)) {
            return true;
        }

        // Triwulan keys
        if (preg_match('/^TRW[_\s\-]?[IVX]+$/i', $keyUpper)) {
            return true;
        }

        return false;
    }

    /**
     * Filter noise values (shared with Extractor logic)
     */
    private function isNoiseValue($val): bool
    {
        if ($val === null || $val === '' || $val === '-' || $val === 'NULL') {
            return true;
        }
        if (is_string($val)) {
            $trimmed = strtoupper(trim($val));
            if (in_array($trimmed, ['#DIV/0!', '#N/A', '#REF!', '#VALUE!', ''])) {
                return true;
            }
        }
        if (is_numeric($val) && in_array((float) $val, [-1, -999, -9999], true)) {
            return true;
        }

        return false;
    }

    /**
     * Detect growth rate rows (not actual data)
     */
    private function isGrowthRateRow(array $row, string $jenis): bool
    {
        if ($jenis === 'pertumbuhan_yoy') {
            return false;
        } // Don't filter actual growth data

        $values = array_filter($row, fn ($k, $v) => ! in_array(strtoupper($k), ['KEL_TARIF', 'KEL. TARIF', 'TARIF']) && is_numeric($v),
            ARRAY_FILTER_USE_BOTH);

        if (empty($values)) {
            return false;
        }

        // Growth rates: small values (-10 < x < 10) with negatives present
        $allSmall = array_every($values, fn ($v) => abs($v) < 10 && $v != 0);
        $hasNegative = count(array_filter($values, fn ($v) => $v < 0)) > 0;

        return $allSmall && $hasNegative && count($values) >= 3;
    }

    public function transform(array $rawData, int $tahun): array
    {
        if (empty($rawData)) {
            return [];
        }

        return array_is_list($rawData)
            ? $this->transformFlat($rawData, $tahun)
            : $this->transformGrouped($rawData, $tahun);
    }

    private function transformGrouped(array $rawData, int $tahun): array
    {
        $records = [];
        foreach ($rawData as $kategori => $rows) {
            if (! is_array($rows)) {
                continue;
            }
            $jenis = $this->detectJenis($kategori);
            if (! $jenis) {
                continue;
            }

            foreach ($rows as $row) {
                if (! is_array($row)) {
                    continue;
                }
                $parsed = $this->processRow($row, $tahun, $jenis);
                if (! empty($parsed)) {
                    $records = array_merge($records, $parsed);
                }
            }
        }

        return $records;
    }

    private function transformFlat(array $rawData, int $tahun): array
    {
        $records = [];
        $currentJenis = null;

        foreach ($rawData as $row) {
            if (! is_array($row)) {
                continue;
            }

            $label = $row['TARIF'] ?? $row['KEL_TARIF'] ?? $row['KEL. TARIF'] ?? '';
            $labelLower = strtolower(trim((string) $label));

            if ($this->isCategoryTitle($labelLower, $row)) {
                $currentJenis = $this->detectJenis($label);

                continue;
            }
            if (in_array($labelLower, ['tarif', 'kel. tarif']) || ! $currentJenis) {
                continue;
            }

            $parsed = $this->processRow($row, $tahun, $currentJenis);
            if (! empty($parsed)) {
                $records = array_merge($records, $parsed);
            }
        }

        return $records;
    }

    private function processRow(array $row, int $tahun, string $jenis): array
    {
        $golRaw = $row['KEL_TARIF'] ?? $row['KEL. TARIF'] ?? $row['TARIF'] ?? '';
        $golongan = $this->normalizeGolongan($golRaw);

        if (! $golongan || $golongan === 'TOTAL') {
            return [];
        }

        // ✅ Skip growth rate rows (noise)
        if ($this->isGrowthRateRow($row, $jenis)) {
            return [];
        }

        $isTriwulan = $this->isTriwulanFormat($row);

        return $isTriwulan
            ? $this->parseTriwulanRow($row, $tahun, $golongan, $jenis)
            : $this->parseBulananRow($row, $tahun, $golongan, $jenis);
    }

    private function parseTriwulanRow(array $row, int $tahun, string $golongan, string $jenis): array
    {
        $records = [];
        $mapping = [
            'TRW_I' => 3, 'TRW II' => 3, 'TRW_II' => 6,
            'TRW_III' => 9, 'TRW III' => 9, 'TRW_IV' => 12, 'TRW IV' => 12,
        ];

        $processed = [];
        foreach ($mapping as $key => $bulan) {
            if (isset($row[$key]) && ! isset($processed[$bulan])) {
                $angka = $this->parseAngka($row[$key]);
                if ($angka !== null && ! $this->isNoiseValue($angka)) {
                    if ($jenis === 'rupiah') {
                        $angka *= 1000;
                    }
                    $records[] = $this->makeRecord($tahun, $bulan, true, false, false, $golongan, $jenis, $angka);
                    $processed[$bulan] = true;
                }
            }
        }

        if (isset($row['JUMLAH']) || isset($row['TOTAL'])) {
            $val = $row['JUMLAH'] ?? $row['TOTAL'] ?? null;
            $angka = $this->parseAngka($val);
            if ($angka !== null && ! $this->isNoiseValue($angka)) {
                if ($jenis === 'rupiah') {
                    $angka *= 1000;
                }
                $records[] = $this->makeRecord($tahun, 12, false, false, true, $golongan, $jenis, $angka);
            }
        }

        return $records;
    }

    private function parseBulananRow(array $row, int $tahun, string $golongan, string $jenis): array
    {
        $records = [];

        // Month → number mapping (base)
        $bulanMap = [
            'JAN' => 1, 'FEB' => 2, 'MAR' => 3, 'APR' => 4, 'MAY' => 5, 'JUN' => 6,
            'JUL' => 7, 'AUG' => 8, 'SEP' => 9, 'OCT' => 10, 'NOV' => 11, 'DEC' => 12,
            'MEI' => 5, 'AGU' => 8, 'OKT' => 10, 'DES' => 12,
        ];

        // ✅ Generate dynamic mapping for ALL suffixes 00-99 (covers 1900-2099)
        foreach (range(0, 99) as $y) {
            $suffix = str_pad($y, 2, '0', STR_PAD_LEFT);
            foreach (array_keys($bulanMap) as $m) {
                $bulanMap["{$m}-{$suffix}"] = $bulanMap[$m];
            }
        }

        $processed = [];
        foreach ($row as $key => $val) {
            $keyUpper = strtoupper(trim((string) $key));

            // ✅ Use dynamic validation instead of hardcoded array
            if (! $this->isValidDataKey($keyUpper, $tahun)) {
                continue;
            }
            if (isset($processed[$keyUpper])) {
                continue;
            }

            // Lookup bulan (handle plain + suffixed keys)
            $bulan = $bulanMap[$keyUpper] ?? null;

            // Handle special columns
            if (preg_match('/^(JUMLAH|TOTAL|MUTASI|RKAP|PENCAPAIAN)/i', $keyUpper)) {
                $bulan = 0;
            }

            if ($bulan === null) {
                continue;
            }
            if ($this->isNoiseValue($val)) {
                continue;
            }

            $angka = $this->parseAngka($val);
            if ($angka === null) {
                continue;
            }

            // ✅ Filter suspicious values per metric type
            if ($this->isValueSuspicious($angka, $jenis)) {
                continue;
            }

            if ($jenis === 'rupiah') {
                $angka *= 1000;
            }
            $bulanFinal = ($bulan === 0) ? 12 : $bulan;

            $records[] = $this->makeRecord(
                $tahun, $bulanFinal, false, false, $bulan === 0,
                $golongan, $jenis, $angka
            );
            $processed[$keyUpper] = true;
        }

        return $records;
    }
}
