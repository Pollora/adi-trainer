<?php

declare(strict_types=1);

namespace Pollora\AdiTrainer;

use Pollora\Adi\Domain\Access\Capability;

/**
 * The page the screens live in. It only loads the application, which reads and
 * writes through adi/v1.
 */
final class Admin
{
    private const string PAGE = 'adi-trainer';

    private const string HANDLE = 'adi-trainer';

    /** The suffix WordPress gives the page, to load the application nowhere else. */
    private string $suffix = '';

    public function register(): void
    {
        add_action('admin_menu', $this->menu(...));
        add_action('admin_enqueue_scripts', $this->enqueue(...));
    }

    private function menu(): void
    {
        $this->suffix = (string) add_menu_page(
            __('AdiTrainer', 'adi-trainer'),
            __('AdiTrainer', 'adi-trainer'),
            Capability::View->value,
            self::PAGE,
            $this->render(...),
            'dashicons-superhero',
        );
    }

    private function render(): void
    {
        printf('<div class="wrap"><h1>%s</h1><div id="adi-trainer-app">', esc_html__('AdiTrainer', 'adi-trainer'));

        if (! is_file($this->built('index.asset.php'))) {
            printf('<div class="notice notice-error"><p>%s</p></div>', esc_html__('The screens are not built: install the release archive, or run npm ci && npm run build in the plugin.', 'adi-trainer'));
        }

        echo '</div></div>';
    }

    private function enqueue(string $suffix): void
    {
        if ($suffix !== $this->suffix || ! is_file($this->built('index.asset.php'))) {
            return;
        }

        /** @var array{dependencies: list<string>, version: string} $asset */
        $asset = require $this->built('index.asset.php');

        wp_enqueue_script(self::HANDLE, plugins_url('build/index.js', $this->root().'/adi-trainer.php'), $asset['dependencies'], $asset['version'], true);
        wp_set_script_translations(self::HANDLE, 'adi-trainer', $this->root().'/languages');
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
