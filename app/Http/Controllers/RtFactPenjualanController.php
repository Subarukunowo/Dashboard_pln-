<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Penjualan\StoreRtFactPenjualanRequest;
use App\Http\Requests\Penjualan\UpdateRtFactPenjualanRequest;
use App\Services\RtFactPenjualanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactPenjualanController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'sub_golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactPenjualanService $service) {}

    public function store(StoreRtFactPenjualanRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactPenjualanRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        return $this->success($this->service->getChartData($request->integer('tahun', now()->year)));
    }

    public function buatTahun(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'required|in:realisasi,target',
        ]);

        return $this->created(
            $this->service->buatTahun($request->integer('tahun'), $request->input('tipe')),
            'Data berhasil dibuat'
        );
    }
}
