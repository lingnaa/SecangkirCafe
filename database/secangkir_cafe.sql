-- =============================================================
--  Secangkir Cafe & Mart — database schema + menu data
--  Import in phpMyAdmin (Import tab) or let api/db.php install
--  it automatically the first time the website is opened.
--  Safe to re-run: tables use IF NOT EXISTS and data uses
--  INSERT IGNORE, so existing orders/messages are kept.
-- =============================================================

CREATE DATABASE IF NOT EXISTS `secangkir_cafe`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `secangkir_cafe`;

-- ---------- Menu ----------
CREATE TABLE IF NOT EXISTS categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(40)  NOT NULL UNIQUE,
  name        VARCHAR(60)  NOT NULL,
  sort_order  INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS products (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id   INT UNSIGNED NOT NULL,
  name          VARCHAR(100) NOT NULL,
  description   VARCHAR(255) NOT NULL DEFAULT '',
  price         DECIMAL(8,2) NOT NULL,
  image         VARCHAR(255) NOT NULL,
  is_featured   TINYINT(1)   NOT NULL DEFAULT 0,
  is_available  TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order    INT          NOT NULL DEFAULT 0,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Orders ----------
CREATE TABLE IF NOT EXISTS orders (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_no        VARCHAR(20)  NULL UNIQUE,
  customer_name   VARCHAR(100) NOT NULL,
  phone           VARCHAR(20)  NOT NULL,
  email           VARCHAR(150) NULL,
  order_type      ENUM('dine-in','takeaway','delivery') NOT NULL,
  table_no        VARCHAR(10)  NULL,
  address         VARCHAR(255) NULL,
  payment_method  ENUM('cash','online-banking','e-wallet') NOT NULL,
  notes           VARCHAR(500) NULL,
  subtotal        DECIMAL(10,2) NOT NULL,
  delivery_fee    DECIMAL(10,2) NOT NULL DEFAULT 0,
  total           DECIMAL(10,2) NOT NULL,
  status          ENUM('pending','preparing','ready','completed','cancelled') NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS order_items (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id      INT UNSIGNED NOT NULL,
  product_id    INT UNSIGNED NULL,
  product_name  VARCHAR(100) NOT NULL,
  unit_price    DECIMAL(8,2) NOT NULL,
  quantity      INT UNSIGNED NOT NULL,
  line_total    DECIMAL(10,2) NOT NULL,
  CONSTRAINT fk_items_order   FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Contact form ----------
CREATE TABLE IF NOT EXISTS contact_messages (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL,
  phone       VARCHAR(20)  NULL,
  subject     VARCHAR(100) NOT NULL,
  message     TEXT         NOT NULL,
  is_read     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Seed: categories ----------
INSERT IGNORE INTO categories (id, slug, name, sort_order) VALUES
(1,  'coffee',     'Coffee',     1),
(2,  'non-coffee', 'Non-Coffee', 2),
(3,  'frappe',     'Frappe',     3),
(4,  'rice',       'Rice',       4),
(5,  'noodles',    'Noodles',    5),
(6,  'pasta',      'Pasta',      6),
(7,  'western',    'Western',    7),
(8,  'set-meals',  'Set Meals',  8),
(9,  'soup',       'Soup',       9),
(10, 'snacks',     'Snacks',     10);

-- ---------- Seed: products (prices in RM — edit freely) ----------
INSERT IGNORE INTO products (id, category_id, name, description, price, image, is_featured, sort_order) VALUES
-- Coffee
(1,  1, 'Espresso',        'A rich, concentrated single shot with golden tiger-striped crema.',          5.90,  'image/1795789588661.jpg', 0, 1),
(2,  1, 'Americano',       'Bold espresso topped up with hot water. Clean, simple and strong.',          7.90,  'image/1795789588650.jpg', 0, 2),
(3,  1, 'Cafe Latte',      'Classic espresso with steamed milk and a glossy tulip latte art.',           9.90,  'image/1795789588639.jpg', 0, 3),
(4,  1, 'Cappuccino',      'Velvety espresso and foamed milk, finished with a dusting of cocoa.',        9.90,  'image/1795789588587.jpg', 0, 4),
(5,  1, 'Vanilla Latte',   'Creamy latte infused with vanilla, finished with delicate rosetta art.',     11.90, 'image/1795789588629.jpg', 0, 5),
(6,  1, 'Caramel Latte',   'Smooth latte with a criss-cross caramel drizzle and crumble sprinkle.',      11.90, 'image/1795789588607.jpg', 0, 6),
(7,  1, 'Hazelnut Latte',  'Nutty hazelnut latte with caramel lattice and toasted hazelnut crumbs.',     11.90, 'image/1795789588618.jpg', 0, 7),
(8,  1, 'Spanish Latte',   'Layers of sweet condensed milk, bold espresso and silky foam.',              12.90, 'image/1795789588597.jpg', 1, 8),
-- Non-Coffee
(9,  2, 'Iced Chocolate',               'Chilled chocolate milk over ice, piled high with chocolate cream.',   10.90, 'image/1795789588554.jpg', 0, 1),
(10, 2, 'Milo Dinosaur',                'Malaysia''s favourite iced Milo under a mountain of Milo powder.',     8.90,  'image/1795789588564.jpg', 1, 2),
(11, 2, 'Iced Lemon Tea',               'Refreshing black tea with lemon, crushed ice and a sprig of mint.',   6.90,  'image/1795789588576.jpg', 0, 3),
(12, 2, 'Iced Vanilla White Chocolate', 'Silky vanilla milk over ice, topped with cream and white choc curls.', 11.90, 'image/1795789588523.jpg', 0, 4),
(13, 2, 'Green Apple Mojito',           'Zesty green apple and mint cooler with crushed ice and apple slices.', 9.90,  'image/1795789588533.jpg', 0, 5),
(14, 2, 'Orange Calamansi Cooler',      'Pulpy orange and calamansi refresher with zest and fresh mint.',      9.90,  'image/1795789588544.jpg', 0, 6),
-- Frappe
(15, 3, 'Strawberry Frappe',     'Creamy strawberry blend with whipped cream and strawberry crumble.', 13.90, 'image/1795789588501.jpg', 1, 1),
(16, 3, 'Chocolate Chip Frappe', 'Rich chocolate blend with choc chips, whipped cream and drizzle.',    13.90, 'image/1795789588512.jpg', 0, 2),
-- Rice
(17, 4, 'Nasi Goreng Chicken Chop',      'Wok-fried rice with a grilled chicken chop glazed in rich BBQ sauce.',     14.90, 'image/No backgroud/nasi1-removebg-preview.png', 0, 1),
(18, 4, 'Nasi Goreng Ayam Black Pepper', 'Fried rice topped with tender chicken in peppery black pepper sauce.',     13.90, 'image/No backgroud/nasi2-removebg-preview.png', 0, 2),
(19, 4, 'Nasi Goreng Kampung',           'Village-style fried rice with anchovies, kangkung and a chilli kick.',     9.90,  'image/No backgroud/nasi3-removebg-preview.png', 1, 3),
(20, 4, 'Nasi Goreng Cina',              'Light, fragrant egg fried rice with carrots and long beans.',              8.90,  'image/No backgroud/nasi4-removebg-preview.png', 0, 4),
-- Noodles
(21, 5, 'Mee Goreng Mamak', 'Yellow noodles stir-fried mamak-style, served with a squeeze of lime.', 8.90, 'image/No backgroud/mee1-removebg-preview.png', 0, 1),
(22, 5, 'Kuey Teow Goreng', 'Flat rice noodles wok-fried with chilli paste, egg and greens.',        8.90, 'image/No backgroud/mee2-removebg-preview.png', 0, 2),
-- Pasta
(23, 6, 'Spaghetti Chicken Marinara', 'Spaghetti in slow-cooked tomato sauce with tender chicken and parsley.', 14.90, 'image/No backgroud/pasta1-removebg-preview.png', 0, 1),
(24, 6, 'Spaghetti Carbonara',        'Creamy carbonara with beef bacon, mushrooms and a golden egg yolk.',     15.90, 'image/No backgroud/pasta2-removebg-preview.png', 1, 2),
(25, 6, 'Seafood Aglio Olio',         'Garlic-chilli olive oil spaghetti with prawns, squid and mussels.',      18.90, 'image/No backgroud/pasta3-removebg-preview.png', 0, 3),
(26, 6, 'Spaghetti Bolognese',        'Classic minced beef ragu over spaghetti with parmesan and parsley.',     14.90, 'image/No backgroud/pasta4-removebg-preview.png', 0, 4),
(27, 6, 'Spaghetti Meatball',         'Juicy beef meatballs simmered in tomato sauce on spaghetti.',            15.90, 'image/No backgroud/pasta5-removebg-preview.png', 0, 5),
(28, 6, 'Salted Egg Chicken Pasta',   'Crispy chicken in creamy salted egg sauce with curry leaves and chilli.', 16.90, 'image/No backgroud/pasta6-removebg-preview.png', 0, 6),
-- Western
(29, 7, 'Chicken Chop Mushroom Sauce', 'Chicken chop smothered in mushroom sauce, with coleslaw and potatoes.', 16.90, 'image/No backgroud/western1-removebg-preview.png', 1, 1),
(30, 7, 'Grilled Chicken BBQ',         'Char-grilled chicken glazed in smoky BBQ sauce with coleslaw.',         16.90, 'image/No backgroud/western2-removebg-preview.png', 0, 2),
(31, 7, 'Fish & Chips',                'Golden crumbed fish fillet with tartar sauce, lemon and coleslaw.',     17.90, 'image/No backgroud/western3-removebg-preview.png', 0, 3),
-- Set Meals
(32, 8, 'Set Ayam Penyet',      'Smashed fried chicken with spicy sambal merah and steamed rice.',        14.90, 'image/No backgroud/set1-removebg-preview.png', 0, 1),
(33, 8, 'Set Ayam Bakar',       'Grilled chicken with tempeh, sambal hijau, ulam and fragrant rice.',     15.90, 'image/No backgroud/set2-removebg-preview.png', 1, 2),
(34, 8, 'Set Nasi Ayam Butter', 'Crispy chicken in creamy butter sauce with curry leaves, served with rice.', 13.90, 'image/No backgroud/set3-removebg-preview.png', 0, 3),
-- Soup
(35, 9, 'Tom Yam Seafood', 'Hot and sour broth with prawns, squid, lemongrass and lime leaves.', 12.90, 'image/No backgroud/soup1-removebg-preview.png', 0, 1),
(36, 9, 'Sup Daging',      'Comforting spiced beef soup with carrots, celery and coriander.',    12.90, 'image/No backgroud/soup2-removebg-preview.png', 0, 2),
-- Snacks
(37, 10, 'Cheesy Chicken Balls', 'Crispy chicken balls drizzled with warm cheese sauce.',          8.90, 'image/No backgroud/snake1-removebg-preview.png', 0, 1),
(38, 10, 'Crispy Chicken Balls', 'Golden fried chicken balls — perfect for sharing.',              7.90, 'image/No backgroud/snake2-removebg-preview.png', 0, 2),
(39, 10, 'Samosa',               'Crispy triangle pastries with spiced filling and chilli dip.',   5.90, 'image/No backgroud/snack3-removebg-preview.png', 0, 3),
(40, 10, 'Potato Wedges',        'Seasoned skin-on wedges with ketchup and herby mayo.',           7.90, 'image/No backgroud/snack4-removebg-preview.png', 0, 4),
(41, 10, 'French Fries',         'Classic golden fries served with ketchup.',                      6.90, 'image/No backgroud/snack5-removebg-preview.png', 0, 5),
(42, 10, 'Popia Goreng',         'Crispy fried spring rolls filled with vegetables.',              5.90, 'image/No backgroud/snack6-removebg-preview.png', 0, 6),
(43, 10, 'Karipap Pusing',       'Flaky spiral curry puffs with a spiced potato filling.',         5.90, 'image/No backgroud/snack7-removebg-preview.png', 1, 7),
(44, 10, 'Fried Fish Cake',      'Crispy fish cake slices with sweet chilli sauce.',               6.90, 'image/No backgroud/snack8-removebg-preview.png', 0, 8),
(45, 10, 'Cajun Fries',          'Golden fries tossed in a smoky cajun spice mix.',                8.90, 'image/No backgroud/snack9-removebg-preview.png', 0, 9);
