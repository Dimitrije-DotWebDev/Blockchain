-- Add migration script here
-- User table
CREATE TABLE users (
    id UUID PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,

    -- AUTH
    password_hash TEXT NOT NULL,

    -- ROLE
    role TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    -- SCORING
    total_points BIGINT NOT NULL DEFAULT 0,
    streak_days INT NOT NULL DEFAULT 0,

    -- WEB3 (future)
    wallet_address TEXT,
    wallet_verified BOOLEAN NOT NULL DEFAULT FALSE,

    created_at BIGINT NOT NULL
);

-- Chalenges table
CREATE TABLE challenges (
    id UUID PRIMARY KEY,
    title TEXT NOT NULL,

    challenge_type TEXT NOT NULL,
    duration TEXT NOT NULL,

    start_date BIGINT NOT NULL,
    end_date BIGINT NOT NULL,

    created_by UUID NOT NULL,

    created_at BIGINT NOT NULL,

    CONSTRAINT fk_challenges_user
        FOREIGN KEY (created_by)
        REFERENCES users (id)
        ON DELETE CASCADE
);

-- User-challenge table
CREATE TABLE user_challenges (
    user_id UUID NOT NULL,
    challenge_id UUID NOT NULL,
    joined_at BIGINT NOT NULL,

    PRIMARY KEY (user_id, challenge_id),

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (challenge_id)
        REFERENCES challenges(id)
        ON DELETE CASCADE
);

-- challenge-scores
CREATE TABLE challenge_scores (
    challenge_id TEXT NOT NULL,
    user_id BIGINT NOT NULL,
    score INT NOT NULL DEFAULT 0
);