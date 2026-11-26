<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Hjr\StoreRtFactHjrRequest;
use App\Http\Requests\Hjr\UpdateRtFactHjrRequest;
use App\Services\RtFactHjrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactHjrController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'tarif_kode', 'tegangan', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactHjrService $service) {}

    public function store(StoreRtFactHjrRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactHjrRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getAvgByTegangan($request->integer('tahun', now()->year)));
    }

    /** HJR dihitung otomatis: Pendapatan Realisasi JUMLAH / Penjualan Realisasi JUMLAH */
    public function calculatedChart(Request $request): JsonResponse
    {
        return $this->success($this->service->getCalculated($request->integer('tahun', now()->year)));
    }
}
