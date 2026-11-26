<?php

use App\Http\Middleware\AdminOnly;
use App\Http\Middleware\InternalApiOnly;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\TwoFactor;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        api: __DIR__.'/../routes/api.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {

        $middleware->web(append: [
            SetLocale::class,
            SecurityHeaders::class,
        ]);

        // statefulApi() sudah menangani EncryptCookies, AddQueuedCookiesToResponse,
        // StartSession, dan CSRF secara otomatis untuk request API dari frontend.
        $middleware->statefulApi();

        $middleware->alias([
            '2fa' => TwoFactor::class,
            'admin' => AdminOnly::class,
            'internal.api' => InternalApiOnly::class,
        ]);
    })
    ->withExceptions(function (): void {
        //
    })
    ->withCommands([
        // Removed unknown command class to avoid error:
        // \App\Console\Commands\CacheUserAvatars::class,
    ])
    ->create();
