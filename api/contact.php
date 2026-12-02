<?php
/*
 * POST api/contact.php   (JSON body)
 * { "name": "...", "email": "...", "phone": "...", "subject": "...", "message": "..." }
 */

require __DIR__ . '/db.php';
require_method('POST');

const SUBJECTS = ['General enquiry', 'Feedback', 'Event / group booking', 'Catering', 'Other'];

$in = read_json();
$errors = [];

$name    = text_field($in, 'name', 100, true, $errors, 'Name');
$email   = text_field($in, 'email', 150, true, $errors, 'Email');
$phone   = text_field($in, 'phone', 20, false, $errors, 'Phone number');
$subject = text_field($in, 'subject', 100, true, $errors, 'Subject');
$message = text_field($in, 'message', 2000, true, $errors, 'Message');

if ($email !== null && !isset($errors['email']) && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors['email'] = 'Please enter a valid email address.';
}
if ($phone !== null && !isset($errors['phone']) && !valid_phone($phone)) {
    $errors['phone'] = 'Please enter a valid phone number.';
}
if ($subject !== null && !in_array($subject, SUBJECTS, true)) {
    $errors['subject'] = 'Please choose a subject.';
}
if ($message !== null && !isset($errors['message']) && str_len($message) < 10) {
    $errors['message'] = 'Please write at least 10 characters.';
}

if ($errors) {
    json_error('Please check the highlighted fields.', 422, $errors);
}

$stmt = db()->prepare(
    'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
);
$stmt->bind_param('sssss', $name, $email, $phone, $subject, $message);
$stmt->execute();
$stmt->close();

json_out([
    'success' => true,
    'message' => 'Thanks for reaching out! We will get back to you soon.',
], 201);
