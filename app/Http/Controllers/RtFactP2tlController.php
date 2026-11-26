<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\P2tl\StoreRtFactP2tlRequest;
use App\Http\Requests\P2tl\UpdateRtFactP2tlRequest;
use App\Services\RtFactP2tlService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactP2tlController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactP2tlService $service) {}

    public function store(StoreRtFactP2tlRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactP2tlRequest $request, int $id): JsonResponse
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
