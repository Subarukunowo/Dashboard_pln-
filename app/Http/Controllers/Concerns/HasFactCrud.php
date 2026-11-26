<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

trait HasFactCrud
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->only($this->filterable ?? ['tahun', 'bulan', 'tipe', 'sumber']);

        return $this->success(
            $this->service->getPaginated($request->integer('per_page', 15), $filters)
        );
    }

    public function show(int|string $id): JsonResponse
    {
        $record = $this->service->findById($id);

        return $record ? $this->success($record) : $this->notFound();
    }

    public function destroy(int|string $id): JsonResponse
    {
        $this->service->delete($id);

        return $this->noContent();
    }

    protected function storeValidated(FormRequest $request): JsonResponse
    {
        return $this->created($this->service->create($request->validated()));
    }

    protected function updateValidated(FormRequest $request, int|string $id): JsonResponse
    {
        return $this->success(
            $this->service->update($id, $request->validated()),
            'Data berhasil diperbarui'
        );
    }

    public function destroyByFilter(Request $request): JsonResponse
    {
        $request->validate([
            'tahun' => 'required|integer|min:2000|max:2100',
            'tipe' => 'nullable|in:realisasi,target,semua',
        ]);

        $query = $this->service->getModel()->where('tahun', $request->integer('tahun'));
        $tipe = $request->input('tipe');
        if ($tipe && $tipe !== 'semua') {
            $query->where('tipe', $tipe);
        }

        return $this->success(['deleted' => $query->delete()], 'Data berhasil dihapus');
    }
}
