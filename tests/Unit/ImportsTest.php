<?php

declare(strict_types=1);

// The release prefixes the third-party libraries, and leaves adi alone: a plugin
// that imported one of them would have to be rewritten with them.
it('imports only adi, WordPress and its own classes', function (): void {
    $foreign = [];

    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(dirname(__DIR__, 2).'/src', FilesystemIterator::SKIP_DOTS)) as $file) {
        preg_match_all('/^use (?:function )?([^\s;]+\\\\[^\s;]+)/m', (string) file_get_contents($file->getPathname()), $imports);

        foreach ($imports[1] as $import) {
            if (! str_starts_with($import, 'Pollora\\Adi\\') && ! str_starts_with($import, 'Pollora\\AdiTrainer\\')) {
                $foreign[] = "{$file->getFilename()}: {$import}";
            }
        }
    }

    expect($foreign)->toBe([]);
});
