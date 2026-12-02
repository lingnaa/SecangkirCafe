<?php
/*
 * POST api/order.php   (JSON body)
 * {
 *   "name": "...", "phone": "...", "email": "...",
 *   "order_type": "dine-in" | "takeaway" | "delivery",
 *   "table_no": "...",  (dine-in)
 *   "address": "...",   (delivery)
 *   "payment_method": "cash" | "online-banking" | "e-wallet",
 *   "notes": "...",
 *   "items": [ { "id": 3, "qty": 2 }, ... ]
 * }
 * Prices are always taken from the database, never from the browser.
 */

require __DIR__ . '/db.php';
require_method('POST');

const ORDER_TYPES     = ['dine-in', 'takeaway', 'delivery'];
const PAYMENT_METHODS = ['cash', 'online-banking', 'e-wallet'];
const MAX_QTY         = 50;

$in = read_json();
$errors = [];

// ---------- Customer details ----------
$name    = text_field($in, 'name', 100, true, $errors, 'Name');
$phone   = text_field($in, 'phone', 20, true, $errors, 'Phone number');
$email   = text_field($in, 'email', 150, false, $errors, 'Email');
$notes   = text_field($in, 'notes', 500, false, $errors, 'Notes');
$tableNo = null;
$address = null;

if ($phone !== null && !isset($errors['phone']) && !valid_phone($phone)) {
    $errors['phone'] = 'Please enter a valid phone number.';
}
if ($email !== null && !isset($errors['email']) && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors['email'] = 'Please enter a valid email address.';
}

$orderType = $in['order_type'] ?? '';
if (!in_array($orderType, ORDER_TYPES, true)) {
    $errors['order_type'] = 'Please choose dine-in, takeaway or delivery.';
} elseif ($orderType === 'dine-in') {
    $tableNo = text_field($in, 'table_no', 10, true, $errors, 'Table number');
} elseif ($orderType === 'delivery') {
    $address = text_field($in, 'address', 255, true, $errors, 'Delivery address');
}

$payment = $in['payment_method'] ?? '';
if (!in_array($payment, PAYMENT_METHODS, true)) {
    $errors['payment_method'] = 'Please choose a payment method.';
}

// ---------- Cart items ----------
$qtyById = [];
$items = $in['items'] ?? null;
if (!is_array($items) || count($items) === 0) {
    $errors['items'] = 'Your cart is empty.';
} else {
    foreach ($items as $item) {
        $id  = filter_var($item['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $qty = filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => MAX_QTY]]);
        if ($id === false || $qty === false) {
            $errors['items'] = 'Some items in your cart are not valid.';
            break;
        }
        $qtyById[$id] = min(MAX_QTY, ($qtyById[$id] ?? 0) + $qty);
    }
}

if ($errors) {
    json_error('Please check the highlighted fields.', 422, $errors);
}

// ---------- Look up real prices ----------
$db = db();
$ids = array_keys($qtyById);
$placeholders = implode(',', array_fill(0, count($ids), '?'));
$stmt = $db->prepare("SELECT id, name, price FROM products WHERE is_available = 1 AND id IN ($placeholders)");
$stmt->bind_param(str_repeat('i', count($ids)), ...$ids);
$stmt->execute();
$products = [];
foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $row) {
    $products[(int) $row['id']] = $row;
}
$stmt->close();

if (count($products) !== count($ids)) {
    json_error('Some items in your cart are no longer available. Please refresh your cart.', 409, [
        'items' => 'Some items are no longer available.',
    ]);
}

// Work in cents so totals never drift.
$lines = [];
$subtotalCents = 0;
foreach ($qtyById as $id => $qty) {
    $unitCents = (int) round($products[$id]['price'] * 100);
    $lineCents = $unitCents * $qty;
    $subtotalCents += $lineCents;
    $lines[] = [$id, $products[$id]['name'], $unitCents, $qty, $lineCents];
}
$feeCents   = $orderType === 'delivery' ? (int) round(DELIVERY_FEE * 100) : 0;
$totalCents = $subtotalCents + $feeCents;

$money = function (int $cents): string {
    return number_format($cents / 100, 2, '.', '');
};

// ---------- Save ----------
$db->begin_transaction();
try {
    $stmt = $db->prepare(
        'INSERT INTO orders
            (customer_name, phone, email, order_type, table_no, address, payment_method, notes, subtotal, delivery_fee, total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $subtotal = $money($subtotalCents);
    $fee      = $money($feeCents);
    $total    = $money($totalCents);
    $stmt->bind_param(
        'sssssssssss',
        $name, $phone, $email, $orderType, $tableNo, $address, $payment, $notes, $subtotal, $fee, $total
    );
    $stmt->execute();
    $orderId = $db->insert_id;
    $stmt->close();

    $stmt = $db->prepare(
        'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    foreach ($lines as [$pid, $pname, $unitCents, $qty, $lineCents]) {
        $unit = $money($unitCents);
        $line = $money($lineCents);
        $stmt->bind_param('iissis', $orderId, $pid, $pname, $unit, $qty, $line);
        $stmt->execute();
    }
    $stmt->close();

    // e.g. SC261202-0007
    $orderNo = sprintf('SC%s-%04d', date('ymd'), $orderId);
    $stmt = $db->prepare('UPDATE orders SET order_no = ? WHERE id = ?');
    $stmt->bind_param('si', $orderNo, $orderId);
    $stmt->execute();
    $stmt->close();

    $db->commit();
} catch (Throwable $e) {
    $db->rollback();
    throw $e;
}

json_out([
    'success'      => true,
    'message'      => 'Your order has been received.',
    'order_no'     => $orderNo,
    'order_type'   => $orderType,
    'subtotal'     => $subtotalCents / 100,
    'delivery_fee' => $feeCents / 100,
    'total'        => $totalCents / 100,
    'items'        => array_map(function ($l) {
        return ['name' => $l[1], 'qty' => $l[3], 'line_total' => $l[4] / 100];
    }, $lines),
], 201);
