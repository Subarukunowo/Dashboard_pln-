<?php

namespace App\Services;

use App\Models\RtDimSubGolongan;
use App\Repositories\RtFactKvaRepository;
use App\Services\Concerns\BuildsKvaCharts;
use App\Services\Concerns\HasGolonganMetadata;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

class RtFactKvaService extends BaseService
{
    use BuildsKvaCharts, HasGolonganMetadata;

    protected array $golonganList = ['S', 'R', 'B', 'I', 'P', 'M'];

    protected array $golonganJumlahKode = [
        'S' => 'JUMLAH-S', 'R' => 'JUMLAH-R', 'B' => 'JUMLAH-B',
        'I' => 'JUMLAH-I', 'P' => 'JUMLAH-P', 'M' => 'JUMLAH-M',
    ];

    protected array $triwulanMap = [
        1 => [1, 2, 3],
        2 => [4, 5, 6],
        3 => [7, 8, 9],
        4 => [10, 11, 12],
    ];

    public function __construct(RtFactKvaRepository $repository)
    {
        parent::__construct($repository);
    }

    protected function allFiltered(array $filters = []): Collection
    {
        return $this->repository->all($filters);
    }

    protected function updateOrCreateRow(array $attributes, array $values = []): Model
    {
        return $this->repository->updateOrCreateRow($attributes, $values);
    }

    protected function deleteFiltered(array $filters): int
    {
        return $this->repository->deleteByFilters($filters);
    }

    protected function getTriwulan(int $bulan): int
    {
        foreach ($this->triwulanMap as $tw => $bulans) {
            if (in_array($bulan, $bulans, true)) {
                return $tw;
            }
        }
        throw new \InvalidArgumentException("Bulan tidak valid: {$bulan}");
    }

    protected function hitungPersentase(float $target, float $real): float
    {
        return $target > 0 ? round($real / $target, 4) : 0.0;
    }

    protected function hitungTriwulan(int $tahun, string $tipe, string $subGolonganKode): void
    {
        $bulanan = $this->allFiltered([
            'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $subGolonganKode,
            'is_triwulan' => 0, 'is_akumulasi' => 0,
        ])->keyBy('bulan');

        $golonganKode = $this->resolveGolonganKode($subGolonganKode);

        foreach ($this->triwulanMap as $tw => $bulans) {
            $total = collect($bulans)->sum(fn ($b) => (float) ($bulanan->get($b)->nilai_kva ?? 0));

            $this->updateOrCreateRow(
                [
                    'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $subGolonganKode,
                    'bulan' => $tw, 'is_triwulan' => 1, 'is_akumulasi' => 0,
                ],
                ['nilai_kva' => $total, 'golongan_kode' => $golonganKode, 'sumber' => 'manual']
            );
        }
    }

    protected function hitungAkumulasi(int $tahun, string $tipe, string $subGolonganKode): void
    {
        $bulanan = $this->allFiltered([
            'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $subGolonganKode,
            'is_triwulan' => 0, 'is_akumulasi' => 0,
        ])->keyBy('bulan');

        $golonganKode = $this->resolveGolonganKode($subGolonganKode);
        $running = 0.0;

        for ($b = 1; $b <= 12; $b++) {
            $running += (float) ($bulanan->get($b)->nilai_kva ?? 0);

            $this->updateOrCreateRow(
                [
                    'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $subGolonganKode,
                    'bulan' => $b, 'is_triwulan' => 0, 'is_akumulasi' => 1,
                ],
                ['nilai_kva' => $running, 'golongan_kode' => $golonganKode, 'sumber' => 'manual']
            );
        }
    }

    protected function resolveGolonganKode(string $subGolonganKode): string
    {
        if ($subGolonganKode === 'JUMLAH') {
            return 'TOTAL';
        }
        if (str_starts_with($subGolonganKode, 'JUMLAH-')) {
            return substr($subGolonganKode, 7);
        }
        $dim = RtDimSubGolongan::find($subGolonganKode);

        return $dim->golongan_kode ?? substr($subGolonganKode, 0, 1);
    }

