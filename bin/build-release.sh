#!/usr/bin/env bash
#
# Builds dist/adi-trainer.zip from the last commit: runtime libraries under their
# own namespace, adi under its public one, and the built screens.
#
# Needs composer, npm, php, git, zip and curl. STRAUSS may point at a copy of the
# Strauss archive already downloaded; it is verified either way.
set -euo pipefail

STRAUSS_VERSION='0.32.0'
STRAUSS_SHA256='9315eda6276c0dc1bf4f485109762346e240c52ca874fde600876d132a061a93'

root=$(cd "$(dirname "$0")/.." && pwd)
dist="$root/dist"
stage="$dist/adi-trainer"

rm -rf "$dist"
mkdir -p "$stage"

# git archive honours export-ignore: tests and tool configuration stay out.
git -C "$root" archive HEAD | tar -x -C "$stage"

(cd "$root" && npm ci --no-audit --no-fund && npm run build)
cp -R "$root/build" "$stage/build"

composer install --working-dir="$stage" --no-dev --no-interaction --no-progress --prefer-dist --optimize-autoloader

strauss="$dist/strauss.phar"
if [[ -n "${STRAUSS:-}" ]]; then
    cp "$STRAUSS" "$strauss"
else
    curl --fail --silent --show-error --location --retry 3 --output "$strauss" \
        "https://github.com/BrianHenryIE/strauss/releases/download/$STRAUSS_VERSION/strauss.phar"
fi
php -r 'exit(hash_file("sha256", $argv[1]) === $argv[2] ? 0 : 1);' "$strauss" "$STRAUSS_SHA256" ||
    { echo 'The Strauss archive does not match its checksum.' >&2; exit 1; }

# No Composer command may follow: it would write the autoloader again, unprefixed.
(cd "$stage" && php -d memory_limit=1G "$strauss" </dev/null)

# It maps the original names back onto the prefixed ones, which undoes the prefixing.
rm -f "$stage/vendor/composer/autoload_aliases.php"
# The install wrote one: noise in a plugin directory.
rm -f "$stage/composer.lock"

php "$root/bin/check-release.php" "$stage"

find "$stage" -name '*.php' -print0 | xargs -0 -n1 -P4 php -l >/dev/null

(cd "$dist" && zip -rqX adi-trainer.zip adi-trainer)
echo "Built $dist/adi-trainer.zip"
