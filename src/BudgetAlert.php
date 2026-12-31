<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Money;
use Pollora\Adi\Infrastructure\WordPress\WpdbBudgetLedger;

/**
 * E-mails the administrator when a budget is nearly spent. adi fires the hook once
 * per budget and per month, so one message is sent for each.
 */
final class BudgetAlert
{
    public const string FILTER = 'adi_trainer/budget_alert/recipients';

    public function register(): void
    {
        add_action(WpdbBudgetLedger::ALERT_HOOK, $this->send(...), 10, 4);
    }

    /**
     * @param  string  $scope  `site`, `agent` or `delegated`.
     */
    private function send(string $scope, ?string $agentId, Money $spent, Money $cap): void
    {
        /**
         * Who is told that a budget is nearly spent: the site administrator by default.
         * An empty list sends nothing.
         *
         * @param  list<string>  $recipients  E-mail addresses.
         * @param  string  $scope  `site`, `agent` or `delegated`.
         * @param  string|null  $agentId  The agent, for the scope `agent`.
         */
        $recipients = array_filter((array) apply_filters(self::FILTER, [(string) get_option('admin_email')], $scope, $agentId));

        if ($recipients === []) {
            return;
        }

        $budget = match ($scope) {
            'agent' => sprintf(
                /* translators: %s: an agent id. */
                __('the monthly budget of the agent %s', 'adi-trainer'),
                (string) $agentId,
            ),
            'delegated' => __('the monthly budget for the work asked by outside assistants', 'adi-trainer'),
            default => __('the monthly budget of the site', 'adi-trainer'),
        };

        wp_mail(
            array_values(array_map(strval(...), $recipients)),
            sprintf(
                /* translators: %s: the name of the site. */
                __('[%s] A budget of your AI agents is nearly spent', 'adi-trainer'),
                wp_specialchars_decode((string) get_option('blogname'), ENT_QUOTES),
            ),
            sprintf(
                /* translators: 1: which budget, 2: amount spent, 3: the budget, 4: a URL. */
                __("%2\$s of %3\$s has been spent this month on %1\$s. Once it is reached, the work it covers stops until next month, unless an agent is set to warn only or to move to a cheaper model.\n\nBudgets: %4\$s", 'adi-trainer'),
                $budget,
                $this->amount($spent),
                $this->amount($cap),
                admin_url('admin.php?page=adi-trainer-budgets'),
            ),
        );
    }

    private function amount(Money $money): string
    {
        return number_format_i18n($money->micros / 1_000_000, 2);
    }
}
