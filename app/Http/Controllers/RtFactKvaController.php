<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Kva\StoreFactKvaRequest;
use App\Http\Requests\Kva\UpdateFactKvaRequest;
use App\Services\RtFactKvaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactKvaController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'sub_golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactKvaService $service) {}

    public function store(StoreFactKvaRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateFactKvaRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        $tahun = $request->integer('tahun', now()->year);

        return $this->success($this->service->getChartData($tahun, $request->integer('tahun_lalu', $tahun - 1)));
    }

    public function buatTahun(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'required|in:realisasi,target',
        ]);

        return $this->created(
            $this->service->buatTahun($request->integer('tahun'), $request->input('tipe')),
            'Data KVA berhasil dibuat'
        );
    }

    public function destroyByFilter(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'nullable|in:realisasi,target',
        ]);

        return $this->success(
            $this->service->hapusTahun($validated['tahun'], $validated['tipe'] ?? null),
            'Data KVA berhasil dihapus'
        );
    }

    public function updateNilai(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'bulan' => 'required|integer|min:1|max:12',
            'sub_golongan_kode' => 'required|string|max:30',
            'tipe' => 'required|in:realisasi,target',
            'nilai_kva' => 'required|numeric',
        ]);

        return $this->success(
            $this->service->updateNilaiDanRehitung(
                $validated['tahun'],
                $validated['bulan'],
                $validated['sub_golongan_kode'],
                $validated['tipe'],
                (float) $validated['nilai_kva']
            ),
            'Data KVA berhasil diupdate'
        );
    }
}
