<?php

namespace Tests\Feature;

use Tests\TestCase;

class ShellRouteTest extends TestCase
{
    public function test_every_page_path_serves_the_app_shell(): void
    {
        foreach (['/', '/items', '/items/260', '/monsters/1', '/quests/8', '/no/such/page'] as $path) {
            $this->get($path)->assertOk()->assertSee('<div id="app"></div>', false);
        }
    }

    public function test_missing_data_and_build_files_are_not_answered_with_html(): void
    {
        $this->get('/data/missing.json')->assertNotFound();
        $this->get('/build/missing.js')->assertNotFound();
    }
}
