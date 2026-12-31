<?php

declare(strict_types=1);
use Pollora\Adi\Domain\Model\ModelPrice;
use Pollora\Adi\Domain\Money;
use Pollora\AdiTrainer\Runtime;
use Pollora\AdiTrainer\Setup;

require_once __DIR__.'/users.php';

it('asks for the right to view on its page', function (string $role, bool $allowed): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/plugin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole($role));
    do_action('admin_menu');

    // WordPress lists every page, and shows one only to who holds what its entry asks.
    $entry = array_column($menu, null, 2)['adi-trainer'];

    expect($entry[1])->toBe('adi_view')->and(current_user_can($entry[1]))->toBe($allowed);
})->with([['administrator', true], ['subscriber', false]]);

it('gives each screen its own page', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/plugin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');

    expect(array_column($submenu['adi-trainer'], 1, 2))->toMatchArray(['adi-trainer' => 'adi_view', 'adi-trainer-agents' => 'adi_view', 'adi-trainer-task' => 'adi_run_tasks', 'adi-trainer-approvals' => 'adi_approve', 'adi-trainer-journal' => 'adi_view']);
});

it('loads its application on its page only', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/admin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');
    // Core listens to the same action and reads the screen.
    set_current_screen('index');

    do_action('admin_enqueue_scripts', 'index.php');
    expect(wp_script_is('adi-trainer'))->toBeFalse();

    do_action('admin_enqueue_scripts', 'toplevel_page_adi-trainer');
    // The build is not there in every job: the page then says so, and loads nothing.
    expect(wp_script_is('adi-trainer'))->toBe(is_file(dirname(__DIR__, 2).'/build/index.asset.php'));
});

it('draws diagrams on the missions page only', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/admin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');
    set_current_screen('index');

    expect(array_column($submenu['adi-trainer'], 1, 2))->toMatchArray(['adi-trainer-missions' => 'adi_view']);

    do_action('admin_enqueue_scripts', 'toplevel_page_adi-trainer');
    expect(wp_script_is('adi-trainer-diagram'))->toBeFalse();

    do_action('admin_enqueue_scripts', get_plugin_page_hookname('adi-trainer-missions', 'adi-trainer'));
    expect(wp_script_is('adi-trainer-diagram'))->toBe(is_file(dirname(__DIR__, 2).'/build/index.asset.php'));
});

it('keeps the budgets page to who manages budgets', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/plugin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');

    expect(array_column($submenu['adi-trainer'], 1, 2)['adi-trainer-budgets'])->toBe('adi_manage_budgets');
});

it('charges runs with what the admin saved for the budgets', function (): void {
    global $wpdb;

    $runtime = new Runtime($wpdb);
    delete_option('adi_budget_settings');
    add_filter('pollora/adi_trainer/model_tiers', $tiers = static fn (): array => ['standard' => ['it/model']]);

    expect((new Setup($runtime))->state()['unpriced'])->toBe(['it/model']);

    $runtime->changeBudgets()->change([
        'site_monthly' => Money::of(7),
        'prices' => ['it/model' => new ModelPrice(Money::of(1), Money::of(2))],
    ], 1);

    expect($runtime->budgets()->siteCap()?->micros)->toBe(7_000_000)
        ->and((new Setup($runtime))->state()['unpriced'])->toBe([]);

    delete_option('adi_budget_settings');
    remove_filter('pollora/adi_trainer/model_tiers', $tiers);
});

it('routes by the models saved for the site, a filter winning', function (): void {
    global $wpdb;

    $runtime = new Runtime($wpdb);
    delete_option('adi_site_settings');

    expect($runtime->models())->toBe([]);

    $runtime->changeSiteSettings()->change(['tiers' => ['standard' => ['it/saved']]], 1);

    expect($runtime->models())->toBe(['it/saved']);

    add_filter('pollora/adi_trainer/model_tiers', $tiers = static fn (): array => ['standard' => ['it/code']]);

    expect($runtime->models())->toBe(['it/code']);

    remove_filter('pollora/adi_trainer/model_tiers', $tiers);
    delete_option('adi_site_settings');
});

it('erases nothing and shows no content while the settings cannot be read', function (): void {
    global $wpdb;

    $runtime = new Runtime($wpdb);
    update_option('adi_site_settings', '{broken', false);

    expect($runtime->redacted())->toBeTrue()
        ->and($runtime->models())->toBe([])
        ->and((new ReflectionProperty($runtime->purge(), 'retention'))->getValue($runtime->purge())->days)->toBe(36500);

    delete_option('adi_site_settings');

    expect((new ReflectionProperty($runtime->purge(), 'retention'))->getValue($runtime->purge())->days)->toBe(30);
});

it('creates an agent from the admin with the rights of what it was given', function (): void {
    global $wp_rest_server;

    $previous = get_current_user_id();
    $wp_rest_server = null;
    rest_get_server();
    wp_set_current_user(userWithRole('administrator'));

    $routes = array_keys(rest_get_server()->get_routes());

    expect($routes)->toContain('/adi/v1/authoring', '/adi/v1/authoring/agents')
        ->and(rest_do_request(new WP_REST_Request('GET', '/adi/v1/authoring'))->get_data())->toHaveKeys(['allowed', 'abilities', 'shadowed']);

    wp_set_current_user($previous);
});

it('gives the evaluations page to who may view', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/plugin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');

    expect(array_column($submenu['adi-trainer'], 1, 2)['adi-trainer-evaluations'])->toBe('adi_view');
});

it('answers what the evaluations page reads, to who may view', function (string $route): void {
    wp_set_current_user(userWithRole('subscriber'));
    expect(rest_do_request(new WP_REST_Request('GET', $route))->get_status())->toBe(403);

    wp_set_current_user(userWithRole('administrator'));
    expect(rest_do_request(new WP_REST_Request('GET', $route))->get_status())->toBe(200);
})->with(['/adi/v1/insights', '/adi/v1/evaluations']);

it('gives the usage page to who may view, and its route a file to who may', function (): void {
    global $menu, $submenu;

    require_once ABSPATH.'wp-admin/includes/plugin.php';
    [$menu, $submenu] = [[], []];
    wp_set_current_user(userWithRole('administrator'));
    do_action('admin_menu');
    $csv = new WP_REST_Request('GET', '/adi/v1/usage');
    $csv->set_query_params(['format' => 'csv']);

    expect(array_column($submenu['adi-trainer'], 1, 2)['adi-trainer-usage'])->toBe('adi_view')
        ->and(rest_do_request($csv)->get_data())->toStartWith('month,agent,');

    wp_set_current_user(userWithRole('subscriber'));

    expect(rest_do_request($csv)->get_status())->toBe(403);
});
