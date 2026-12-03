UPDATE cities
SET is_active = 1
WHERE name = 'Global';

INSERT INTO cities (name, state, country, code, is_active)
SELECT 'Global', 'Global', 'India', 'GLOBAL', 1
WHERE NOT EXISTS (
    SELECT 1 FROM cities WHERE name = 'Global'
);
