<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Adi;
use Pollora\Adi\AgentRegistry;
use Pollora\Adi\Application\ApplyChangeset;
use Pollora\Adi\Application\CancelRun;
use Pollora\Adi\Application\ChangeBudgets;
use Pollora\Adi\Application\ChangeSettings;
use Pollora\Adi\Application\DecideApproval;
use Pollora\Adi\Application\EffectiveBudgets;
use Pollora\Adi\Application\EstimateTask;
use Pollora\Adi\Application\ExecuteRun;
use Pollora\Adi\Application\ObservedRunJournal;
use Pollora\Adi\Application\PreviewEdit;
use Pollora\Adi\Application\PurgeRuns;
use Pollora\Adi\Application\RedactedRunJournal;
use Pollora\Adi\Application\SettleRun;
use Pollora\Adi\Application\StartRun;
use Pollora\Adi\Application\SweepRuns;
use Pollora\Adi\Application\UndoRun;
use Pollora\Adi\Domain\Port\RunJournal;
use Pollora\Adi\Infrastructure\WordPress\AbilityToolGateway;
use Pollora\Adi\Infrastructure\WordPress\AgentAccount;
use Pollora\Adi\Infrastructure\WordPress\AiClientModelGateway;
use Pollora\Adi\Infrastructure\WordPress\HookObserver;
use Pollora\Adi\Infrastructure\WordPress\WordPressDispatcher;
use Pollora\Adi\Infrastructure\WordPress\WpChangeReversal;
use Pollora\Adi\Infrastructure\WordPress\WpdbApprovalStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbBudgetLedger;
use Pollora\Adi\Infrastructure\WordPress\WpdbBudgetSettingsStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbChangesetStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbConversationStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbKillSwitch;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunContent;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunJournal;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbSettingsStore;
use wpdb;

/**
 * The use cases of adi on the tables of the site. Each is built when asked for, so
 * that a request that needs none reads no setting.
 */
final readonly class Runtime
{
    public function __construct(
        private wpdb $database,
        private Configuration $configuration = new Configuration,
    ) {}

    public function agents(): AgentRegistry
    {
        return Adi::agents();
    }

    public function runs(): WpdbRunStore
    {
        return new WpdbRunStore($this->database);
    }

    public function approvals(): WpdbApprovalStore
    {
        return new WpdbApprovalStore($this->database);
    }

    public function changesets(): WpdbChangesetStore
    {
        return new WpdbChangesetStore($this->database);
    }

    /**
     * Every fact is stored, then announced on `pollora/adi/<type>`.
     */
    public function journal(): RunJournal
    {
        return new RedactedRunJournal(
            new ObservedRunJournal(new WpdbRunJournal($this->database), new HookObserver),
            $this->configuration->retention(),
        );
    }

    public function start(): StartRun
    {
        return new StartRun($this->agents(), $this->runs(), new WordPressDispatcher, new WpdbKillSwitch($this->database));
    }

    public function execute(): ExecuteRun
    {
        return new ExecuteRun(
            $this->agents(),
            $this->runs(),
            $this->journal(),
            $this->conversations(),
            $this->configuration->router(),
            new AiClientModelGateway,
            $this->tools(),
            $this->budgets(),
            $this->effectiveBudgets(),
            new WpdbKillSwitch($this->database),
            $this->approvals(),
        );
    }

    public function sweep(): SweepRuns
    {
        return new SweepRuns($this->agents(), $this->runs(), $this->journal(), new WordPressDispatcher, $this->settlement());
    }

    public function purge(): PurgeRuns
    {
        return new PurgeRuns(new WpdbRunContent($this->database), $this->configuration->retention());
    }

    public function decide(): DecideApproval
    {
        return new DecideApproval($this->runs(), $this->journal(), $this->approvals(), new AgentAccount, $this->settlement(), fourEyes: $this->configuration->fourEyes(), review: $this->tools());
    }

    public function apply(): ApplyChangeset
    {
        return new ApplyChangeset(
            $this->agents(),
            $this->runs(),
            $this->journal(),
            $this->changesets(),
            $this->tools(),
            new AgentAccount,
            new WpdbKillSwitch($this->database),
            $this->configuration->retention(),
            fourEyes: $this->configuration->fourEyes(),
        );
    }

    public function undo(): UndoRun
    {
        return new UndoRun($this->runs(), $this->journal(), $this->changesets(), new WpChangeReversal, new AgentAccount);
    }

    public function budgets(): WpdbBudgetLedger
    {
        return new WpdbBudgetLedger($this->database, $this->effectiveBudgets()->siteCap());
    }

    /**
     * The caps and prices that apply: the filters of the site, then what the admin saved.
     */
    public function effectiveBudgets(): EffectiveBudgets
    {
        return new EffectiveBudgets($this->budgetSettings(), $this->configuration->prices(), $this->configuration->siteBudget());
    }

    public function changeBudgets(): ChangeBudgets
    {
        return new ChangeBudgets($this->effectiveBudgets(), $this->budgetSettings());
    }

    /**
     * @return list<string> The models the site routes to.
     */
    public function models(): array
    {
        return $this->configuration->router()->models();
    }

    public function killSwitch(): WpdbKillSwitch
    {
        return new WpdbKillSwitch($this->database);
    }

    public function estimate(): EstimateTask
    {
        return new EstimateTask($this->agents(), $this->configuration->router(), $this->effectiveBudgets(), $this->tools(), $this->runs());
    }

    public function fourEyes(): bool
    {
        return $this->configuration->fourEyes();
    }

    public function conversations(): WpdbConversationStore
    {
        return new WpdbConversationStore($this->database);
    }

    public function preview(): AbilityToolGateway
    {
        return $this->tools();
    }

    public function settings(): WpdbSettingsStore
    {
        return new WpdbSettingsStore($this->database);
    }

    public function changeSettings(): ChangeSettings
    {
        return new ChangeSettings($this->agents(), $this->settings());
    }

    public function previewEdit(): PreviewEdit
    {
        return new PreviewEdit($this->approvals(), $this->runs(), $this->tools(), $this->tools());
    }

    public function cancel(): CancelRun
    {
        return new CancelRun($this->runs(), $this->journal(), new AgentAccount);
    }

    /**
     * What a site that redacts never shows.
     */
    public function redacted(): bool
    {
        return $this->configuration->retention()->redacted;
    }

    private function budgetSettings(): WpdbBudgetSettingsStore
    {
        return new WpdbBudgetSettingsStore($this->database);
    }

    private function settlement(): SettleRun
    {
        return new SettleRun($this->runs(), $this->journal(), $this->approvals(), new WordPressDispatcher);
    }

    private function tools(): AbilityToolGateway
    {
        return new AbilityToolGateway($this->agents(), changesets: $this->changesets());
    }
}
