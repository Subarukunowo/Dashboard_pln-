<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Pendapatan\StoreRtFactPendapatanRequest;
use App\Http\Requests\Pendapatan\UpdateRtFactPendapatanRequest;
use App\Services\RtFactPendapatanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactPendapatanController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'sub_golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactPendapatanService $service) {}

    public function store(StoreRtFactPendapatanRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactPendapatanRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getChartData($request->integer('tahun', now()->year)));
    }
}
