<?php
/*
 * Admin API used by admin.html. Everything except "session" and "login"
 * needs an admin session (password in config.php → ADMIN_PASSWORD).
 *
 *  GET  ?action=session                → { logged_in }
 *  GET  ?action=stats                  → { stats }
 *  GET  ?action=orders[&status=...]    → { orders, counts, stats }
 *  GET  ?action=messages               → { messages, stats }
 *  GET  ?action=products               → { products, stats }
 *  POST { action: "login", password }
 *  POST { action: "logout" }
 *  POST { action: "order_status", id, status }
 *  POST { action: "message_read", id, is_read }
 *  POST { action: "product_update", id, price?, is_available?, is_featured? }
 */

require __DIR__ . '/db.php';

const ORDER_STATUSES = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];

session_name('secangkir_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
session_start();

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') {
    $in = $_GET;
} elseif ($method === 'POST') {
    $in = read_json();
} else {
    json_error('Method not allowed.', 405);
}
$action  = is_string($in['action'] ?? null) ? $in['action'] : '';
$isAdmin = !empty($_SESSION['admin']);

function require_post(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_error('Method not allowed.', 405);
    }
}

function int_id(array $in): int
{
    $id = filter_var($in['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        json_error('Invalid id.');
    }
    return $id;
}

function admin_stats(mysqli $db): array
{
    $today = $db->query(
        "SELECT COUNT(*) AS orders_today,
                COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total END), 0) AS sales_today
           FROM orders WHERE created_at >= CURDATE()"
    )->fetch_assoc();

    return [
        'orders_today'    => (int) $today['orders_today'],
        'sales_today'     => (float) $today['sales_today'],
        'pending'         => (int) $db->query("SELECT COUNT(*) FROM orders WHERE status = 'pending'")->fetch_row()[0],
        'unread'          => (int) $db->query('SELECT COUNT(*) FROM contact_messages WHERE is_read = 0')->fetch_row()[0],
        'latest_order_id' => (int) $db->query('SELECT COALESCE(MAX(id), 0) FROM orders')->fetch_row()[0],
    ];
}

/* ---------- No login needed ---------- */

if ($action === 'session') {
    json_out(['success' => true, 'logged_in' => $isAdmin]);
}

if ($action === 'login') {
    require_post();
    $password = is_string($in['password'] ?? null) ? $in['password'] : '';
    if (ADMIN_PASSWORD === '' || !hash_equals(ADMIN_PASSWORD, $password)) {
        usleep(800000); // slow down password guessing
        json_error('Wrong password.', 401, ['password' => 'Wrong password. Please try again.']);
    }
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    json_out(['success' => true]);
}

if ($action === 'logout') {
    require_post();
    $_SESSION = [];
    session_destroy();
    json_out(['success' => true]);
}

/* ---------- Admin only ---------- */

if (!$isAdmin) {
    json_error('Please log in.', 401);
}
session_write_close(); // release the session lock while we query

$db = db();

