<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Losses\StoreRtFactLossesRequest;
use App\Http\Requests\Losses\UpdateRtFactLossesRequest;
use App\Services\RtFactLossesService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactLossesController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'tipe_losses', 'kategori', 'sumber', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactLossesService $service) {}

    public function store(StoreRtFactLossesRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactLossesRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getChartData(
            $request->integer('tahun', now()->year),
            $request->input('tipe', 'realisasi')
        ));
    }
}
