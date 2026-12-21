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
 *
 * @package Pollora\AdiTrainer
 */

declare(strict_types=1);

if (! defined('ABSPATH')) {
    exit;
}

if (is_file(__DIR__.'/vendor/autoload.php')) {
    require_once __DIR__.'/vendor/autoload.php';
}
