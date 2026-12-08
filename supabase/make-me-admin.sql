-- Run this AFTER you have created your account in the app.
-- Replace the email below with the one you signed up with, then press Run.
update public.profiles set role = 'admin' where email = 'you@example.com';
