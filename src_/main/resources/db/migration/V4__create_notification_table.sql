CREATE TABLE notifications (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID         NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    actor_id     UUID,                      -- null لو إشعار سيستم
    type         VARCHAR(40)  NOT NULL,     -- POST_COMMENTED, POST_REACTED, ACCOUNT_FOLLOWED...
    target_type  VARCHAR(20)  NOT NULL,     -- POST | COMMENT | ACCOUNT (الشاشة اللي تتفتح)
    target_id    UUID         NOT NULL,
    dedupe_key   VARCHAR(200) NOT NULL,     -- كل نوع بيحدد مفتاحه
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    read_at      TIMESTAMPTZ,
    CONSTRAINT uq_notification_dedupe UNIQUE (recipient_id, dedupe_key)
);

CREATE INDEX idx_notifications_inbox ON notifications (recipient_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (recipient_id) WHERE read_at IS NULL;