<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Pelanggan\StoreRtFactPelangganRequest;
use App\Http\Requests\Pelanggan\UpdateRtFactPelangganRequest;
use App\Services\RtFactPelangganService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactPelangganController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'sub_golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactPelangganService $service) {}

    public function store(StoreRtFactPelangganRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactPelangganRequest $request, int $id): JsonResponse
    {
        return $this->updateValidated($request, $id);
    }

    public function chart(Request $request): JsonResponse
    {
        $tahun = $request->integer('tahun', now()->year);

        return $this->success($this->service->getChartData($tahun, $request->integer('tahun_lalu', $tahun - 1)));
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
