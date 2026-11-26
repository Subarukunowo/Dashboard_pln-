<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Babin\StoreRtFactBabinRequest;
use App\Http\Requests\Babin\UpdateRtFactBabinRequest;
use App\Services\RtFactBabinService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactBabinController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'area', 'sumber', 'is_akumulasi'];

    public function __construct(private readonly RtFactBabinService $service) {}

    public function store(StoreRtFactBabinRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactBabinRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        $tahun = $request->integer('tahun', now()->year);
        $metrik = $request->input('metrik', 'kwh');

        return $this->success($this->service->getAllChartData($tahun, $metrik));
    }
}
