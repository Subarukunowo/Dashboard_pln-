<?php

namespace App\Services;

use App\Exceptions\MasterGolonganEmptyException;
use App\Models\RtDimSubGolongan;
use App\Repositories\RtFactRpkwhRepository;
use App\Services\Concerns\HasGolonganMetadata;
use Illuminate\Support\Facades\DB;

class RtFactRpkwhService extends BaseService
{
    use HasGolonganMetadata;

    protected array $golonganList = ['S', 'R', 'B', 'I', 'P', 'M'];

    protected array $golonganJumlahKode = [
        'S' => 'JUMLAH-S', 'R' => 'JUMLAH-R', 'B' => 'JUMLAH-B',
        'I' => 'JUMLAH-I', 'P' => 'JUMLAH-P', 'M' => 'JUMLAH-M',
    ];

    protected array $bulanNama = [
        1 => 'JANUARI', 2 => 'FEBRUARI', 3 => 'MARET', 4 => 'APRIL', 5 => 'MEI', 6 => 'JUNI',
        7 => 'JULI', 8 => 'AGUSTUS', 9 => 'SEPTEMBER', 10 => 'OKTOBER', 11 => 'NOVEMBER', 12 => 'DESEMBER',
    ];

    public function __construct(RtFactRpkwhRepository $repository)
    {
        parent::__construct($repository);
    }

    public function getChartData(int $tahun, ?int $tahunLalu = null): array
    {
        $availableYears = DB::table('rt_fact_rpkwh')
            ->distinct()->orderByDesc('tahun')->pluck('tahun')->values()->all();

        $allBulanan = $this->fetchBulananYears([$tahun, $tahun - 1, $tahunLalu ?? ($tahun - 1)]);
        if ($allBulanan->where('tahun', $tahun)->where('tipe', 'realisasi')->isEmpty()) {
            $tahun = $tahun - 1;
            if (! $allBulanan->contains(fn ($r) => (int) $r->tahun === ($tahun - 1))) {
                $allBulanan = $this->fetchBulananYears([$tahun, $tahunLalu ?? ($tahun - 1)]);
            }
        }
        $tahunLalu = $tahunLalu ?? $tahun - 1;

        $curRows = $allBulanan->where('tahun', $tahun);
        $prevRows = $allBulanan->where('tahun', $tahunLalu);

        [$tarif, $rencanaData, $realisasiData] = $this->buildTarifSeries(
            $curRows->where('tipe', 'target'),
            $curRows->where('tipe', 'realisasi')
        );

        $golongan = array_map(fn ($g) => $this->golonganNama($g).' ('.$g.')', $this->golonganList);
        [$targetGolBul, $targetGolAkum] = $this->buildGolonganSeries($curRows->where('tipe', 'target'), $golongan);
        [$realisasiGolBul, $realisasiGolAkum] = $this->buildGolonganSeries($curRows->where('tipe', 'realisasi'), $golongan);
        [, $realisasiGolAkumLalu] = $this->buildGolonganSeries($prevRows->where('tipe', 'realisasi'), $golongan);
        [$realisasiGolBulLalu] = $this->buildGolonganSeries($prevRows->where('tipe', 'realisasi'), $golongan);

        [$growthBul, $growthAkum] = $this->buildGrowthSeries(
            $golongan, $realisasiGolBul, $realisasiGolBulLalu, $realisasiGolAkum, $realisasiGolAkumLalu
        );

        return [
            'tarif' => $tarif,
            'golongan' => $golongan,
            'rencanaData' => $rencanaData,
            'realisasiData' => $realisasiData,
            'targetGolAkum' => $targetGolAkum,
            'targetGolBul' => $targetGolBul,
            'realisasiGolAkum' => $realisasiGolAkum,
            'realisasiGolBul' => $realisasiGolBul,
            'growthAkum' => $growthAkum,
            'growthBul' => $growthBul,
            'bppData' => [],
            'hjrData' => [],
            'analisaData' => $this->buildAnalisa($tahun, $tahunLalu, $curRows, $prevRows),
            'persenData' => $this->buildPersen($tahun, $curRows),
            'tahun_efektif' => $tahun,
            'tahun_lalu' => $tahunLalu,
            'availableYears' => $availableYears,
        ];
    }

