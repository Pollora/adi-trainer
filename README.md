# AdiTrainer

<p>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Pollora/adi-trainer" alt="License"></a>
</p>

The WordPress admin for [pollora/adi](https://github.com/Pollora/adi): assign tasks to AI agents, review and approve what they want to change, follow their runs, budgets and missions.

> **Status: in design.** Nothing is released yet. The first screens arrive with lot 2 of adi; follow the [milestones](https://github.com/Pollora/adi-trainer/milestones).

> Part of [Pollora](https://pollora.dev), the Laravel framework for WordPress. AdiTrainer holds no business logic: everything goes through the `adi/v1` REST API of the library.

## Planned screens

| Screen | What it shows |
| --- | --- |
| Dashboard | Getting started guide, today's runs, pending approvals, budget use, alerts, emergency stop |
| Agents | Agents from code and from the admin, their state, last run and monthly cost |
| Assign a task | An agent, a request, a cost estimate, an optional dry-run |
| Approvals | Pending changes with their diff, the agent's justification, Approve, Refuse or Edit |
| Journal | Every run, with cancel and undo |
| Missions | Multi-agent missions, their diagram and progress |
| Budgets | Envelopes, consumption, alert thresholds, price overrides |
| Settings | Models of each level, providers per kind of data, retention, emergency stop |
| Evaluations | Quality and cost per model, routing suggestions |
| Usage | Monthly cost and benefit per agent and mission, CSV export |

## Install

Take `adi-trainer.zip` from a release. It carries its libraries under the `Pollora\AdiTrainer\Vendor` namespace, so that another plugin may carry other versions of them; `Pollora\Adi` keeps its name, being what you declare agents with. Two consequences:

- agents are declared with `Adi::agent()` or `Adi::agents()->addClass()`: a discovery engine installed beside the plugin cannot drive the bundled one;
- if another plugin bundles `pollora/adi` too, the copy loaded first serves both.

`composer build:release` builds the same archive in `dist/`.

## Screens

The AdiTrainer menu appears for whoever holds `adi_view`. A release ships it built; from a checkout, run `npm ci && npm run build`. A Composer install needs the same step.

### Missions

A developer declares a mission with `Adi::mission()`, or with `Adi::missions()->addClass()` for a class marked `#[Mission]`. The Missions screen starts it, for real or as a try that changes nothing, then shows its diagram and each step: who works, what it cost, what waits for you, and which of its actions failed; the list of missions says it too. Whoever may approve answers its checkpoints, cancels it, or undoes what it changed. The diagram is drawn by Mermaid, loaded on this screen only.

### Evaluations

Suggestions drawn from what people approved over 90 days (from 20 decisions: a cheaper or a stronger level may do, or a model often fails), then how each model did: jobs, changes approved as proposed, failed calls, cost and time per job. Only the 2,000 newest runs of the site are read. Nothing here changes a model.

The screen also shows the last results of the reference cases a developer declared with `Adi::evaluation()`. They are run from the command line, as they spend money:

```bash
wp adi eval alt-writer --models=anthropic/claude-haiku-4-5,anthropic/claude-sonnet-4-6 --max-cost=1 --user=editor
```

### Usage

A month, or up to twelve: cost, jobs done, approval rate and time saved, by agent, mission and month. The same rows download as CSV, and `GET /wp-json/adi/v1/usage` serves them to another tool with an application password of someone holding `adi_view`. Time saved appears once a developer declares it: `Adi::agent('alt-writer')->timeSaved(5)`.

## Outside assistants

An assistant connected through [MCP Connector](https://github.com/Pollora/mcp-connector) can list the agents and missions, give them work, follow it and stop it, as the person it is connected as, who needs `adi_run_tasks`. It cannot approve anything. Publish the `adi/*` abilities in MCP Connector, and grant `adi:run` when connecting the assistant. **Budgets** holds that work to a monthly amount of its own, and the journal names it.

## Calls per minute

Models are called at most 30 times a minute for an agent and 60 for the site. A run waits for the next minute.

## Budget alerts

The first time in a month that the site, an agent or the work of outside assistants reaches the warning threshold of its budget, the site administrator gets an e-mail. The `adi_trainer/budget_alert/recipients` filter changes who; an empty list sends nothing.

## Settings

The Budgets screen sets the monthly budget of the site, the warning level and the price of each model; what a filter sets wins and is shown as set in code. The screens take the colours of the admin colour scheme of each person.

The Settings screen chooses the models of each level, among those of the connected providers that can call tools, the providers each kind of data may reach, and how long content is kept. It also stops all agents, for who holds `adi_kill_switch`; so does the dashboard, `wp adi stop` and `wp adi resume`. The plugin names no model: with no model and price, a run fails and says why.

A filter sets the same things in code, and then wins over the screen:

```php
add_filter('pollora/adi_trainer/model_tiers', fn (): array => [
    'standard' => ['anthropic/claude-sonnet-5-6'],
]);

// Per million tokens, in the currency your budgets are written in.
add_filter('pollora/adi_trainer/model_prices', fn (): array => [
    'anthropic/claude-sonnet-5-6' => ['input' => 2, 'output' => 10],
]);
```

| Filter | Value | Default |
| --- | --- | --- |
| `pollora/adi_trainer/model_tiers` | Models of a tier, the preferred one first | chosen in Settings |
| `pollora/adi_trainer/model_prices` | Price of each model; one with no price is not called | none |
| `pollora/adi_trainer/providers_by_sensitivity` | Providers a data sensitivity may reach | chosen in Settings; personal data goes nowhere |
| `pollora/adi_trainer/retention` | A `Pollora\Adi\Domain\Run\Retention` | chosen in Settings; 30 days, changesets 90 |
| `pollora/adi_trainer/site_budget` | What all agents together may spend in a month | no cap |
| `pollora/adi_trainer/four_eyes` | Refuse approval to whoever asked for the run | `false` |

The provider and its key are set up in WordPress, with the provider plugin of your choice. Agents are declared with `Pollora\Adi\Adi::agent()`, before the end of `init`, or created in the Agents screen.

### Agents created in the admin

Creating one takes `adi_manage_agents`. They use only the abilities a developer offers:

```php
'meta' => ['available_to_admin' => true, 'agent_capabilities' => ['edit_posts'], 'annotations' => [...]],
```

Every write of such an agent waits for a person, and it never holds a right the person saving it lacks. Each can be exported as PHP; once in the code, the code version replaces it. Creating and editing are locked on a production site (`wp_get_environment_type()`); set `ADI_ADMIN_AUTHORING` to `true` or `false` to decide.

Runs are carried in the background by WP-Cron, or by Action Scheduler when a plugin brings it.

## Links

What an agent writes, answer or content, loses the external links it was not given. Links to the site stay, and so do those to the domains listed under **Settings**; a link the run read, such as one already in the post being edited, stays too.

## Rights

Dedicated capabilities (`adi_view`, `adi_run_tasks`, `adi_approve`, `adi_manage_agents`, `adi_manage_budgets`, `adi_kill_switch`) separate who configures agents from who approves their changes. A four-eyes option forbids approving a task you started yourself.

## Requirements (planned)

- PHP 8.3 or later
- WordPress 7.0 or later
- `pollora/adi`, bundled in the release zip with prefixed dependencies

## Contributing

This repository follows the [Pollora harness](https://github.com/Pollora/harness) (profile `wp-plugin`). Before opening a pull request:

```bash
composer install
composer qa:fast
```

Agents working in this repository read [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE).
