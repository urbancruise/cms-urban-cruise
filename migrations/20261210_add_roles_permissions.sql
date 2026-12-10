UPDATE roles
SET permissions = JSON_REMOVE(
    permissions,
    JSON_UNQUOTE(JSON_SEARCH(permissions, 'one', 'roles.manage'))
)
WHERE JSON_CONTAINS(permissions, JSON_QUOTE('roles.manage'));

UPDATE roles
SET permissions = JSON_MERGE_PRESERVE(
    permissions,
    JSON_ARRAY('roles.add', 'roles.edit', 'roles.delete')
)
WHERE slug = 'admin'
  AND (
    NOT JSON_CONTAINS(permissions, JSON_QUOTE('roles.add'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('roles.edit'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('roles.delete'))
  );