    protected function fetchBulananYears(array $years)
    {
        return $this->repository->all([
            'tahun' => array_values(array_unique($years)),
            'is_triwulan' => 0,
            'is_akumulasi' => 0,
        ]);
    }

    protected function buildTarifSeries($rencanaRows, $realisasiRows): array
    {
        $rencanaData = $this->pivot($rencanaRows);
        $realisasiData = $this->pivot($realisasiRows);

        $tarif = array_unique(array_merge(array_keys($rencanaData), array_keys($realisasiData)));
        sort($tarif);
        foreach ($tarif as $t) {
            $rencanaData[$t] = $rencanaData[$t] ?? array_fill(0, 12, 0);
            $realisasiData[$t] = $realisasiData[$t] ?? array_fill(0, 12, 0);
        }

        return [$tarif, $rencanaData, $realisasiData];
    }

    protected function buildGolonganSeries($rows, array $golongan): array
    {
        $bulanan = $this->pivotGolongan($rows);
        $akum = [];

        foreach ($golongan as $key) {
            $bulanan[$key] = $bulanan[$key] ?? array_fill(0, 12, 0);
            $akum[$key] = $this->akumulasi($bulanan[$key]);
        }

        return [$bulanan, $akum];
    }

    protected function buildGrowthSeries(
        array $golongan,
        array $realBul,
        array $realBulLalu,
        array $realAkum,
        array $realAkumLalu
    ): array {
        $growthBul = [];
        $growthAkum = [];

        foreach ($golongan as $key) {
            [$growthBul[$key], $growthAkum[$key]] = $this->computeYoYVector(
                $realBul[$key], $realBulLalu[$key], $realAkum[$key], $realAkumLalu[$key]
            );
        }

        return [$growthBul, $growthAkum];
    }

    protected function computeYoYVector(array $iniBul, array $laluBul, array $iniAkum, array $laluAkum): array
    {
        $bul = [];
        $akum = [];

        for ($i = 0; $i < 12; $i++) {
            $ini = $iniBul[$i] ?? 0;
            $lalu = $laluBul[$i] ?? 0;
            $bul[$i] = $lalu != 0 ? ($ini - $lalu) / $lalu : 0;

            $iAkum = $iniAkum[$i] ?? 0;
            $lAkum = $laluAkum[$i] ?? 0;
            $akum[$i] = $lAkum != 0 ? ($iAkum - $lAkum) / $lAkum : 0;
        }

        return [$bul, $akum];
    }

