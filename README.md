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
| Dashboard | Today's runs, pending approvals, budget use, alerts, kill switch |
| Agents | Agents from code and from the admin, their state, last run and monthly cost |
| Assign a task | An agent, a request, a cost estimate, an optional dry-run |
| Approvals | Pending changes with their diff, the agent's justification, Approve, Refuse or Edit |
| Journal | Every run, with cancel and undo |
| Missions | Multi-agent missions, their diagram and progress |
| Budgets | Envelopes, consumption, alert thresholds, price overrides |
| Settings | Model tiers, providers per data sensitivity, retention, kill switch |
| Evaluations | Quality and cost per model, routing suggestions |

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
