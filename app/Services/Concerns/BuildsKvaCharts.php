<?php

namespace App\Services\Concerns;

use App\Models\RtDimSubGolongan;

trait BuildsKvaCharts
{
    public function getChartData(int $tahun, ?int $tahunLalu = null): array
    {
        $bulananRows = $this->allFiltered([
            'tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 0,
        ]);

        if ($bulananRows->where('tipe', 'realisasi')->isEmpty()) {
            $tahun = $tahun - 1;
            $bulananRows = $this->allFiltered([
                'tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 0,
            ]);
        }

        $tahunLalu = $tahunLalu ?? $tahun - 1;

        $rencanaData = $this->pivotKva($bulananRows->where('tipe', 'target'));
        $realisasiData = $this->pivotKva($bulananRows->where('tipe', 'realisasi'));

        $tarif = array_unique(array_merge(array_keys($rencanaData), array_keys($realisasiData)));
        sort($tarif);
        foreach ($tarif as $t) {
            $rencanaData[$t] = $rencanaData[$t] ?? array_fill(0, 12, 0);
            $realisasiData[$t] = $realisasiData[$t] ?? array_fill(0, 12, 0);
        }

        $targetGolRows = $this->allFiltered([
            'tahun' => $tahun, 'tipe' => 'target', 'is_triwulan' => 0, 'is_akumulasi' => 1,
        ]);
        $realisasiGolRowsLalu = $this->allFiltered([
            'tahun' => $tahunLalu, 'tipe' => 'realisasi', 'is_triwulan' => 0, 'is_akumulasi' => 1,
        ]);

        $targetGolAkum = $this->pivotGolonganKva($targetGolRows);
        $realisasiGolAkum = $this->pivotGolonganKva($realisasiGolRowsLalu);

        $golongan = array_map(
            fn ($g) => 'Jumlah '.$this->golonganNama($g).' ('.$g.')',
            $this->golonganList
        );
        foreach ($golongan as $key) {
            $targetGolAkum[$key] = $targetGolAkum[$key] ?? array_fill(0, 12, 0);
            $realisasiGolAkum[$key] = $realisasiGolAkum[$key] ?? array_fill(0, 12, 0);
        }

        return [
            'tarif' => $tarif,
            'golongan' => $golongan,
            'golonganDropdown' => $this->golonganDropdown(),
            'rencanaData' => $rencanaData,
            'realisasiData' => $realisasiData,
            'targetGolAkum' => $targetGolAkum,
            'realisasiGolAkum' => $realisasiGolAkum,
            'rkapData' => $this->buildRkapKva($tahun),
            'perbandinganData' => $this->buildPerbandingan($tahun, $tahunLalu),
            'tahun_efektif' => $tahun,
        ];
    }

    protected function golonganDropdown(): array
    {
        return RtDimSubGolongan::orderBy('golongan_kode')->orderBy('urutan')->get()
            ->groupBy('golongan_kode')
            ->map(fn ($items) => $items->map(fn ($i) => [
                'kode' => $i->kode,
                'nama' => $i->nama,
                'jumlah' => str_starts_with($i->kode, 'JUMLAH'),
            ])->values())
            ->toArray();
    }

    protected function pivotKva($rows): array
    {
        $result = [];
        foreach ($rows as $row) {
            $key = $row->sub_golongan_kode;
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) ($row->nilai_kva ?? 0);
        }

