UPDATE auth.users 
SET encrypted_password = crypt('Granger1911!', gen_salt('bf')),
    updated_at = now()
WHERE email = 'nikkiip808@gmail.com';