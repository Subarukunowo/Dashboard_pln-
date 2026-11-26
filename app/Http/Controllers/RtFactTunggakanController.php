<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Tunggakan\StoreRtFactTunggakanRequest;
use App\Http\Requests\Tunggakan\UpdateRtFactTunggakanRequest;
use App\Services\RtFactTunggakanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactTunggakanController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber'];

    public function __construct(private readonly RtFactTunggakanService $service) {}

    public function store(StoreRtFactTunggakanRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactTunggakanRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getChartData($request->integer('tahun', now()->year)));
    }

    public function createTahun(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
        ]);

        $this->service->createTahun($request->integer('tahun'));

        return $this->success(null, 'Data tunggakan tahun baru berhasil dibuat (realisasi & target)');
    }
}
