<?php

namespace App\Repositories;

use App\Repositories\Contracts\BaseRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection as SupportCollection;

abstract class BaseRepository implements BaseRepositoryInterface
{
    public function __construct(protected Model $model) {}

    public function all(array $filters = []): Collection
    {
        return $this->model->newQuery()
            ->when(! empty($filters), fn ($q) => $this->applyFilters($q, $filters))
            ->get();
    }

    public function paginate(int $perPage = 15, array $filters = []): LengthAwarePaginator
    {
        return $this->model->newQuery()
            ->when(! empty($filters), fn ($q) => $this->applyFilters($q, $filters))
            ->latest()
            ->paginate($perPage);
    }

    public function findById(int|string $id): ?Model
    {
        return $this->model->newQuery()->find($id);
    }

    public function create(array $data): Model
    {
        return $this->model->newQuery()->create($data);
    }

    public function update(int|string $id, array $data): Model
    {
        $record = $this->model->newQuery()->findOrFail($id);
        $record->update($data);

        return $record->fresh();
    }

    public function delete(int|string $id): bool
    {
        $record = $this->model->newQuery()->findOrFail($id);

        return $record->delete();
    }

    public function getModel(): Model
    {
        return $this->model;
    }

    public function updateOrCreateRow(array $attributes, array $values = []): Model
    {
        $existing = $this->applyFilters($this->model->newQuery(), $attributes)->first();

        if ($existing) {
            $existing->update($values);

            return $existing;
        }

        return $this->create(array_merge($attributes, $values));
    }

    public function deleteByFilters(array $filters): int
    {
        return $this->applyFilters($this->model->newQuery(), $filters)->delete();
    }

    /**
     * Default filter handler: key => value (array/Collection uses whereIn).
     * Child repositories may override for custom filter behavior.
     */
    protected function applyFilters($query, array $filters)
    {
        foreach ($filters as $column => $value) {
            if ($value === null) {
                continue;
            }
            if ($value instanceof SupportCollection) {
                $value = $value->all();
            }
            is_array($value)
                ? $query->whereIn($column, $value)
                : $query->where($column, $value);
        }

        return $query;
    }
}
