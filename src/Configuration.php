<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Model\ModelRef;
use Pollora\Adi\Domain\Money;
use Pollora\Adi\Domain\Run\Retention;
use Pollora\Adi\Infrastructure\Pricing\ConfiguredPricingSource;
use Throwable;

/**
 * What a site sets by filter, read when it is needed so that a theme can set it.
 * No model is named here: a site without any, here or in the admin, runs no agent.
 */
final class Configuration
{
    /**
     * The models of each tier a filter names, as `provider/model`, the preferred one
     * first. A tier left out is chosen from the admin.
     *
     * @return array<string, list<string>>
     */
    public function codeTiers(): array
    {
        return array_filter($this->lists('pollora/adi_trainer/model_tiers'));
    }

    /**
     * The providers each data sensitivity may reach, where a filter says it: an empty
     * list is none. A sensitivity left out is chosen from the admin.
     *
     * @return array<string, list<string>>
     */
    public function codeProviders(): array
    {
        return $this->lists('pollora/adi_trainer/providers_by_sensitivity');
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
     * How long what a run held is kept, when a filter says it; null lets the admin choose.
     */
    public function codeRetention(): ?Retention
    {
        if (! has_filter('pollora/adi_trainer/retention')) {
            return null;
        }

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

    /**
     * A filter may hand anything: what is not a name is left out.
     *
     * @return array<string, list<string>>
     */
    private function lists(string $filter): array
    {
        $lists = [];

        foreach ((array) apply_filters($filter, []) as $key => $names) {
            $lists[(string) $key] = array_values(array_filter((array) $names, is_string(...)));
        }

        return $lists;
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
