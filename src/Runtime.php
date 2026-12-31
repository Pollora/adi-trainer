<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Adi;
use Pollora\Adi\AgentRegistry;
use Pollora\Adi\Application\AdvanceMission;
use Pollora\Adi\Application\ApplyChangeset;
use Pollora\Adi\Application\AuthorAgents;
use Pollora\Adi\Application\CancelMissionRuns;
use Pollora\Adi\Application\CancelRun;
use Pollora\Adi\Application\ChangeBudgets;
use Pollora\Adi\Application\ChangeSettings;
use Pollora\Adi\Application\ChangeSiteSettings;
use Pollora\Adi\Application\DecideApproval;
use Pollora\Adi\Application\DecideMission;
use Pollora\Adi\Application\EffectiveBudgets;
use Pollora\Adi\Application\EffectiveSettings;
use Pollora\Adi\Application\EstimateTask;
use Pollora\Adi\Application\EvaluateAgent;
use Pollora\Adi\Application\ExecuteRun;
use Pollora\Adi\Application\ObservedRunJournal;
use Pollora\Adi\Application\PreviewEdit;
use Pollora\Adi\Application\PurgeRuns;
use Pollora\Adi\Application\RedactedRunJournal;
use Pollora\Adi\Application\SettleRun;
use Pollora\Adi\Application\StartMission;
use Pollora\Adi\Application\StartRun;
use Pollora\Adi\Application\StopAgents;
use Pollora\Adi\Application\SweepRuns;
use Pollora\Adi\Application\UndoMission;
use Pollora\Adi\Application\UndoRun;
use Pollora\Adi\Domain\Model\ModelRef;
use Pollora\Adi\Domain\Port\RunJournal;
use Pollora\Adi\Domain\Run\Retention;
use Pollora\Adi\Domain\Tool\LinkPolicy;
use Pollora\Adi\Infrastructure\Evaluation\NeuronAnswerChecker;
use Pollora\Adi\Infrastructure\Evaluation\NoDispatch;
use Pollora\Adi\Infrastructure\Missions\MissionWorkflow;
use Pollora\Adi\Infrastructure\Missions\WordPressMissionWaker;
use Pollora\Adi\Infrastructure\Missions\WpdbWorkflowPersistence;
use Pollora\Adi\Infrastructure\Routing\ConfiguredModelRouter;
use Pollora\Adi\Infrastructure\Routing\SettingsModelRouter;
use Pollora\Adi\Infrastructure\WordPress\AbilityToolGateway;
use Pollora\Adi\Infrastructure\WordPress\AdminAuthoring;
use Pollora\Adi\Infrastructure\WordPress\AgentAccount;
use Pollora\Adi\Infrastructure\WordPress\AiClientModelGateway;
use Pollora\Adi\Infrastructure\WordPress\HookObserver;
use Pollora\Adi\Infrastructure\WordPress\WordPressDispatcher;
use Pollora\Adi\Infrastructure\WordPress\WpAbilityCatalog;
use Pollora\Adi\Infrastructure\WordPress\WpAgentRights;
use Pollora\Adi\Infrastructure\WordPress\WpChangeReversal;
use Pollora\Adi\Infrastructure\WordPress\WpdbApprovalStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbAuthoredAgentStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbBudgetLedger;
use Pollora\Adi\Infrastructure\WordPress\WpdbBudgetSettingsStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbCallRate;
use Pollora\Adi\Infrastructure\WordPress\WpdbChangesetStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbConversationStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbEvaluationStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbKillSwitch;
use Pollora\Adi\Infrastructure\WordPress\WpdbMissionStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunContent;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunJournal;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbSettingsStore;
use Pollora\Adi\Infrastructure\WordPress\WpdbSiteSettingsStore;
use Pollora\Adi\MissionRegistry;
use wpdb;

/**
 * The use cases of adi on the tables of the site. Each is built when asked for, so
 * that a request that needs none reads no setting.
 */
