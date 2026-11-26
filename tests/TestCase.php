<?php

namespace Tests;

use App\Helpers\InternalApiToken;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Semua endpoint /api/* dilindungi middleware InternalApiOnly (HMAC).
        // Sertakan pasangan token + timestamp yang valid di setiap request test,
        // sama seperti fetch interceptor di layouts/app.blade.php.
        config(['app.internal_api_secret' => 'testing-internal-api-secret']);

        $this->withInternalApiToken();
    }

    protected function withInternalApiToken(): static
    {
        [$token, $timestamp] = InternalApiToken::generate();

        return $this->withHeaders([
            'X-Api-Token' => $token,
            'X-Api-Timestamp' => $timestamp,
        ]);
    }

    protected function withoutInternalApiToken(): static
    {
        $this->defaultHeaders = array_diff_key(
            $this->defaultHeaders,
            array_flip(['X-Api-Token', 'X-Api-Timestamp'])
        );

        return $this;
    }
}
