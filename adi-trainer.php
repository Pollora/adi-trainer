<?php

/**
 * Plugin Name: AdiTrainer
 * Plugin URI: https://github.com/Pollora/adi-trainer
 * Description: Drive the AI agents of pollora/adi from the WordPress admin: assign tasks, review and approve their changes, follow runs, budgets and missions.
 * Version: 0.1.0-dev
 * Author: AmphiBee
 * Author URI: https://amphibee.fr
 * Requires PHP: 8.3
 * Requires at least: 7.0
 * License: MIT
 * Text Domain: adi-trainer
 * Domain Path: /languages
 */

declare(strict_types=1);

use Pollora\Adi\Adi;
use Pollora\AdiTrainer\Plugin;

if (! defined('ABSPATH')) {
    exit;
}

require_once __DIR__.'/autoload.php';

// A release ships its libraries; a site managed with Composer already has them.
if (is_file(__DIR__.'/vendor/autoload.php')) {
    require_once __DIR__.'/vendor/autoload.php';
}

// Another plugin may ship adi too: the newest copy serves both. No class of adi is
// read before plugins_loaded, or the choice would be made already.
if (is_file(__DIR__.'/vendor/pollora/adi/bootstrap.php')) {
    require_once __DIR__.'/vendor/pollora/adi/bootstrap.php';
}

add_action('plugins_loaded', static function (): void {
    if (! class_exists(Plugin::class) || ! class_exists(Adi::class)) {
        add_action('admin_notices', static function (): void {
            printf(
                '<div class="notice notice-error"><p>%s</p></div>',
                esc_html__('AdiTrainer is missing its libraries: install the release archive, or require pollora/adi-trainer with Composer.', 'adi-trainer'),
            );
        });

        return;
    }

    Plugin::boot();
});
register_deactivation_hook(__FILE__, [Plugin::class, 'deactivate']);