        return $result;
    }

    protected function pivotGolonganKva($rows): array
    {
        $result = [];
        $map = array_flip($this->golonganJumlahKode);

        foreach ($rows as $row) {
            $kode = $row->sub_golongan_kode;
            if (! isset($map[$kode])) {
                continue;
            }
            $g = $map[$kode];
            $key = 'Jumlah '.$this->golonganNama($g).' ('.$g.')';
            $result[$key] ??= array_fill(0, 12, 0);
            $result[$key][$row->bulan - 1] = (float) ($row->nilai_kva ?? 0);
        }

        return $result;
    }

    protected function buildRkapKva(int $tahun): array
    {
        $golonganMap = [
            'S' => 'Sosial (S)', 'R' => 'Rumah Tangga (R)', 'B' => 'Bisnis (B)',
            'I' => 'Industri (I)', 'P' => 'Publik (P)', 'M' => 'Multiguna (M)',
        ];

        $twRows = $this->allFiltered(['tahun' => $tahun, 'is_triwulan' => 1, 'is_akumulasi' => 0]);
        $desAkum = $this->allFiltered(['tahun' => $tahun, 'is_triwulan' => 0, 'is_akumulasi' => 1, 'bulan' => 12]);

        $targetTw = $twRows->where('tipe', 'target')->keyBy(fn ($r) => $r->sub_golongan_kode.'-'.$r->bulan);
        $realTw = $twRows->where('tipe', 'realisasi')->keyBy(fn ($r) => $r->sub_golongan_kode.'-'.$r->bulan);
        $targetAkumDes = $desAkum->where('tipe', 'target')->keyBy('sub_golongan_kode');
        $realAkumDes = $desAkum->where('tipe', 'realisasi')->keyBy('sub_golongan_kode');

        $rkapData = [];
        foreach ($golonganMap as $kode => $label) {
            $rkapData[] = $this->buildRkapBaris(
                $label, $this->golonganJumlahKode[$kode],
                $targetTw, $realTw, $targetAkumDes, $realAkumDes
            );
        }

        $rkapData[] = $this->buildRkapBaris('TOTAL', 'JUMLAH', $targetTw, $realTw, $targetAkumDes, $realAkumDes);

        return $rkapData;
    }

    protected function buildRkapBaris(string $label, string $kode, $targetTw, $realTw, $targetAkumDes, $realAkumDes): array
    {
        $target = [];
        $real = [];
        foreach ([1, 2, 3, 4] as $tw) {
            $target[$tw] = (float) ($targetTw->get($kode.'-'.$tw)->nilai_kva ?? 0);
            $real[$tw] = (float) ($realTw->get($kode.'-'.$tw)->nilai_kva ?? 0);
        }

        $targetTotal = (float) ($targetAkumDes->get($kode)->nilai_kva ?? 0);
        $realTotal = (float) ($realAkumDes->get($kode)->nilai_kva ?? 0);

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
            'pencapaianTw1' => $this->hitungPersentase($target[1], $real[1]),
            'pencapaianTw2' => $this->hitungPersentase($target[2], $real[2]),
            'pencapaianTw3' => $this->hitungPersentase($target[3], $real[3]),
            'pencapaianTw4' => $this->hitungPersentase($target[4], $real[4]),
            'pencapaian' => $this->hitungPersentase($targetTotal, $realTotal),
        ];
    }

    protected function buildPerbandingan(int $tahunIni, int $tahunLalu): array
    {
        $all = $this->allFiltered([
            'tahun' => [$tahunIni, $tahunLalu],
            'is_triwulan' => 0,
            'sub_golongan_kode' => 'JUMLAH',
        ]);

        $extract = function (int $tahun, string $tipe, int $akum) use ($all) {
            $arr = array_fill(0, 12, 0);
            $rows = $all->where('tahun', $tahun)->where('tipe', $tipe)->where('is_akumulasi', $akum);
            foreach ($rows as $row) {
                $arr[$row->bulan - 1] = (float) ($row->nilai_kva ?? 0);
            }

            return $arr;
        };

        $targetIni = $extract($tahunIni, 'target', 0);
        $targetIniAkum = $extract($tahunIni, 'target', 1);
        $realIni = $extract($tahunIni, 'realisasi', 0);
        $realIniAkum = $extract($tahunIni, 'realisasi', 1);
        $targetLalu = $extract($tahunLalu, 'target', 0);
        $targetLaluAkum = $extract($tahunLalu, 'target', 1);
        $realLalu = $extract($tahunLalu, 'realisasi', 0);
        $realLaluAkum = $extract($tahunLalu, 'realisasi', 1);

        $bulanNama = [
            1 => 'JANUARI', 2 => 'FEBRUARI', 3 => 'MARET', 4 => 'APRIL', 5 => 'MEI', 6 => 'JUNI',
            7 => 'JULI', 8 => 'AGUSTUS', 9 => 'SEPTEMBER', 10 => 'OKTOBER', 11 => 'NOVEMBER', 12 => 'DESEMBER',
        ];

        $result = [];
        for ($i = 0; $i < 12; $i++) {
            $deltaKva = $realIni[$i] - $targetIni[$i];
            $deltaAkumKva = $realIniAkum[$i] - $targetIniAkum[$i];

            $result[] = [
                'bulan' => $bulanNama[$i + 1],
                'target2024' => $targetLalu[$i],
                'akum2024' => $targetLaluAkum[$i],
                'realisasi2024' => $realLalu[$i],
                'realisasiAkum2024' => $realLaluAkum[$i],
                'target2025' => $targetIni[$i],
                'akum2025' => $targetIniAkum[$i],
                'realisasi2025' => $realIni[$i],
                'realisasiAkum2025' => $realIniAkum[$i],
                'deltaKva' => $deltaKva,
                'deltaPct' => $this->hitungPersentase($targetIni[$i], $deltaKva),
                'deltaAkumKva' => $deltaAkumKva,
                'deltaAkumPct' => $this->hitungPersentase($targetIniAkum[$i], $deltaAkumKva),
                'pencapaianTarget' => $this->hitungPersentase($targetIniAkum[11], $targetIniAkum[$i]),
                'pencapaianRealisasi' => $this->hitungPersentase($targetIniAkum[11], $realIniAkum[$i]),
            ];
        }

        return $result;
    }
}
