UPDATE roles
SET permissions = JSON_REMOVE(
    permissions,
    JSON_UNQUOTE(JSON_SEARCH(permissions, 'one', 'dashboard.view'))
)
WHERE JSON_CONTAINS(permissions, JSON_QUOTE('dashboard.view'));
