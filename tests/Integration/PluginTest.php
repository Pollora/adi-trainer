<?php

declare(strict_types=1);

use Pollora\Adi\Adi;
use Pollora\Adi\Domain\Agent\Trigger;
use Pollora\Adi\Domain\Money;
use Pollora\Adi\Domain\Run\RunStatus;
use Pollora\Adi\Infrastructure\WordPress\RunScheduler;
use Pollora\AdiTrainer\Plugin;
use Pollora\AdiTrainer\Runtime;

require_once __DIR__.'/users.php';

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

it('carries a mission to the end of its first step', function (): void {
    global $wpdb;

    $name = 'it-'.bin2hex(random_bytes(6));
    Adi::agent($name)->instructions('Say hello.');
    Adi::mission($name)->step('greet', $name)->checkpoint('review', 'Go on?', ['greet']);
    wp_set_current_user(userWithRole('administrator'));

    $started = rest_do_request(new WP_REST_Request('POST', '/adi/v1/missions/'.$name.'/start'));
    $id = $started->get_data()['id'];
    $runtime = new Runtime($wpdb);
    $runtime->missionWorkflow()->drive($id);
    $mission = $runtime->missionStore()->find($id);
    // No model is chosen on this site: the run fails, and so does its mission.
    $runtime->execute()->execute((string) $mission?->steps['greet']->runId);
    $runtime->missionWorkflow()->drive($id);

    $seen = rest_do_request(new WP_REST_Request('GET', '/adi/v1/mission-runs/'.$id))->get_data();

    expect($started->get_status())->toBe(201)
        ->and($seen['status'])->toBe('failed')
        ->and($seen['steps'][0]['run']['status'])->toBe('failed')
        ->and($seen['reason'])->toContain('model')
        ->and($seen['diagram'])->toStartWith('graph TD')
        ->and($runtime->missionStore()->find($id)?->closed)->toBeTrue();
});

it('leaves nothing planned once deactivated', function (): void {
    Plugin::deactivate();

    expect(wp_next_scheduled(RunScheduler::SWEEP_HOOK))->toBeFalse()
        ->and(wp_next_scheduled(RunScheduler::PURGE_HOOK))->toBeFalse();
});

it('offers its abilities to assistants and holds their budget', function (): void {
    wp_set_current_user(userWithRole('administrator'));
    $request = new WP_REST_Request('POST', '/adi/v1/budgets');
    $request->set_body_params(['delegated_monthly_micros' => 2000000]);

    expect(array_keys(wp_get_abilities()))->toContain('adi/list-agents', 'adi/run-agent', 'adi/start-mission', 'adi/get-run', 'adi/cancel-run')
        ->and(rest_do_request($request)->get_data()['delegated']['cap_micros'])->toBe(2000000);

    $request->set_body_params(['delegated_monthly_micros' => null]);
    rest_do_request($request);
});

it('e-mails the administrator once a budget is nearly spent', function (): void {
    $sent = [];
    $catch = static function ($return, array $mail) use (&$sent): bool {
        $sent[] = $mail;

        return true;
    };
    add_filter('pre_wp_mail', $catch, 10, 2);

    do_action('adi/budget/alert', 'agent', 'writer', Money::micros(8_000_000), Money::micros(10_000_000));
    remove_filter('pre_wp_mail', $catch, 10);

    expect($sent)->toHaveCount(1)
        ->and($sent[0]['to'])->toBe([get_option('admin_email')])
        ->and($sent[0]['message'])->toContain('8.00 of 10.00', 'writer', 'page=adi-trainer-budgets');
});
