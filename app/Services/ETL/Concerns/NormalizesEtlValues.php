<?php

namespace App\Services\ETL\Concerns;

trait NormalizesEtlValues
{
    /**
     * Filter values that don't make sense for the metric type
     */
    private function isValueSuspicious(float $value, string $jenis): bool
    {
        if ($jenis === 'kwh_jual' || $jenis === 'mwh_jual') {
            return $value > 0 && $value < 100;
        }
        if ($jenis === 'rupiah') {
            return $value > 0 && $value < 1000;
        }
        if ($jenis === 'rpkwh') {
            return $value < 100 || $value > 50000;
        }
        if ($jenis === 'pelanggan' || $jenis === 'daya_va') {
            return $value < 0 || ($value > 0 && $value < 1 && floor($value) != $value);
        }
        if ($jenis === 'pertumbuhan_yoy') {
            return $value < -100 || $value > 1000;
        }

        return false;
    }

    private function isCategoryTitle(string $label, array $row): bool
    {
        foreach (array_keys(self::JENIS_MAP) as $kw) {
            if (! str_contains($label, $kw)) {
                continue;
            }
            foreach ($row as $k => $v) {
                if (! in_array(strtoupper($k), ['TARIF', 'KEL_TARIF', 'KEL. TARIF']) &&
                    $v !== null && $v !== '' && $v !== 0) {
                    return false;
                }
            }

            return true;
        }

        return false;
    }

    private function detectJenis($label): ?string
    {
        if (! $label) {
            return null;
        }
        $lower = strtolower(trim((string) $label));
        foreach (self::JENIS_MAP as $kw => $kode) {
            if (str_contains($lower, $kw)) {
                return $kode;
            }
        }

        return null;
    }

    private function normalizeGolongan($val): ?string
    {
        if (! $val) {
            return null;
        }
        $lower = strtolower(trim((string) $val));
        if (isset(self::GOLONGAN_MAP[$lower])) {
            return self::GOLONGAN_MAP[$lower];
        }
        foreach (self::GOLONGAN_MAP as $kw => $kode) {
            if (str_starts_with($lower, $kw)) {
                return $kode;
            }
        }

        return null;
    }

    private function isTriwulanFormat(array $row): bool
    {
        return (bool) preg_match('/TRW[_\s\-]?[IVX]+/i', implode('|', array_keys($row)));
    }

    public function parseAngka($val): ?float
    {
        if ($val === null || $val === '' || $val === '-' || $val === '#REF!' || $val === '#N/A' || $val === '#DIV/0!') {
            return null;
        }
        if (is_numeric($val)) {
            return (float) $val;
        }

        $str = (string) $val;

        if (preg_match('/^\d{1,3}(?:\.\d{3})*(?:,\d+)?$/', $str)) {
            $clean = str_replace(',', '.', str_replace('.', '', $str));

            return is_numeric($clean) ? (float) $clean : null;
        }
        if (preg_match('/^\d{1,3}(?:,\d{3})*(?:\.\d+)?$/', $str)) {
            $clean = str_replace(',', '', $str);

            return is_numeric($clean) ? (float) $clean : null;
        }
        $clean = preg_replace('/[^0-9.\-]/', '', $str);

        return is_numeric($clean) && $clean !== '' ? (float) $clean : null;
    }

    private function makeRecord($tahun, $bulan, $isTw, $isAkum, $isJumlah, $gol, $metrik, $nilai)
    {
        return [
            'tahun' => $tahun, 'bulan' => $bulan,
            'is_triwulan' => $isTw, 'is_akumulasi' => $isAkum, 'is_jumlah_tahunan' => $isJumlah,
            'golongan_kode' => $gol, 'metrik_kode' => $metrik,
            'nilai' => $nilai, 'satuan' => self::SATUAN_MAP[$metrik] ?? '',
            'sumber' => 'import', 'created_at' => now(), 'updated_at' => now(),
        ];
    }
}
