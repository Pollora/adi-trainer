<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Exception\InvalidRoutingException;
use Pollora\Adi\Domain\Model\ModelRef;
use Pollora\Adi\Domain\Money;
use Pollora\Adi\Domain\Run\Retention;
use Pollora\Adi\Infrastructure\Pricing\ConfiguredPricingSource;
use Pollora\Adi\Infrastructure\Routing\ConfiguredModelRouter;
use Throwable;

/**
 * What a site sets by filter, read when it is needed so that a theme can set it.
 * No model is named here: a site without any runs no agent.
 */
final class Configuration
{
    /**
     * The models of each tier, as `provider/model`, the preferred one first, and the
     * providers each data sensitivity may reach. Personal data goes nowhere until
     * providers are listed for it. A setting adi refuses is logged and no model is
     * used: a run then ends with its reason rather than staying queued.
     */
    public function router(): ConfiguredModelRouter
    {
        /** @var array<string, list<string>> $tiers */
        $tiers = (array) apply_filters('pollora/adi_trainer/model_tiers', []);
        /** @var array<string, list<string>> $providers */
        $providers = (array) apply_filters('pollora/adi_trainer/providers_by_sensitivity', []);

        // A filter may hand anything: what is not a name is no model.
        $tiers = array_map(static fn (mixed $models): array => array_values(array_filter((array) $models, is_string(...))), $tiers);

        try {
            return new ConfiguredModelRouter($tiers, $providers);
        } catch (InvalidRoutingException $error) {
            error_log('adi-trainer: the model settings are refused: '.$error->getMessage());

            return new ConfiguredModelRouter([]);
        }
    }

    /**
     * Prices per million tokens, by `provider/model`. A model with no price is not
     * called, and neither is one whose price cannot be read.
     */
    public function prices(): ConfiguredPricingSource
    {
        /** @var array<string, array{input: int|float|string, output: int|float|string, cached_input?: int|float|string}> $prices */
        $prices = (array) apply_filters('pollora/adi_trainer/model_prices', []);

        return new ConfiguredPricingSource(array_filter($prices, $this->readable(...), ARRAY_FILTER_USE_BOTH));
    }

    /**
     * What all agents together may spend in a month; null when there is no cap. A cap
     * that cannot be read is logged and taken as zero: nothing is then spent.
     */
    public function siteBudget(): ?Money
    {
        $budget = apply_filters('pollora/adi_trainer/site_budget', null);

        if ($budget === null) {
            return null;
        }

        try {
            return Money::of($budget);
        } catch (Throwable $error) {
            error_log(sprintf('adi-trainer: the site budget cannot be read (%s)', $error::class));

            return Money::zero();
        }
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

    private function readable(mixed $price, string $name): bool
    {
        if (! is_array($price) || ! isset($price['input'], $price['output'])) {
            error_log(sprintf('adi-trainer: the price of "%s" needs an input and an output', $name));

            return false;
        }

        try {
            [$provider, $model] = explode('/', $name, 2) + [1 => ''];
            (new ConfiguredPricingSource([$name => $price]))->priceOf(new ModelRef($provider, $model));

            return true;
        } catch (Throwable $error) {
            error_log(sprintf('adi-trainer: the price of "%s" cannot be read (%s)', $name, $error::class));

            return false;
        }
    }
}
