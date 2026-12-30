<?php

declare(strict_types=1);

/** A user of the role, created for the test that asks for it. */
function userWithRole(string $role): int
{
    return (int) wp_insert_user(['user_login' => $role.'-'.bin2hex(random_bytes(6)), 'user_pass' => wp_generate_password(), 'role' => $role]);
}
