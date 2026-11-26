<?php

namespace App\Services\Concerns;

trait HasGolonganMetadata
{
    protected function golonganNama(string $kode): string
    {
        return match ($kode) {
            'S' => 'Sosial',
            'R' => 'Rumah Tangga',
            'B' => 'Bisnis',
            'I' => 'Industri',
            'P' => 'Publik',
            'M' => 'Multiguna',
            default => $kode,
        };
    }
}
