UPDATE roles
SET permissions = JSON_MERGE_PRESERVE(
    permissions,
    JSON_ARRAY('cities.add', 'cities.edit', 'cities.delete')
)
WHERE slug = 'admin'
  AND (
    NOT JSON_CONTAINS(permissions, JSON_QUOTE('cities.add'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('cities.edit'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('cities.delete'))
  );

SET @cities_image_url_migration = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE cities ADD COLUMN image_url VARCHAR(500) NULL AFTER description',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'cities'
      AND COLUMN_NAME = 'image_url'
);
PREPARE cities_image_url_stmt FROM @cities_image_url_migration;
EXECUTE cities_image_url_stmt;
DEALLOCATE PREPARE cities_image_url_stmt;

SET @cities_image_public_id_migration = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE cities ADD COLUMN image_public_id VARCHAR(255) NULL AFTER image_url',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'cities'
      AND COLUMN_NAME = 'image_public_id'
);
PREPARE cities_image_public_id_stmt FROM @cities_image_public_id_migration;
EXECUTE cities_image_public_id_stmt;
DEALLOCATE PREPARE cities_image_public_id_stmt;