    public function updateNilaiDanRehitung(int $tahun, int $bulan, string $subGolonganKode, string $tipe, float $nilaiKva): array
    {
        $isJumlahBaris = $subGolonganKode === 'JUMLAH' || str_starts_with($subGolonganKode, 'JUMLAH-');
        $golonganKode = $this->resolveGolonganKode($subGolonganKode);

        $this->updateOrCreateRow(
            [
                'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $subGolonganKode,
                'bulan' => $bulan, 'is_triwulan' => 0, 'is_akumulasi' => 0,
            ],
            ['nilai_kva' => $nilaiKva, 'golongan_kode' => $golonganKode, 'sumber' => 'manual']
        );

        $terpengaruh = [$subGolonganKode];

        if (! $isJumlahBaris) {
            $this->rehitungJumlahGolongan($tahun, $tipe, $golonganKode, $bulan);
            $this->rehitungJumlahTotal($tahun, $tipe, $bulan);
            $terpengaruh[] = 'JUMLAH-'.$golonganKode;
            $terpengaruh[] = 'JUMLAH';
        } elseif ($subGolonganKode !== 'JUMLAH') {
            $this->rehitungJumlahTotal($tahun, $tipe, $bulan);
            $terpengaruh[] = 'JUMLAH';
        }

        foreach (array_unique($terpengaruh) as $kode) {
            $this->hitungTriwulan($tahun, $tipe, $kode);
            $this->hitungAkumulasi($tahun, $tipe, $kode);
        }

        return [
            'tahun' => $tahun,
            'bulan' => $bulan,
            'tipe' => $tipe,
            'sub_golongan_kode' => $subGolonganKode,
            'nilai_kva' => $nilaiKva,
            'terpengaruh' => array_values(array_unique($terpengaruh)),
        ];
    }

    protected function rehitungJumlahGolongan(int $tahun, string $tipe, string $golonganKode, int $bulan): void
    {
        $kodeAnggota = RtDimSubGolongan::where('golongan_kode', $golonganKode)
            ->where('kode', 'not like', 'JUMLAH%')
            ->pluck('kode');

        $total = $this->allFiltered([
            'tahun' => $tahun, 'tipe' => $tipe, 'bulan' => $bulan,
            'is_triwulan' => 0, 'is_akumulasi' => 0, 'sub_golongan_kode' => $kodeAnggota,
        ])->sum(fn ($r) => (float) ($r->nilai_kva ?? 0));

        $this->updateOrCreateRow(
            [
                'tahun' => $tahun, 'tipe' => $tipe, 'bulan' => $bulan,
                'sub_golongan_kode' => 'JUMLAH-'.$golonganKode, 'is_triwulan' => 0, 'is_akumulasi' => 0,
            ],
            ['nilai_kva' => $total, 'golongan_kode' => $golonganKode, 'sumber' => 'manual']
        );
    }

    protected function rehitungJumlahTotal(int $tahun, string $tipe, int $bulan): void
    {
        $total = $this->allFiltered([
            'tahun' => $tahun, 'tipe' => $tipe, 'bulan' => $bulan,
            'sub_golongan_kode' => array_map(fn ($g) => 'JUMLAH-'.$g, $this->golonganList),
            'is_triwulan' => 0, 'is_akumulasi' => 0,
        ])->sum(fn ($r) => (float) ($r->nilai_kva ?? 0));

        $this->updateOrCreateRow(
            [
                'tahun' => $tahun, 'tipe' => $tipe, 'bulan' => $bulan,
                'sub_golongan_kode' => 'JUMLAH', 'is_triwulan' => 0, 'is_akumulasi' => 0,
            ],
            ['nilai_kva' => $total, 'golongan_kode' => 'TOTAL', 'sumber' => 'manual']
        );
    }

    public function buatTahun(int $tahun, string $tipe): array
    {
        $kodeList = RtDimSubGolongan::orderBy('golongan_kode')->orderBy('urutan')->pluck('kode');
        $created = 0;

        foreach ($kodeList as $kode) {
            $golonganKode = $this->resolveGolonganKode($kode);

            for ($bulan = 1; $bulan <= 12; $bulan++) {
                $this->updateOrCreateRow(
                    [
                        'tahun' => $tahun, 'tipe' => $tipe, 'sub_golongan_kode' => $kode,
                        'bulan' => $bulan, 'is_triwulan' => 0, 'is_akumulasi' => 0,
                    ],
                    ['nilai_kva' => 0, 'golongan_kode' => $golonganKode, 'sumber' => 'manual']
                );
                $created++;
            }

            $this->hitungTriwulan($tahun, $tipe, $kode);
            $this->hitungAkumulasi($tahun, $tipe, $kode);
        }

        return ['tahun' => $tahun, 'tipe' => $tipe, 'rows_created' => $created];
    }

    public function hapusTahun(int $tahun, ?string $tipe = null): array
    {
        $filter = ['tahun' => $tahun];
        if ($tipe) {
            $filter['tipe'] = $tipe;
        }

        return ['tahun' => $tahun, 'tipe' => $tipe ?? 'semua', 'rows_deleted' => $this->deleteFiltered($filter)];
    }
}