final readonly class Runtime
{
    private const string PROVIDERS = 'adi_trainer_providers';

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
            $this->effectiveSettings()->retention(),
        );
    }

    public function start(): StartRun
    {
        return new StartRun($this->agents(), $this->runs(), new WordPressDispatcher, new WpdbKillSwitch($this->database));
    }

    /**
     * @param  ModelRef|null  $model  Carry the run on this model only, to measure it.
     */
    public function execute(?ModelRef $model = null): ExecuteRun
    {
        return new ExecuteRun(
            $this->agents(),
            $this->runs(),
            $this->journal(),
            $this->conversations(),
            $model instanceof ModelRef ? ConfiguredModelRouter::only($model, $this->effectiveSettings()->providers()) : $this->router(),
            new AiClientModelGateway,
            $this->tools(),
            $this->budgets(),
            $this->effectiveBudgets(),
            new WpdbKillSwitch($this->database),
            $this->approvals(),
            links: $this->linkPolicy(),
            rate: new WpdbCallRate($this->database),
        );
    }

    /**
     * Where agents may link to: the site itself, and the domains saved in the settings.
     */
    public function linkPolicy(): LinkPolicy
    {
        $site = wp_parse_url(home_url(), PHP_URL_HOST);

        return new LinkPolicy([...(is_string($site) ? [$site] : []), ...$this->effectiveSettings()->linkDomains()]);
    }

    public function evaluationStore(): WpdbEvaluationStore
    {
        return new WpdbEvaluationStore($this->database);
    }

    public function evaluate(): EvaluateAgent
    {
        return new EvaluateAgent(
            $this->agents(),
            new StartRun($this->agents(), $this->runs(), new NoDispatch, new WpdbKillSwitch($this->database)),
            $this->execute(...),
            $this->runs(),
            $this->conversations(),
            $this->changesets(),
            new NeuronAnswerChecker,
            $this->evaluationStore(),
        );
    }

    public function sweep(): SweepRuns
    {
        return new SweepRuns($this->agents(), $this->runs(), $this->journal(), new WordPressDispatcher, $this->settlement());
    }

    public function purge(): PurgeRuns
    {
        return new PurgeRuns(new WpdbRunContent($this->database), $this->retentionToPurge());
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
            $this->effectiveSettings()->retention(),
            fourEyes: $this->configuration->fourEyes(),
        );
    }

    public function undo(): UndoRun
    {
        return new UndoRun($this->runs(), $this->journal(), $this->changesets(), new WpChangeReversal, new AgentAccount);
    }

    public function budgets(): WpdbBudgetLedger
    {
        $budgets = $this->effectiveBudgets();

        return new WpdbBudgetLedger($this->database, $budgets->siteCap(), delegatedMonthly: $budgets->delegatedCap(), alertPercent: $budgets->alertPercent());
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
        return $this->router()->models();
    }

    /**
     * The models, providers and retention that apply: the filters of the site, then
     * what the admin saved.
     */
    public function effectiveSettings(): EffectiveSettings
    {
        return new EffectiveSettings(
            new WpdbSiteSettingsStore($this->database),
            $this->configuration->codeTiers(),
            $this->configuration->codeProviders(),
            $this->configuration->codeRetention(),
        );
    }

    public function changeSiteSettings(): ChangeSiteSettings
    {
        return new ChangeSiteSettings($this->effectiveSettings(), new WpdbSiteSettingsStore($this->database));
    }

    /**
     * The providers set up on the site and their models. Asking calls them: a full
     * answer is kept ten minutes, a partial one half a minute.
     *
     * @return list<array{id: string, name: string, models: list<array{id: string, name: string}>|null}>
     */
    public function providers(): array
    {
        /** @var list<array{id: string, name: string, models: list<array{id: string, name: string}>|null}>|false $kept */
        $kept = get_transient(self::PROVIDERS);

        if (is_array($kept)) {
            return $kept;
        }

        $providers = (new AiClientModelGateway)->providers();
        $full = $providers !== [] && ! in_array(null, array_column($providers, 'models'), true);

        set_transient(self::PROVIDERS, $providers, $full ? 10 * MINUTE_IN_SECONDS : 30);

        return $providers;
    }

    public function authoredAgents(): WpdbAuthoredAgentStore
    {
        return new WpdbAuthoredAgentStore($this->database);
    }

    public function authorAgents(): AuthorAgents
    {
        return new AuthorAgents(
            $this->agents(),
            $this->authoredAgents(),
            new WpAbilityCatalog,
            new WpAgentRights,
            $this->settings(),
            $this->stopAgents(),
            AdminAuthoring::allowed(),
            remove_accents(...),
        );
    }

    public function stopAgents(): StopAgents
    {
        return new StopAgents($this->agents(), $this->runs(), $this->journal(), $this->killSwitch());
    }

    public function killSwitch(): WpdbKillSwitch
    {
        return new WpdbKillSwitch($this->database);
    }

    public function estimate(): EstimateTask
    {
        return new EstimateTask($this->agents(), $this->router(), $this->effectiveBudgets(), $this->tools(), $this->runs());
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

    public function missions(): MissionRegistry
    {
        return Adi::missions();
    }

    public function missionStore(): WpdbMissionStore
    {
        return new WpdbMissionStore($this->database);
    }

    public function startMission(): StartMission
    {
        return new StartMission($this->missions(), $this->agents(), $this->missionStore(), $this->killSwitch(), new WordPressMissionWaker);
    }

    public function decideMission(): DecideMission
    {
        return new DecideMission($this->missionStore(), new AgentAccount, $this->missionRuns(), new WordPressMissionWaker, $this->configuration->fourEyes());
    }

    public function undoMission(): UndoMission
    {
        return new UndoMission($this->missionStore(), $this->runs(), $this->changesets(), new AgentAccount, $this->undo());
    }

    public function advanceMission(): AdvanceMission
    {
        return new AdvanceMission($this->missions(), $this->missionStore(), $this->runs(), $this->conversations(), $this->start(), $this->missionRuns());
    }

    public function missionWorkflow(): MissionWorkflow
    {
        return new MissionWorkflow($this->advanceMission(), $this->missionStore(), new WpdbWorkflowPersistence($this->database));
    }

    /**
     * What ended missions keep is erased as for runs: not knowing erases nothing.
     */
    public function retentionToPurge(): Retention
    {
        return $this->effectiveSettings()->retentionToPurge() ?? new Retention(days: 36500, changesetDays: 36500, pendingDays: 36500);
    }

    /**
     * What a site that redacts never shows.
     */
    public function redacted(): bool
    {
        return $this->effectiveSettings()->retention()->redacted;
    }

    public function router(): SettingsModelRouter
    {
        return new SettingsModelRouter($this->effectiveSettings());
    }

    private function missionRuns(): CancelMissionRuns
    {
        return new CancelMissionRuns($this->runs(), $this->journal());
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
