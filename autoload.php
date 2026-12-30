<?php

declare(strict_types=1);

// The classes of the plugin itself. The release rewrites the autoloader of its
// libraries, which then knows nothing of them.
spl_autoload_register(static function (string $class): void {
    if (! str_starts_with($class, 'Pollora\\AdiTrainer\\')) {
        return;
    }

    $file = __DIR__.'/src/'.str_replace('\\', '/', substr($class, strlen('Pollora\\AdiTrainer\\'))).'.php';

    if (is_file($file)) {
        require_once $file;
    }
});
