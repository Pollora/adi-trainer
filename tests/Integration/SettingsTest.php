<?php

declare(strict_types=1);

use Pollora\Adi\Adi;
use Pollora\Adi\Domain\Agent\AdminField;
use Pollora\Adi\Domain\Agent\Trigger;
use Pollora\Adi\Domain\Run\RunStatus;
use Pollora\AdiTrainer\Configuration;
use Pollora\AdiTrainer\Runtime;

it('ends a run with a reason when a setting cannot be read', function (array $tiers, array $prices): void {
    global $wpdb;

    add_filter('pollora/adi_trainer/model_tiers', $setTiers = static fn (): array => $tiers);
    add_filter('pollora/adi_trainer/model_prices', $setPrices = static fn (): array => $prices);
    $name = 'it-'.bin2hex(random_bytes(6));
    Adi::agent($name)->instructions('Say hello.');
    $runtime = new Runtime($wpdb);
    $run = $runtime->start()->start($name, Trigger::manual());

    try {
        $runtime->execute()->execute($run->id);
    } finally {
        remove_filter('pollora/adi_trainer/model_tiers', $setTiers);
        remove_filter('pollora/adi_trainer/model_prices', $setPrices);
    }

    $ended = $runtime->runs()->find($run->id);

    expect($ended?->status)->toBe(RunStatus::Failed)
        ->and($ended?->reason)->not->toBeEmpty();
})->with([
    'an unknown tier' => [['standrad' => ['anthropic/x']], []],
    'a model with no provider' => [['standard' => ['x']], []],
    'a model that is not a name' => [['standard' => [null]], []],
    'a price with no input' => [['standard' => ['anthropic/x']], ['anthropic/x' => ['output' => 1]]],
    'a price that is not a number' => [['standard' => ['anthropic/x']], ['anthropic/x' => ['input' => 'free', 'output' => 1]]],
]);

it('spends nothing on a site budget it cannot read', function (): void {
    add_filter('pollora/adi_trainer/site_budget', $set = static fn (): string => 'plenty');

    try {
        expect((new Configuration)->siteBudget()?->micros)->toBe(0);
    } finally {
        remove_filter('pollora/adi_trainer/site_budget', $set);
    }
});

it('applies to declared agents what the admin changed', function (): void {
    global $wpdb;

    $id = 'it-'.bin2hex(random_bytes(6));
    Adi::agent($id)->instructions('Write.')->adminEditable(AdminField::Enabled);
    $runtime = new Runtime($wpdb);
    $runtime->changeSettings()->change($id, ['enabled' => false], 1);

    try {
        expect($runtime->agents()->get($id)->enabled)->toBeFalse();
    } finally {
        $runtime->changeSettings()->change($id, ['enabled' => null], 1);
    }
});
