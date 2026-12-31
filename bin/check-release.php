<?php

/*
 * Refuses a release tree that could clash with another plugin, or that does not load.
 *
 *     php bin/check-release.php <directory>
 */

declare(strict_types=1);

$tree = rtrim($argv[1] ?? '', '/');

if (! is_file($tree.'/vendor/autoload.php')) {
    fwrite(STDERR, "Give the directory of a built plugin.\n");
    exit(1);
}

$problems = [];

foreach (['build/index.js', 'build/index.asset.php', 'build/diagram.js', 'build/diagram.LICENSE.txt', 'LICENSE', 'adi-trainer.php', 'autoload.php'] as $required) {
    if (! is_file($tree.'/'.$required)) {
        $problems[] = "{$required} is missing";
    }
}

$files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tree.'/vendor', FilesystemIterator::SKIP_DOTS));

foreach ($files as $file) {
    if ($file->getExtension() !== 'php') {
        continue;
    }

    $path = substr($file->getPathname(), strlen($tree) + 1);
    $code = (string) file_get_contents($file->getPathname());

    // A polyfill constant under another name is missing for whoever expects the real one.
    if (str_contains($code, 'POLLORA_ADI_TRAINER_')) {
        $problems[] = "{$path} renames a constant";
    }

    if (str_contains($code, 'autoload_aliases')) {
        $problems[] = "{$path} refers to the aliases of the unprefixed names";
    }

    // Code that keeps its name must still ask for the libraries under theirs.
    if (str_starts_with($path, 'vendor/pollora/adi/') && preg_match('/^use\s+NeuronAI\\\\/m', $code) === 1) {
        $problems[] = "{$path} asks for Neuron under its own name";
    }

    // Composer's own loader keeps its namespace in every plugin, by design.
    preg_match_all('/^namespace\s+([A-Za-z0-9_\\\\]+)\s*[;{]/m', $code, $namespaces);

    foreach ($namespaces[1] as $namespace) {
        if (preg_match('/^(Pollora\\\\Adi|Pollora\\\\AdiTrainer\\\\Vendor|Composer\\\\Autoload)(\\\\|$)/', $namespace) !== 1) {
            $problems[] = "{$path} declares {$namespace}, which is not prefixed";
        }
    }
}

// The prefixer also renames a string that reads as a global helper it prefixes: code that
// meant the word, such as the property of an enum, then asks for something else.
foreach (['vendor/pollora/adi/src', 'src'] as $ours) {
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tree.'/'.$ours, FilesystemIterator::SKIP_DOTS)) as $file) {
        if (preg_match('/([\'"])polloraaditrainer_\w+\1/', (string) file_get_contents($file->getPathname())) === 1) {
            $problems[] = substr($file->getPathname(), strlen($tree) + 1).' has a string the prefixer rewrote';
        }
    }
}

// Every class of adi outside its WordPress adapters and test doubles loads with the prefixed libraries.
require $tree.'/vendor/autoload.php';
require $tree.'/autoload.php';

// A global helper under its own name would be shared with every other plugin.
if (function_exists('collect') || ! function_exists('polloraaditrainer_collect')) {
    $problems[] = 'The global helpers of the collections are not prefixed';
}

// The plugin itself: without its classes it says its libraries are missing, and does nothing.
foreach (glob($tree.'/src/*.php') ?: [] as $file) {
    $class = 'Pollora\\AdiTrainer\\'.basename($file, '.php');

    if (! class_exists($class)) {
        $problems[] = "{$class} does not load";
    }
}

$source = $tree.'/vendor/pollora/adi/src';
$loaded = 0;

foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($source, FilesystemIterator::SKIP_DOTS)) as $file) {
    $class = 'Pollora\\Adi\\'.str_replace('/', '\\', substr($file->getPathname(), strlen($source) + 1, -4));

    if (str_contains($class, 'Infrastructure\\WordPress') || str_contains($class, '\\Testing\\')) {
        continue;
    }

    try {
        if (class_exists($class) || interface_exists($class) || trait_exists($class) || enum_exists($class)) {
            $loaded++;
        } else {
            $problems[] = "{$class} does not load";
        }
    } catch (Throwable $error) {
        $problems[] = "{$class}: {$error->getMessage()}";
    }
}

if ($loaded === 0) {
    $problems[] = 'No class of adi was found';
}

if ($problems !== []) {
    fwrite(STDERR, implode("\n", $problems)."\n");
    exit(1);
}

echo "Release tree checked: {$loaded} classes of adi load.\n";
