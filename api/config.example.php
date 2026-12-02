<?php
/*
 * Secangkir Cafe — settings TEMPLATE.
 * Copy this file to api/config.php and fill it in. config.php is not stored in git,
 * so your passwords stay on your own computer.
 */

define('DB_HOST', '127.0.0.1');
define('DB_PORT', 3306);   // must match "port=" in C:\xampp\mysql\bin\my.ini (often 3306, sometimes 3307)
define('DB_USER', 'root');
define('DB_PASS', '');     // XAMPP's default root password is empty
define('DB_NAME', 'secangkir_cafe');

// Used for order numbers (SC + yymmdd + id).
date_default_timezone_set('Asia/Kuala_Lumpur');

// Password for the admin page (admin.html). Admin login stays disabled while this is empty.
define('ADMIN_PASSWORD', '');

// Charged on delivery orders only (RM).
define('DELIVERY_FEE', 5.00);

// Schema + menu data, run automatically the first time the site connects.
define('SQL_FILE', __DIR__ . '/../database/secangkir_cafe.sql');
