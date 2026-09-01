-- Add migration script here
CREATE TABLE activity_events (
    id UUID PRIMARY KEY,

    user_id UUID NOT NULL,

    activity_type TEXT NOT NULL,

    minutes INT NOT NULL,
    intensity INT NOT NULL DEFAULT 1,

    points BIGINT NOT NULL,

    created_at BIGINT NOT NULL,

    CONSTRAINT fk_activity_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);