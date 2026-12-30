<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Run\Retention;
use Pollora\Adi\Infrastructure\Pricing\ConfiguredPricingSource;
use Pollora\Adi\Infrastructure\Routing\ConfiguredModelRouter;

/**
 * What a site sets by filter, read when it is needed so that a theme can set it.
 * No model is named here: a site without any runs no agent.
 */
final class Configuration
{
    /**
     * The models of each tier, as `provider/model`, the preferred one first, and the
     * providers each data sensitivity may reach. Personal data goes nowhere until
     * providers are listed for it.
     */
    public function router(): ConfiguredModelRouter
    {
        /** @var array<string, list<string>> $tiers */
        $tiers = (array) apply_filters('pollora/adi_trainer/model_tiers', []);
        /** @var array<string, list<string>> $providers */
        $providers = (array) apply_filters('pollora/adi_trainer/providers_by_sensitivity', []);

        return new ConfiguredModelRouter($tiers, $providers);
    }

    /**
     * Prices per million tokens, by `provider/model`. A model with no price is not called.
     */
    public function prices(): ConfiguredPricingSource
    {
        /** @var array<string, array{input: int|float|string, output: int|float|string, cachedInput?: int|float|string}> $prices */
        $prices = (array) apply_filters('pollora/adi_trainer/model_prices', []);

        return new ConfiguredPricingSource($prices);
    }

    /**
     * How long what a run held is kept.
     */
    public function retention(): Retention
    {
        $retention = apply_filters('pollora/adi_trainer/retention', new Retention);

        return $retention instanceof Retention ? $retention : new Retention;
    }

    /**
     * Whether whoever asked for a run is refused the right to approve it.
     */
    public function fourEyes(): bool
    {
        return (bool) apply_filters('pollora/adi_trainer/four_eyes', false);
    }
}
