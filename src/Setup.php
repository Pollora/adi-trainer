<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Model\ModelPrice;
use Pollora\Adi\Domain\Model\ModelRef;
use Pollora\Adi\Infrastructure\WordPress\AiClientModelGateway;

/**
 * What a site still lacks before its agents can work, for the guide of the dashboard.
 */
final readonly class Setup
{
    private const string CONNECTED = 'adi_trainer_provider_connected';

    public function __construct(private Runtime $runtime) {}

    /**
     * @return array{connected: bool, models: list<string>, unpriced: list<string>}
     */
    public function state(): array
    {
        $models = $this->runtime->models();
        $budgets = $this->runtime->effectiveBudgets();

        return [
            'connected' => $this->connected(),
            'models' => $models,
            'unpriced' => array_values(array_filter($models, static function (string $name) use ($budgets): bool {
                [$provider, $model] = explode('/', $name, 2) + [1 => ''];

                return ! $budgets->priceOf(new ModelRef($provider, $model)) instanceof ModelPrice;
            })),
        ];
    }

    /** Where an AI provider is connected, for who may do it. */
    public function connectorsUrl(): ?string
    {
        return current_user_can('manage_options') && is_file(ABSPATH.'wp-admin/options-connectors.php') ? admin_url('options-connectors.php') : null;
    }

    /** The share of a budget from which the screens say it is nearly spent. */
    public function alertPercent(): int
    {
        return $this->runtime->effectiveBudgets()->alertPercent();
    }

    /**
     * Whether any AI provider answers. Asking may call the provider, so the answer
     * is kept a while; briefly when it is no, so that the guide follows a new key.
     */
    private function connected(): bool
    {
        $kept = get_transient(self::CONNECTED);

        if ($kept === 'yes' || $kept === 'no') {
            return $kept === 'yes';
        }

        $connected = (new AiClientModelGateway)->hasConfiguredProvider();

        set_transient(self::CONNECTED, $connected ? 'yes' : 'no', $connected ? HOUR_IN_SECONDS : 30);

        return $connected;
    }
}
