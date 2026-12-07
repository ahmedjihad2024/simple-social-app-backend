CREATE TABLE notification_jobs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type            VARCHAR(40) NOT NULL,                    -- COMMENT_CREATED ...
    actor_id        UUID        NOT NULL,                    -- مين عمل الحدث
    subject_id      UUID        NOT NULL,                    -- الحاجة اللي حصلت (commentId مثلًا)
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING | DONE | FAILED
    attempts        INT         NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_error      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at    TIMESTAMPTZ
);

CREATE INDEX idx_notification_jobs_pending
    ON notification_jobs (next_attempt_at)
    WHERE status = 'PENDING';