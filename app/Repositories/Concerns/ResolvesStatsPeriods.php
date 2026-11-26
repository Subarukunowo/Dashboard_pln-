<?php

namespace App\Repositories\Concerns;

trait ResolvesStatsPeriods
{
    protected function resolveYearBulan(string $model, int $tahun, int $bulan, array $extra = []): array
    {
        $periods = $model::query()
            ->tap(fn ($q) => $this->applyPeriodFilters($q, $extra))
            ->whereBetween('tahun', [$tahun - 3, $tahun])
            ->select('tahun', 'bulan')
            ->distinct()
            ->orderByDesc('tahun')
            ->orderByDesc('bulan')
            ->get();

        $byYear = $periods->groupBy('tahun');

        foreach (range(0, 3) as $offset) {
            $t = $tahun - $offset;
            $yearRows = $byYear->get($t);
            if (! $yearRows || $yearRows->isEmpty()) {
                continue;
            }

            if ($yearRows->contains(fn ($row) => (int) $row->bulan === $bulan)) {
                return [
                    'tahun' => $t,
                    'bulan' => $bulan,
                    'is_fallback' => $offset > 0,
                    'fallback_label' => $offset > 0 ? "data dari tahun {$t}" : null,
                ];
            }

            $maxBulan = (int) $yearRows->first()->bulan;

            return [
                'tahun' => $t,
                'bulan' => $maxBulan,
                'is_fallback' => true,
                'fallback_label' => "data dari {$t} bulan {$maxBulan}",
            ];
        }

        return ['tahun' => $tahun, 'bulan' => $bulan, 'is_fallback' => false, 'fallback_label' => null];
    }

    protected function applyPeriodFilters($query, array $extra): void
    {
        foreach ($extra as $column => $value) {
            $query->where($column, $value);
        }
    }

    protected function wherePeriodConditions($query, array $conditions)
    {
        return $query->where(function ($outer) use ($conditions) {
            foreach ($conditions as $set) {
                $outer->orWhere(function ($inner) use ($set) {
                    foreach ($set as $column => $value) {
                        $inner->where($column, $value);
                    }
                });
            }
        });
    }

    protected function prevMonth(int $tahun, int $bulan): array
    {
        return $bulan === 1
            ? ['tahun' => $tahun - 1, 'bulan' => 12]
            : ['tahun' => $tahun, 'bulan' => $bulan - 1];
    }

    protected function periodLabel(int $tahun, int $bulan, ?string $fallbackLabel): string
    {
        $base = $tahun.'-'.str_pad((string) $bulan, 2, '0', STR_PAD_LEFT);

        return $fallbackLabel ? $base.' - '.$fallbackLabel : $base;
    }

    protected function selisihPct(float $now, float $prev): ?float
    {
        if ($prev == 0.0) {
            return null;
        }

        return round((($now - $prev) / abs($prev)) * 100, 2);
    }

    protected function calcLossesJaringanKwh(object $p): float
    {
        $prodNetto = (float) ($p->prod_netto ?? 0);
        $psGi = (float) ($p->ps_gi ?? 0);
        $interkon = (float) ($p->interkoneksi ?? 0);
        $psDist = (float) ($p->ps_distribusi ?? 0);
        $kirimLain = (float) ($p->blkg_padang ?? 0)
            + (float) ($p->sembulang ?? 0)
            + (float) ($p->buluh ?? 0)
            + (float) ($p->p_nguan ?? 0);
        $penjualan = (float) ($p->penjualan_tul3_09 ?? 0);

        return $prodNetto - $psGi - $interkon - $psDist - $kirimLain - $penjualan;
    }
}
