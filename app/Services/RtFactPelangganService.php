<?php

namespace App\Services;

use App\Models\RtDimSubGolongan;
use App\Repositories\RtFactPelangganRepository;
use App\Services\Concerns\BuildsPelangganCharts;
use App\Services\Concerns\HasGolonganMetadata;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class RtFactPelangganService extends BaseService
{
    use BuildsPelangganCharts, HasGolonganMetadata;

    private const PREFIX_JUMLAH = 'Jumlah ';

    private const KODE_GRAND_TOTAL = 'JUMLAH';

    protected array $golonganList = ['S', 'R', 'B', 'I', 'P', 'M'];

    protected array $golonganJumlahKode = [
        'S' => 'JUMLAH-S', 'R' => 'JUMLAH-R', 'B' => 'JUMLAH-B',
        'I' => 'JUMLAH-I', 'P' => 'JUMLAH-P', 'M' => 'JUMLAH-M',
    ];

    protected array $twGroups = [
        1 => [0, 1, 2],
        2 => [3, 4, 5],
        3 => [6, 7, 8],
        4 => [9, 10, 11],
    ];

    public function __construct(RtFactPelangganRepository $repository)
    {
        parent::__construct($repository);
    }

    public function create(array $data): Model
    {
        if (! empty($data['sub_golongan_kode'])) {
            $resolved = $this->resolveGolonganKode($data['sub_golongan_kode']);
            if ($resolved !== null) {
                $data['golongan_kode'] = $resolved;
            }
        }

        $model = parent::create($data);
        $this->syncAggregates($data);

        return $model;
    }

    public function update(int|string $id, array $data): Model
    {
        if (! empty($data['sub_golongan_kode'])) {
            $resolved = $this->resolveGolonganKode($data['sub_golongan_kode']);
            if ($resolved !== null) {
                $data['golongan_kode'] = $resolved;
            }
        }

        $model = parent::update($id, $data);
        $this->syncAggregates($data);

        return $model;
    }

    protected function syncAggregates(array $data): void
    {
        $subKode = $data['sub_golongan_kode'] ?? null;
        if (! $subKode || $subKode === self::KODE_GRAND_TOTAL) {
            return;
        }

        $isJumlahGolongan = str_starts_with($subKode, 'JUMLAH-');

        if (! $isJumlahGolongan) {
            $this->syncJumlahGolongan($data);
        } else {
            [$tahun, , $tipe, $isTriwulan, $isAkumulasi] = $this->extractKeys($data);
            if ($tahun !== null && $tipe !== null && $isTriwulan == 0 && $isAkumulasi == 0) {
                $golKode = $this->resolveGolonganKode($subKode);
                $this->syncAkumulasiGolongan($tahun, $tipe, $subKode, $golKode);
            }
        }

        $this->syncGrandTotal($data);
        $this->syncTriwulan($data);
    }

    protected function syncJumlahGolongan(array $data): void
    {
        $subKode = $data['sub_golongan_kode'] ?? null;
        $golKode = $this->resolveGolonganKode($subKode);
        if (! $golKode || ! isset($this->golonganJumlahKode[$golKode])) {
            return;
        }

        [$tahun, $bulan, $tipe, $isTriwulan, $isAkumulasi] = $this->extractKeys($data);
        if ($tahun === null || $bulan === null || $tipe === null) {
            return;
        }

        $total = DB::table('rt_fact_pelanggan')
            ->where('tahun', $tahun)->where('bulan', $bulan)->where('tipe', $tipe)
            ->where('golongan_kode', $golKode)->where('is_triwulan', $isTriwulan)
            ->where('is_akumulasi', $isAkumulasi)->where('sub_golongan_kode', 'not like', 'JUMLAH%')
            ->sum('nilai_pelanggan');

        $jumlahKode = $this->golonganJumlahKode[$golKode];

        DB::table('rt_fact_pelanggan')->updateOrInsert(
            [
                'tahun' => $tahun, 'bulan' => $bulan, 'tipe' => $tipe,
                'sub_golongan_kode' => $jumlahKode, 'is_triwulan' => $isTriwulan, 'is_akumulasi' => $isAkumulasi,
            ],
            [
                'golongan_kode' => $golKode, 'nilai_pelanggan' => $total,
                'sumber' => 'manual', 'updated_at' => now(), 'created_at' => now(),
            ]
        );

        if ($isTriwulan == 0 && $isAkumulasi == 0) {
            $this->syncAkumulasiGolongan($tahun, $tipe, $jumlahKode, $golKode);
        }
    }

    protected function syncGrandTotal(array $data): void
    {
        [$tahun, $bulan, $tipe, $isTriwulan, $isAkumulasi] = $this->extractKeys($data);
        if ($tahun === null || $bulan === null || $tipe === null) {
            return;
        }

        $total = DB::table('rt_fact_pelanggan')
            ->where('tahun', $tahun)->where('bulan', $bulan)->where('tipe', $tipe)
            ->where('is_triwulan', $isTriwulan)->where('is_akumulasi', $isAkumulasi)
            ->whereIn('sub_golongan_kode', array_values($this->golonganJumlahKode))
            ->sum('nilai_pelanggan');

        DB::table('rt_fact_pelanggan')->updateOrInsert(
            [
                'tahun' => $tahun, 'bulan' => $bulan, 'tipe' => $tipe,
                'sub_golongan_kode' => self::KODE_GRAND_TOTAL, 'is_triwulan' => $isTriwulan, 'is_akumulasi' => $isAkumulasi,
            ],
            [
                'golongan_kode' => self::KODE_GRAND_TOTAL, 'nilai_pelanggan' => $total,
                'sumber' => 'manual', 'updated_at' => now(), 'created_at' => now(),
            ]
        );
    }

    protected function syncTriwulan(array $data): void
    {
        $subKode = $data['sub_golongan_kode'] ?? null;
        $bulan = $data['bulan'] ?? null;
        $isTriwulan = $data['is_triwulan'] ?? 0;
        $isAkumulasi = $data['is_akumulasi'] ?? 0;

        if (! $subKode || ! $bulan || $isTriwulan != 0 || $isAkumulasi != 0) {
            return;
        }

        [$tahun, , $tipe] = $this->extractKeys($data);
        if ($tahun === null || $tipe === null) {
            return;
        }

        $tw = (int) ceil($bulan / 3);
        $total = DB::table('rt_fact_pelanggan')
            ->where('tahun', $tahun)->where('tipe', $tipe)->where('sub_golongan_kode', $subKode)
            ->where('is_triwulan', 0)->where('is_akumulasi', 0)
            ->whereIn('bulan', [$tw * 3 - 2, $tw * 3 - 1, $tw * 3])
            ->sum('nilai_pelanggan');

        DB::table('rt_fact_pelanggan')->updateOrInsert(
            [
                'tahun' => $tahun, 'bulan' => $tw, 'tipe' => $tipe,
                'sub_golongan_kode' => $subKode, 'is_triwulan' => 1, 'is_akumulasi' => 0,
            ],
            [
                'golongan_kode' => $this->resolveGolonganKode($subKode), 'nilai_pelanggan' => $total,
                'sumber' => 'manual', 'updated_at' => now(), 'created_at' => now(),
            ]
        );

        $twData = [
            'tahun' => $tahun, 'bulan' => $tw, 'tipe' => $tipe,
            'sub_golongan_kode' => $subKode, 'is_triwulan' => 1, 'is_akumulasi' => 0,
        ];

        if (! str_starts_with($subKode, 'JUMLAH')) {
            $this->syncJumlahGolongan($twData);
        }

        $this->syncGrandTotal($twData);
    }

    protected function syncAkumulasiGolongan(int $tahun, string $tipe, string $jumlahKode, ?string $golKode): void
    {
        $bulananValues = DB::table('rt_fact_pelanggan')
            ->where('tahun', $tahun)->where('tipe', $tipe)->where('sub_golongan_kode', $jumlahKode)
            ->where('is_triwulan', 0)->where('is_akumulasi', 0)
            ->pluck('nilai_pelanggan', 'bulan');

        $running = 0;
        $now = now();

        for ($bulan = 1; $bulan <= 12; $bulan++) {
            $running += (float) ($bulananValues[$bulan] ?? 0);

            DB::table('rt_fact_pelanggan')->updateOrInsert(
                [
                    'tahun' => $tahun, 'bulan' => $bulan, 'tipe' => $tipe,
                    'sub_golongan_kode' => $jumlahKode, 'is_triwulan' => 0, 'is_akumulasi' => 1,
                ],
                [
                    'golongan_kode' => $golKode, 'nilai_pelanggan' => $running,
                    'sumber' => 'manual', 'updated_at' => $now, 'created_at' => $now,
                ]
            );
        }
    }

    protected function extractKeys(array $data): array
    {
        return [
            $data['tahun'] ?? null,
            $data['bulan'] ?? null,
            $data['tipe'] ?? null,
            $data['is_triwulan'] ?? 0,
            $data['is_akumulasi'] ?? 0,
        ];
    }

    public function buatTahun(int $tahun, string $tipe): array
    {
        return DB::transaction(function () use ($tahun, $tipe) {
            $now = now();
            $rows = [];
            $dims = RtDimSubGolongan::select('kode', 'golongan_kode')->get();

            foreach ($dims as $dim) {
                $isAkumulasi = str_starts_with($dim->kode, 'JUMLAH') ? 1 : 0;

                for ($bulan = 1; $bulan <= 12; $bulan++) {
                    $rows[] = [
                        'tahun' => $tahun,
                        'bulan' => $bulan,
                        'tipe' => $tipe,
                        'golongan_kode' => $dim->golongan_kode,
                        'sub_golongan_kode' => $dim->kode,
                        'nilai_pelanggan' => 0,
                        'is_triwulan' => 0,
                        'is_akumulasi' => $isAkumulasi,
                        'sumber' => 'manual',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }

            DB::table('rt_fact_pelanggan')->insertOrIgnore($rows);

            return ['tahun' => $tahun, 'tipe' => $tipe, 'rows_created' => count($rows)];
        });
    }
}
