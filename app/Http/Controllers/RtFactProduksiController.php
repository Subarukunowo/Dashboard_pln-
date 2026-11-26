<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Produksi\StoreRtFactProduksiRequest;
use App\Http\Requests\Produksi\UpdateRtFactProduksiRequest;
use App\Services\RtFactProduksiService;
use Illuminate\Http\JsonResponse;

class RtFactProduksiController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe_losses'];

    public function __construct(private readonly RtFactProduksiService $service) {}

    public function store(StoreRtFactProduksiRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactProduksiRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }
}
