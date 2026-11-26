<?php

namespace App\Repositories;

use App\Models\RtImportLogs;
use Illuminate\Pagination\LengthAwarePaginator;

class RtImportLogsRepository extends BaseRepository
{
    public function __construct(RtImportLogs $model)
    {
        parent::__construct($model);
    }

    public function allWithUser(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        return $this->model->newQuery()
            ->with('user:id,name,email')
            ->when(! empty($filters), fn ($q) => $this->applyFilters($q, $filters))
            ->latest()
            ->paginate($perPage);
    }

    protected function applyFilters($query, array $filters)
    {
        return $query
            ->when(isset($filters['tahun']), fn ($q) => $q->where('tahun', $filters['tahun']))
            ->when(isset($filters['bulan']), fn ($q) => $q->where('bulan', $filters['bulan']))
            ->when(isset($filters['user_id']), fn ($q) => $q->where('user_id', $filters['user_id']))
            ->when(isset($filters['sheet_name']), fn ($q) => $q->where('sheet_name', $filters['sheet_name']))
            ->when(! empty($filters['search']), fn ($q) => $q->where('filename', 'like', '%'.$filters['search'].'%'));
    }
}
