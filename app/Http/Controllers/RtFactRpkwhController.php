<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\Rpkwh\StoreRtFactRpkwhRequest;
use App\Http\Requests\Rpkwh\UpdateRtFactRpkwhRequest;
use App\Services\RtFactRpkwhService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactRpkwhController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'sub_golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactRpkwhService $service) {}

    public function store(StoreRtFactRpkwhRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactRpkwhRequest $request, int $id): JsonResponse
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

        $tahun = $request->integer('tahun');

        try {
            $jumlah = $this->service->buatTahun($tahun, $request->input('tipe'));
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        return $this->success(['jumlah' => $jumlah], "Data RPKWH tahun {$tahun} berhasil dibuat");
    }
}
