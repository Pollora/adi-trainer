<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Adi;
use Pollora\Adi\Application\ModelInsights;
use Pollora\Adi\Infrastructure\Missions\MissionScheduler;
use Pollora\Adi\Infrastructure\Missions\WordPressMissionWaker;
use Pollora\Adi\Infrastructure\WordPress\AdiAbilities;
use Pollora\Adi\Infrastructure\WordPress\AgentAccount;
use Pollora\Adi\Infrastructure\WordPress\AgentSchema;
use Pollora\Adi\Infrastructure\WordPress\Capabilities;
use Pollora\Adi\Infrastructure\WordPress\EvalCommand;
use Pollora\Adi\Infrastructure\WordPress\KillSwitchCommand;
use Pollora\Adi\Infrastructure\WordPress\LedgerSchema;
use Pollora\Adi\Infrastructure\WordPress\MissionSchema;
use Pollora\Adi\Infrastructure\WordPress\RateSchema;
use Pollora\Adi\Infrastructure\WordPress\RestActions;
use Pollora\Adi\Infrastructure\WordPress\RestApi;
use Pollora\Adi\Infrastructure\WordPress\RestAuthoring;
use Pollora\Adi\Infrastructure\WordPress\RestBudgets;
use Pollora\Adi\Infrastructure\WordPress\RestEvaluations;
use Pollora\Adi\Infrastructure\WordPress\RestInsights;
use Pollora\Adi\Infrastructure\WordPress\RestKillSwitch;
use Pollora\Adi\Infrastructure\WordPress\RestMissions;
use Pollora\Adi\Infrastructure\WordPress\RestSiteSettings;
use Pollora\Adi\Infrastructure\WordPress\RestUsage;
use Pollora\Adi\Infrastructure\WordPress\RunCommand;
use Pollora\Adi\Infrastructure\WordPress\RunScheduler;
use Pollora\Adi\Infrastructure\WordPress\RunSchema;
use Pollora\Adi\Infrastructure\WordPress\Triggers;
use Pollora\Adi\Infrastructure\WordPress\WpAbilityCatalog;
use Pollora\Adi\Infrastructure\WordPress\WpdbRunFacts;
use Pollora\Adi\Infrastructure\WordPress\WpdbUsageReader;

/**
 * Makes adi run on the site: its tables, its rights, its background work and its
 * REST API, which is all the screens talk to.
 */
final class Plugin
{
    private static bool $booted = false;

    /**
     * Once per request, when plugins are loaded.
     */
    public static function boot(): void
    {
        global $wpdb;

        if (self::$booted) {
            return;
        }

        self::$booted = true;
        $configuration = new Configuration;
        $runtime = new Runtime($wpdb, $configuration);
        $agents = $runtime->agents();
        // Before anything reads an agent: what the admin changed applies everywhere.
        $agents->useSettings($runtime->settings());
        $agents->useAuthored($runtime->authoredAgents());

        // An update does not fire activation. Each does nothing once up to date.
        (new RunSchema($wpdb))->install();
        (new LedgerSchema($wpdb))->install();
        (new RateSchema($wpdb))->install();
        (new AgentSchema($wpdb))->install();
        (new MissionSchema($wpdb))->install();
        (new Capabilities)->install();
        (new AgentAccount)->register();
        (new BudgetAlert)->register();

        self::scheduler($runtime)->register();
        (new MissionScheduler($runtime->missionWorkflow(...), $runtime->advanceMission(...), $runtime->missionStore(...), new WordPressMissionWaker, $runtime->retentionToPurge(...)))->register();
        (new Admin(new Setup($runtime)))->register();
        (new Triggers($agents, $runtime->start(...)))->register();
        (new RunCommand($agents, $runtime->start(...)))->register();
        (new EvalCommand($agents, Adi::evaluations(), $runtime->evaluate(...), $runtime->router(...)))->register();
        (new KillSwitchCommand($runtime->stopAgents(...), $runtime->killSwitch(...)))->register();

        // What an assistant connected to the site may ask. MCP Connector publishes it.
        (new AdiAbilities($agents, $runtime->missions(), $runtime->runs(), $runtime->missionStore(), $runtime->conversations(), $runtime->changesets(), $runtime->start(...), $runtime->startMission(...), $runtime->cancel(...), $runtime->decideMission(...), $runtime->redacted()))->register();

        // Built with the API: the stores and the retention are not needed before.
        add_action('rest_api_init', static function () use ($runtime, $agents, $wpdb): void {
            (new RestApi($agents, $runtime->runs(), $runtime->journal(), $runtime->approvals(), $runtime->changesets(), redacted: $runtime->redacted(), budgets: $runtime->budgets(), killSwitch: $runtime->killSwitch(), fourEyes: $runtime->fourEyes(), conversations: $runtime->conversations(), preview: $runtime->preview(), alertPercent: static fn (): int => $runtime->effectiveBudgets()->alertPercent()))->register();
            (new RestBudgets($agents, $runtime->effectiveBudgets(...), $runtime->budgets(...), $runtime->changeBudgets(...), $runtime->models(...)))->register();
            (new RestInsights($agents, static fn (): ModelInsights => new ModelInsights(new WpdbRunFacts($wpdb)), static fn (): array => $runtime->effectiveSettings()->tiers()))->register();
            (new RestUsage($agents, $runtime->missions(), static fn (): WpdbUsageReader => new WpdbUsageReader($wpdb)))->register();
            (new RestEvaluations($agents, Adi::evaluations(), $runtime->evaluationStore(...)))->register();
            (new RestAuthoring($agents, $runtime->authorAgents(...), $runtime->authoredAgents(...), static fn (): WpAbilityCatalog => new WpAbilityCatalog))->register();
            (new RestKillSwitch($agents, $runtime->stopAgents(...), $runtime->killSwitch(...)))->register();
            (new RestSiteSettings($agents, $runtime->effectiveSettings(...), $runtime->changeSiteSettings(...), $runtime->providers(...)))->register();
            (new RestMissions($runtime->missions(), $runtime->missionStore(), $runtime->runs(), $runtime->startMission(...), $runtime->decideMission(...), $runtime->undoMission(...), redacted: $runtime->redacted(), journal: $runtime->journal()))->register();
            (new RestActions(
                $agents,
                $runtime->runs(),
                $runtime->approvals(),
                start: $runtime->start(...),
                decide: $runtime->decide(...),
                apply: $runtime->apply(...),
                undo: $runtime->undo(...),
                cancel: $runtime->cancel(...),
                estimate: $runtime->estimate(...),
                settings: $runtime->changeSettings(...),
                preview: $runtime->previewEdit(...),
            ))->register();
        }, 5);
    }

    /**
     * Nothing runs once the plugin is off. Runs, their history and the rights stay.
     */
    public static function deactivate(): void
    {
        global $wpdb;

        $runtime = new Runtime($wpdb);

        self::scheduler($runtime)->unschedule();
        (new Triggers($runtime->agents(), $runtime->start(...)))->unschedule();
    }

    private static function scheduler(Runtime $runtime): RunScheduler
    {
        return new RunScheduler($runtime->execute(...), $runtime->sweep(...), $runtime->purge(...));
    }
}
