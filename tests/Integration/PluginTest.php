<?php

declare(strict_types=1);

use Pollora\Adi\Adi;
use Pollora\Adi\Domain\Agent\Trigger;
use Pollora\Adi\Domain\Run\RunStatus;
use Pollora\Adi\Infrastructure\WordPress\RunScheduler;
use Pollora\AdiTrainer\Plugin;
use Pollora\AdiTrainer\Runtime;

/** A user of the role, created for the test that asks for it. */
function userWithRole(string $role): int
{
    return (int) wp_insert_user(['user_login' => $role.'-'.bin2hex(random_bytes(6)), 'user_pass' => wp_generate_password(), 'role' => $role]);
}

function restStatus(string $method, string $route, int $userId): int
{
    wp_set_current_user($userId);

    return rest_do_request(new WP_REST_Request($method, $route))->get_status();
}

it('serves the API of adi to whoever holds the right, and to nobody else', function (): void {
    expect(restStatus('GET', '/adi/v1/agents', userWithRole('administrator')))->toBe(200)
        ->and(restStatus('GET', '/adi/v1/agents', userWithRole('subscriber')))->toBe(403)
        ->and(restStatus('GET', '/adi/v1/agents', 0))->toBe(401);
});

it('plans the sweep and the purge', function (): void {
    do_action('init');

    expect(wp_next_scheduled(RunScheduler::SWEEP_HOOK))->not->toBeFalse()
        ->and(wp_next_scheduled(RunScheduler::PURGE_HOOK))->not->toBeFalse();
});

it('fails a run with its reason while the site has chosen no model', function (): void {
    global $wpdb;

    $name = 'it-'.bin2hex(random_bytes(6));
    Adi::agent($name)->instructions('Say hello.');
    $runtime = new Runtime($wpdb);
    $run = $runtime->start()->start($name, Trigger::manual());

    $runtime->execute()->execute($run->id);
    $ended = $runtime->runs()->find($run->id);

    expect($ended?->status)->toBe(RunStatus::Failed)
        ->and($ended?->reason)->toContain('model');
});

it('leaves nothing planned once deactivated', function (): void {
    Plugin::deactivate();

    expect(wp_next_scheduled(RunScheduler::SWEEP_HOOK))->toBeFalse()
        ->and(wp_next_scheduled(RunScheduler::PURGE_HOOK))->toBeFalse();
});
