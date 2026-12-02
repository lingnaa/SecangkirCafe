<?php
/*
 * Shared helpers for every API endpoint:
 *  - db()         : one mysqli connection, installs the database on first use
 *  - json_out()   : send a JSON response and stop
 *  - json_error() : send a JSON error and stop
 *  - read_json()  : decode the JSON request body
 *  - text_field() : trimmed, length-checked string from the request
 */

if (!is_file(__DIR__ . '/config.php')) {
    // Fresh copy from GitHub: config.php is not in git on purpose.
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => 'Missing api/config.php. Copy api/config.example.php to api/config.php and fill it in.',
    ]);
    exit;
}
require_once __DIR__ . '/config.php';

// Warnings must never leak into the JSON output.
ini_set('display_errors', '0');
error_reporting(E_ALL);

set_exception_handler(function ($e) {
    error_log('[Secangkir] ' . $e->getMessage());
    json_error('Something went wrong on our side. Please try again.', 500);
});

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(string $message, int $status = 400, array $errors = []): void
{
    $body = ['success' => false, 'message' => $message];
    if ($errors) {
        $body['errors'] = $errors;
    }
    json_out($body, $status);
}

function require_method(string $method): void
{
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        header('Allow: ' . $method);
        json_error('Method not allowed.', 405);
    }
}

function read_json(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        json_error('Invalid request.');
    }
    return $data;
}

function str_len(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

/**
 * Returns the trimmed string at $data[$key], or null when empty.
 * Adds a message to $errors when it is required and missing, or too long.
 */
function text_field(array $data, string $key, int $max, bool $required, array &$errors, string $label): ?string
{
    $value = isset($data[$key]) && is_scalar($data[$key]) ? trim((string) $data[$key]) : '';
    if ($value === '') {
        if ($required) {
            $errors[$key] = "$label is required.";
        }
        return null;
    }
    if (str_len($value) > $max) {
        $errors[$key] = "$label must be $max characters or fewer.";
    }
    return $value;
}

function valid_phone(string $phone): bool
{
    // Digits with optional +, spaces, dashes or brackets; 9–15 digits in total.
    if (!preg_match('/^\+?[0-9\s\-()]+$/', $phone)) {
        return false;
    }
    $digits = preg_replace('/\D/', '', $phone);
    return strlen($digits) >= 9 && strlen($digits) <= 15;
}

function db(): mysqli
{
    static $conn = null;
    if ($conn instanceof mysqli) {
        return $conn;
    }

    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    try {
        $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, '', DB_PORT);
        $conn->set_charset('utf8mb4');
        install_if_needed($conn);
    } catch (mysqli_sql_exception $e) {
        error_log('[Secangkir] DB connection failed: ' . $e->getMessage());
        json_error(
            'Cannot connect to the database. Start MySQL in the XAMPP Control Panel and check the login in api/config.php.',
            503
        );
    }
    return $conn;
}

/** Creates the database, tables and menu from SQL_FILE if they are not there yet. */
function install_if_needed(mysqli $conn): void
{
    $name = $conn->real_escape_string(DB_NAME);
    $hasDb = $conn->query("SHOW DATABASES LIKE '$name'")->num_rows === 1;
    if ($hasDb) {
        $conn->select_db(DB_NAME);
        if ($conn->query("SHOW TABLES LIKE 'products'")->num_rows === 1) {
            return;
        }
    }

    $sql = file_get_contents(SQL_FILE);
    if ($sql === false) {
        throw new RuntimeException('Missing ' . SQL_FILE);
    }
    // Respect a custom DB_NAME in config.php.
    $sql = str_replace('`secangkir_cafe`', '`' . str_replace('`', '', DB_NAME) . '`', $sql);

    $conn->multi_query($sql);
    do {
        if ($result = $conn->store_result()) {
            $result->free();
        }
    } while ($conn->more_results() && $conn->next_result());

    $conn->select_db(DB_NAME);
}
