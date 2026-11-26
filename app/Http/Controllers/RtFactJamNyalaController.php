<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\HasFactCrud;
use App\Http\Requests\JamNyala\StoreRtFactJamNyalaRequest;
use App\Http\Requests\JamNyala\UpdateRtFactJamNyalaRequest;
use App\Services\RtFactJamNyalaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RtFactJamNyalaController extends BaseApiController
{
    use HasFactCrud;

    protected array $filterable = ['tahun', 'bulan', 'tipe', 'sumber', 'golongan_kode', 'is_triwulan', 'is_akumulasi'];

    public function __construct(private readonly RtFactJamNyalaService $service) {}

    public function store(StoreRtFactJamNyalaRequest $request): JsonResponse
    {
        return $this->storeValidated($request);
    }

    public function update(UpdateRtFactJamNyalaRequest $request, int $id): JsonResponse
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

    public function buatTahun(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'required|in:realisasi,target',
        ]);

        $tahun = $request->integer('tahun');
        $result = $this->service->createTahun($tahun, $request->input('tipe'));

        $message = $result['failed'] > 0
            ? "Sebagian gagal: {$result['created']} berhasil, {$result['skipped']} sudah ada, {$result['failed']} gagal (cek log server)."
            : "Data jam nyala tahun {$tahun} berhasil dibuat: {$result['created']} baris baru, {$result['skipped']} sudah ada sebelumnya, dari total {$result['total_kode']} golongan.";

        return $this->success($result, $message);
    }

    public function summary(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'nullable|in:realisasi,target',
        ]);

        return $this->success($this->service->getSummaryByGolongan(
            $request->integer('tahun'),
            $request->input('tipe', 'realisasi')
        ));
    }

    public function tahunTersedia(): JsonResponse
    {
        return $this->success($this->service->getAvailableYears());
    }

    public function detail(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'golongan_kode' => 'required|string',
        ]);

        return $this->success($this->service->getDetailByGolongan(
            $request->integer('tahun'),
            $request->input('golongan_kode')
        ));
    }
}