switch ($action) {
    case 'stats':
        json_out(['success' => true, 'stats' => admin_stats($db)]);

    case 'orders':
        $status = is_string($in['status'] ?? null) ? $in['status'] : 'all';
        if ($status !== 'all' && !in_array($status, ORDER_STATUSES, true)) {
            json_error('Invalid status.');
        }
        $sql = 'SELECT id, order_no, customer_name, phone, email, order_type, table_no, address,
                       payment_method, notes, subtotal, delivery_fee, total, status, created_at
                  FROM orders';
        if ($status === 'all') {
            $stmt = $db->prepare("$sql ORDER BY id DESC LIMIT 100");
        } else {
            $stmt = $db->prepare("$sql WHERE status = ? ORDER BY id DESC LIMIT 100");
            $stmt->bind_param('s', $status);
        }
        $stmt->execute();
        $orders = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
        $stmt->close();

        $index = [];
        foreach ($orders as $i => $o) {
            $index[(int) $o['id']] = $i;
            $orders[$i]['id']           = (int) $o['id'];
            $orders[$i]['subtotal']     = (float) $o['subtotal'];
            $orders[$i]['delivery_fee'] = (float) $o['delivery_fee'];
            $orders[$i]['total']        = (float) $o['total'];
            $orders[$i]['items']        = [];
        }
        if ($index) {
            $ids = implode(',', array_keys($index)); // integers only
            $items = $db->query(
                "SELECT order_id, product_name, quantity, line_total FROM order_items WHERE order_id IN ($ids) ORDER BY id"
            )->fetch_all(MYSQLI_ASSOC);
            foreach ($items as $it) {
                $orders[$index[(int) $it['order_id']]]['items'][] = [
                    'name'       => $it['product_name'],
                    'qty'        => (int) $it['quantity'],
                    'line_total' => (float) $it['line_total'],
                ];
            }
        }

        $counts = array_fill_keys(ORDER_STATUSES, 0);
        foreach ($db->query('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')->fetch_all(MYSQLI_ASSOC) as $r) {
            $counts[$r['status']] = (int) $r['n'];
        }

        json_out(['success' => true, 'orders' => $orders, 'counts' => $counts, 'stats' => admin_stats($db)]);

    case 'order_status':
        require_post();
        $id = int_id($in);
        $status = $in['status'] ?? '';
        if (!in_array($status, ORDER_STATUSES, true)) {
            json_error('Invalid status.');
        }
        $stmt = $db->prepare('UPDATE orders SET status = ? WHERE id = ?');
        $stmt->bind_param('si', $status, $id);
        $stmt->execute();
        $stmt->close();
        json_out(['success' => true, 'stats' => admin_stats($db)]);

    case 'messages':
        $messages = $db->query(
            'SELECT id, name, email, phone, subject, message, is_read, created_at
               FROM contact_messages ORDER BY id DESC LIMIT 200'
        )->fetch_all(MYSQLI_ASSOC);
        foreach ($messages as $i => $m) {
            $messages[$i]['id']      = (int) $m['id'];
            $messages[$i]['is_read'] = (bool) $m['is_read'];
        }
        json_out(['success' => true, 'messages' => $messages, 'stats' => admin_stats($db)]);

    case 'message_read':
        require_post();
        $id = int_id($in);
        $read = filter_var($in['is_read'] ?? null, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($read === null) {
            json_error('Invalid value.');
        }
        $flag = $read ? 1 : 0;
        $stmt = $db->prepare('UPDATE contact_messages SET is_read = ? WHERE id = ?');
        $stmt->bind_param('ii', $flag, $id);
        $stmt->execute();
        $stmt->close();
        json_out(['success' => true, 'stats' => admin_stats($db)]);

    case 'products':
        $products = $db->query(
            'SELECT p.id, p.name, p.price, p.image, p.is_available, p.is_featured, c.name AS category
               FROM products p JOIN categories c ON c.id = p.category_id
              ORDER BY c.sort_order, p.sort_order, p.id'
        )->fetch_all(MYSQLI_ASSOC);
        foreach ($products as $i => $p) {
            $products[$i]['id']           = (int) $p['id'];
            $products[$i]['price']        = (float) $p['price'];
            $products[$i]['is_available'] = (bool) $p['is_available'];
            $products[$i]['is_featured']  = (bool) $p['is_featured'];
        }
        json_out(['success' => true, 'products' => $products, 'stats' => admin_stats($db)]);

    case 'product_update':
        require_post();
        $id = int_id($in);
        $sets = [];
        $types = '';
        $values = [];

        if (array_key_exists('price', $in)) {
            $price = filter_var($in['price'], FILTER_VALIDATE_FLOAT);
            if ($price === false || $price < 0.10 || $price > 9999.99) {
                json_error('Price must be between RM 0.10 and RM 9,999.99.');
            }
            $sets[] = 'price = ?';
            $types .= 's';
            $values[] = number_format($price, 2, '.', '');
        }
        foreach (['is_available', 'is_featured'] as $field) {
            if (array_key_exists($field, $in)) {
                $flag = filter_var($in[$field], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($flag === null) {
                    json_error('Invalid value.');
                }
                $sets[] = "$field = ?";
                $types .= 'i';
                $values[] = $flag ? 1 : 0;
            }
        }
        if (!$sets) {
            json_error('Nothing to update.');
        }

        $types .= 'i';
        $values[] = $id;
        $stmt = $db->prepare('UPDATE products SET ' . implode(', ', $sets) . ' WHERE id = ?');
        $stmt->bind_param($types, ...$values);
        $stmt->execute();
        $stmt->close();

        $stmt = $db->prepare('SELECT id, name, price, is_available, is_featured FROM products WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $p = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if (!$p) {
            json_error('Item not found.', 404);
        }
        json_out(['success' => true, 'product' => [
            'id'           => (int) $p['id'],
            'name'         => $p['name'],
            'price'        => (float) $p['price'],
            'is_available' => (bool) $p['is_available'],
            'is_featured'  => (bool) $p['is_featured'],
        ]]);

    default:
        json_error('Unknown action.', 404);
}
