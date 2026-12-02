<?php
/*
 * GET api/products.php
 * Returns the menu: categories, available products and order settings.
 */

require __DIR__ . '/db.php';
require_method('GET');

$db = db();

$categories = $db->query(
    'SELECT slug, name FROM categories ORDER BY sort_order, id'
)->fetch_all(MYSQLI_ASSOC);

$rows = $db->query(
    'SELECT p.id, p.name, p.description, p.price, p.image, p.is_featured, c.slug AS category
       FROM products p
       JOIN categories c ON c.id = p.category_id
      WHERE p.is_available = 1
      ORDER BY c.sort_order, p.sort_order, p.id'
)->fetch_all(MYSQLI_ASSOC);

$products = array_map(function ($r) {
    return [
        'id'          => (int) $r['id'],
        'name'        => $r['name'],
        'description' => $r['description'],
        'price'       => (float) $r['price'],
        'image'       => $r['image'],
        'featured'    => (bool) $r['is_featured'],
        'category'    => $r['category'],
    ];
}, $rows);

json_out([
    'success'    => true,
    'categories' => $categories,
    'products'   => $products,
    'settings'   => ['delivery_fee' => (float) DELIVERY_FEE],
]);
