<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Bpp\StoreRtFactBppRequest;
use App\Http\Requests\Bpp\UpdateRtFactBppRequest;
use App\Services\RtFactBppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactBppController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'versi', 'jenis_bpp', 'sumber'];

    public function __construct(private readonly RtFactBppService $service) {}

    public function store(StoreRtFactBppRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactBppRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getAllChartData($request->integer('tahun', now()->year)));
    }
}
