UPDATE roles
SET permissions = JSON_MERGE_PRESERVE(
    permissions,
    JSON_ARRAY('users.add', 'users.edit', 'users.delete')
)
WHERE slug = 'admin'
  AND (
    NOT JSON_CONTAINS(permissions, JSON_QUOTE('users.add'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('users.edit'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('users.delete'))
  );

UPDATE roles
SET permissions = JSON_REMOVE(
    permissions,
    JSON_UNQUOTE(JSON_SEARCH(permissions, 'one', 'users.manage'))
)
WHERE JSON_CONTAINS(permissions, JSON_QUOTE('users.manage'));

SET @users_avatar_url_migration = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL AFTER full_name',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'avatar_url'
);
PREPARE users_avatar_url_stmt FROM @users_avatar_url_migration;
EXECUTE users_avatar_url_stmt;
DEALLOCATE PREPARE users_avatar_url_stmt;

SET @users_avatar_public_id_migration = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE users ADD COLUMN avatar_public_id VARCHAR(255) NULL AFTER avatar_url',
        'SELECT 1'
    )
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'avatar_public_id'
);
PREPARE users_avatar_public_id_stmt FROM @users_avatar_public_id_migration;
EXECUTE users_avatar_public_id_stmt;
DEALLOCATE PREPARE users_avatar_public_id_stmt;
