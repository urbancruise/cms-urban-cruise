UPDATE roles
SET permissions = JSON_MERGE_PRESERVE(
    permissions,
    JSON_ARRAY('chatbot.chat.view', 'chatbot.video.view')
)
WHERE JSON_CONTAINS(permissions, JSON_QUOTE('chatbot.manage'))
  AND (
    NOT JSON_CONTAINS(permissions, JSON_QUOTE('chatbot.chat.view'))
    OR NOT JSON_CONTAINS(permissions, JSON_QUOTE('chatbot.video.view'))
  );
