<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\DimSubGolongan\StoreRtDimSubGolonganRequest;
use App\Http\Requests\DimSubGolongan\UpdateRtDimSubGolonganRequest;
use App\Services\RtDimSubGolonganService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtDimSubGolonganController extends BaseApiController
{
    use HasFactCrud;

    public function __construct(private readonly RtDimSubGolonganService $service) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['golongan_kode', 'search']);
        $data = $request->boolean('all')
            ? $this->service->getAll($filters)
            : $this->service->getPaginated($request->integer('per_page', 15), $filters);

        return $this->success($data);
    }

    public function store(StoreRtDimSubGolonganRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtDimSubGolonganRequest $request, string $kode): JsonResponse
    {
        return $this->updateValidated($request, $kode);
    }
}
