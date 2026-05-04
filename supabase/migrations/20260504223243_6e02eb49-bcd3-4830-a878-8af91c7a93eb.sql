DO $$
DECLARE
  rec RECORD;
BEGIN
  SELECT id, email, email_confirmed_at, banned_until, deleted_at, 
         left(encrypted_password, 7) as pw_prefix, length(encrypted_password) as pw_len
  INTO rec
  FROM auth.users WHERE email = 'nikkiip808@gmail.com';
  RAISE NOTICE 'User: % | confirmed: % | banned: % | deleted: % | pw_prefix: % | pw_len: %', 
    rec.id, rec.email_confirmed_at, rec.banned_until, rec.deleted_at, rec.pw_prefix, rec.pw_len;
END $$;