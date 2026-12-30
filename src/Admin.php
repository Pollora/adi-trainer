<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Access\Capability;

/**
 * The pages the screens live in. They only load the application, which reads and
 * writes through adi/v1: a page shown to someone grants nothing.
 */
final class Admin
{
    private const string PAGE = 'adi-trainer';

    private const string HANDLE = 'adi-trainer';

    /** @var array<string, string> The screen each page shows, by the suffix WordPress gives it. */
    private array $screens = [];

    public function register(): void
    {
        add_action('admin_menu', $this->menu(...));
        add_action('admin_enqueue_scripts', $this->enqueue(...));
    }

    private function menu(): void
    {
        add_menu_page(__('AdiTrainer', 'adi-trainer'), __('AdiTrainer', 'adi-trainer'), Capability::View->value, self::PAGE, '', 'dashicons-superhero');

        $this->page('dashboard', __('Dashboard', 'adi-trainer'), Capability::View);
        $this->page('agents', __('Agents', 'adi-trainer'), Capability::View);
        $this->page('task', __('Assign a task', 'adi-trainer'), Capability::RunTasks);
        $this->page('approvals', __('Approvals', 'adi-trainer'), Capability::Approve);
        $this->page('journal', __('Journal', 'adi-trainer'), Capability::View);
    }

    private function page(string $screen, string $title, Capability $capability): void
    {
        // The first page takes the slug of the menu, so that the menu opens it.
        $slug = $screen === 'dashboard' ? self::PAGE : self::PAGE.'-'.$screen;
        $suffix = add_submenu_page(self::PAGE, $title, $title, $capability->value, $slug, fn () => $this->render($screen, $title));

        if (is_string($suffix)) {
            $this->screens[$suffix] = $screen;
        }
    }

    private function render(string $screen, string $title): void
    {
        printf('<div class="wrap"><h1>%s</h1><div id="adi-trainer-app" data-screen="%s">', esc_html($title), esc_attr($screen));

        if (! is_file($this->built('index.asset.php'))) {
            printf('<div class="notice notice-error"><p>%s</p></div>', esc_html__('The screens are not built: install the release archive, or run npm ci && npm run build in the plugin.', 'adi-trainer'));
        }

        echo '</div></div>';
    }

    private function enqueue(string $suffix): void
    {
        if (! isset($this->screens[$suffix]) || ! is_file($this->built('index.asset.php'))) {
            return;
        }

        /** @var array{dependencies: list<string>, version: string} $asset */
        $asset = require $this->built('index.asset.php');
        $user = get_current_user_id();

        wp_enqueue_script(self::HANDLE, plugins_url('build/index.js', $this->root().'/adi-trainer.php'), $asset['dependencies'], $asset['version'], true);
        wp_set_script_translations(self::HANDLE, 'adi-trainer', $this->root().'/languages');
        // To show only what can be done. The routes are what refuses the rest.
        wp_add_inline_script(self::HANDLE, 'window.adiTrainer = '.wp_json_encode([
            'approve' => user_can($user, Capability::Approve->value),
            'runTasks' => user_can($user, Capability::RunTasks->value),
            'manageAgents' => user_can($user, Capability::ManageAgents->value),
            'manageBudgets' => user_can($user, Capability::ManageBudgets->value),
            'schedules' => array_map(static fn (array $schedule): string => $schedule['display'], wp_get_schedules()),
        ]).';', 'before');
        wp_enqueue_style('wp-components');
    }

    /** The directory of the plugin. */
    private function root(): string
    {
        return dirname(__DIR__);
    }

    private function built(string $file): string
    {
        return $this->root().'/build/'.$file;
    }
}