    public function buatTahun(int $tahun, string $tipe): int
    {
        $struktur = RtDimSubGolongan::select('kode', 'golongan_kode')->get();

        if ($struktur->isEmpty()) {
            throw new MasterGolonganEmptyException('Master golongan (rt_dim_sub_golongan) kosong');
        }

        $now = now();
        $rows = [];
        foreach ($struktur as $s) {
            for ($bulan = 1; $bulan <= 12; $bulan++) {
                $rows[] = [
                    'tahun' => $tahun,
                    'bulan' => $bulan,
                    'golongan_kode' => $s->golongan_kode,
                    'sub_golongan_kode' => $s->kode,
                    'tipe' => $tipe,
                    'is_triwulan' => 0,
                    'is_akumulasi' => 0,
                    'sumber' => 'manual',
                    'nilai_rpkwh' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        DB::transaction(function () use ($rows) {
            foreach (array_chunk($rows, 500) as $chunk) {
                DB::table('rt_fact_rpkwh')->insert($chunk);
            }
        });

        return count($rows);
    }

    public function hapusData(int $tahun, string $tipe): int
    {
        $query = DB::table('rt_fact_rpkwh')->where('tahun', $tahun);

        if ($tipe !== 'semua') {
            $query->where('tipe', $tipe);
        }

        return $query->delete();
    }

    protected function akumulasi(array $bulanan): array
    {
        $result = [];
        $sum = 0;
        foreach ($bulanan as $i => $v) {
            $sum += (float) ($v ?? 0);
            $result[$i] = $sum;
        }

        return $result;
    }

    protected function pivot($rows): array
    {
        $result = [];
        foreach ($rows as $row) {
            $key = $row->sub_golongan_kode;
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) $row->nilai_rpkwh;
        }

        return $result;
    }

    protected function pivotGolongan($rows): array
    {
        $result = [];
        $map = array_flip($this->golonganJumlahKode);
        foreach ($rows as $row) {
            $kode = $row->sub_golongan_kode;
            if (! isset($map[$kode])) {
                continue;
            }
            $g = $map[$kode];
            $key = $this->golonganNama($g).' ('.$g.')';
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) $row->nilai_rpkwh;
        }

        return $result;
    }

    protected function extractGrandSeries($rows, string $tipe): array
    {
        $arr = array_fill(0, 12, 0);
        foreach ($rows->where('sub_golongan_kode', 'JUMLAH')->where('tipe', $tipe) as $row) {
            $arr[$row->bulan - 1] = (float) $row->nilai_rpkwh;
        }

        return $arr;
    }

    protected function buildAnalisa(int $tahunIni, int $tahunLalu, $curRows = null, $prevRows = null): array
    {
        $curRows ??= $this->fetchBulananYears([$tahunIni]);
        $prevRows ??= $this->fetchBulananYears([$tahunLalu]);

        $targetIni = $this->extractGrandSeries($curRows, 'target');
        $realIni = $this->extractGrandSeries($curRows, 'realisasi');
        $targetLalu = $this->extractGrandSeries($prevRows, 'target');
        $realLalu = $this->extractGrandSeries($prevRows, 'realisasi');

        $targetIniAkum = $this->akumulasi($targetIni);
        $realIniAkum = $this->akumulasi($realIni);
        $targetLaluAkum = $this->akumulasi($targetLalu);
        $realLaluAkum = $this->akumulasi($realLalu);

        $result = [];
        for ($i = 0; $i < 12; $i++) {
            $deltaRpkwh = $realIni[$i] - $targetIni[$i];
            $deltaAkum = $realIniAkum[$i] - $targetIniAkum[$i];

            $result[] = [
                'bulan' => $this->bulanNama[$i + 1],
                'targetLalu' => $targetLalu[$i],
                'akumLalu' => $targetLaluAkum[$i],
                'realisasiLalu' => $realLalu[$i],
                'realisasiAkumLalu' => $realLaluAkum[$i],
                'targetIni' => $targetIni[$i],
                'akumIni' => $targetIniAkum[$i],
                'realisasiIni' => $realIni[$i],
                'realisasiAkumIni' => $realIniAkum[$i],
                'deltaRpkwh' => $deltaRpkwh,
                'deltaPct' => $targetIni[$i] != 0 ? $realIni[$i] / $targetIni[$i] : 0,
                'deltaAkum' => $deltaAkum,
                'deltaAkumPct' => $targetIniAkum[$i] != 0 ? $realIniAkum[$i] / $targetIniAkum[$i] : 0,
                'pencapaianTarget' => $targetLalu[$i] != 0 ? $targetIni[$i] / $targetLalu[$i] : 0,
                'pencapaianRealisasi' => $realLalu[$i] != 0 ? $realIni[$i] / $realLalu[$i] : 0,
            ];
        }

        return $result;
    }

    protected function buildPersen(int $tahun, $curRows = null): array
    {
        $curRows ??= $this->fetchBulananYears([$tahun]);

        $target = $this->extractGrandSeries($curRows, 'target');
        $real = $this->extractGrandSeries($curRows, 'realisasi');
        $targetAkum = $this->akumulasi($target);
        $realAkum = $this->akumulasi($real);

        $result = [];
        for ($i = 0; $i < 12; $i++) {
            $result[] = [
                'bulan' => $this->bulanNama[$i + 1],
                'target' => $target[$i],
                'realisasi' => $real[$i],
                'delta' => $real[$i] - $target[$i],
                'targetAkum' => $targetAkum[$i],
                'realisasiAkum' => $realAkum[$i],
                'deltaAkum' => $realAkum[$i] - $targetAkum[$i],
            ];
        }

        return $result;
    }
}
