<?php

namespace App\Http\Controllers\Concerns;

use App\Helpers\ActivityLogger;
use App\Imports\FactHistorisExcelImport;
use App\Models\FactHistoris;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Facades\Excel;
use Maatwebsite\Excel\Validators\ValidationException;

trait HandlesHistorisExcelImport
{
    private function validateEditableExcelPeriod(int $tahun, int $bulan): ?JsonResponse
    {
        if ($tahun < 2026) {
            return response()->json(['success' => false, 'message' => 'Import hanya diperbolehkan untuk tahun 2026 ke atas.'], 403);
        }

        if (! $this->entryService->canEditPeriod($tahun, $bulan)) {
            return response()->json(['success' => false, 'message' => 'Periode ini sudah terkunci dan tidak dapat diimpor.'], 423);
        }

        return null;
    }

    private function handleExcelImport(Request $request, int $tahun, int $bulan): JsonResponse
    {
        $sumber = $request->sumber ?? 'excel_import';

        try {
            DB::beginTransaction();

            $models = $this->parseExcelModels($request->file('file_excel'), $tahun, $bulan, $sumber);
            [$createdCount, $updatedCount] = $this->upsertFactHistorisModels($models);

            if ($createdCount > 0 || $updatedCount > 0) {
                $this->entryService->ensureDimPeriode($tahun);
            }

            DB::commit();
            $total = $createdCount + $updatedCount;

            if ($total > 0) {
                ActivityLogger::log(
                    'data_historis_import_excel',
                    "Import Excel: {$this->getBulanName($bulan)} {$tahun}",
                    ['tahun' => $tahun, 'bulan' => $bulan, 'imported' => $total],
                    $request
                );
            }

            return response()->json([
                'success' => true, 'message' => 'Data berhasil diimpor dari Excel',
                'imported' => $total, 'created' => $createdCount, 'updated' => $updatedCount,
            ], 200);

        } catch (ValidationException $e) {
            DB::rollBack();
            $errors = collect($e->failures())
                ->map(fn ($f) => "Baris {$f->row()}: ".implode(', ', $f->errors()))
                ->toArray();

            return response()->json(['success' => false, 'message' => 'Validasi file gagal', 'errors' => $errors], 422);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('FactHistorisEntry importExcel error: '.$e->getMessage(), [
                'trace' => $e->getTraceAsString(), 'request' => $request->all(),
            ]);

            return response()->json(['success' => false, 'message' => 'Gagal memproses file: '.$e->getMessage()], 500);
        }
    }

    private function parseExcelModels($file, int $tahun, int $bulan, string $sumber): array
    {
        $import = new FactHistorisExcelImport($tahun, $bulan, $sumber);
        $models = [];

        Excel::import(new class($import, $models) implements WithHeadingRow, WithMapping
        {
            private $import;

            private $models;

            public function __construct($import, &$models)
            {
                $this->import = $import;
                $this->models = &$models;
            }

            public function headingRow(): int
            {
                return 1;
            }

            public function map($row): array
            {
                $result = $this->import->model($row);
                if (is_array($result)) {
                    $this->models = array_merge($this->models, $result);
                }

                return $row;
            }
        }, $file);

        return $models;
    }

    private function upsertFactHistorisModels(array $models): array
    {
        $createdCount = 0;
        $updatedCount = 0;

        foreach ($models as $model) {
            $attrs = $model->getAttributes();
            $existing = FactHistoris::where('tahun', $attrs['tahun'])
                ->where('bulan', $attrs['bulan'])
                ->where('metrik_kode', $attrs['metrik_kode'])
                ->where('golongan_kode', $attrs['golongan_kode'])
                ->where('is_akumulasi', 0)
                ->where('is_jumlah_tahunan', 0)
                ->first();

            if (! $existing) {
                FactHistoris::create($attrs);
                $createdCount++;

                continue;
            }

            if ($existing->nilai != $attrs['nilai']) {
                $existing->update(['nilai' => $attrs['nilai'], 'satuan' => $attrs['satuan'], 'sumber' => $attrs['sumber']]);
                $updatedCount++;
            }
        }

        return [$createdCount, $updatedCount];
    }

    private function getBulanName(int $bulan): string
    {
        $bulanNames = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        return $bulanNames[$bulan] ?? '';
    }
}
