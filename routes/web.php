<?php

use Illuminate\Support\Facades\Route;

// One Blade shell; Vue Router handles every page. data/ and build/ are real files, so a missing one stays a 404.
Route::view('/{any?}', 'app')->where('any', '^(?!data/|build/).*$');
