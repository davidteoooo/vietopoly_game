CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    display_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS player_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    selected_character TEXT NOT NULL DEFAULT 'traveler',
    total_matches INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    coins BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code TEXT,
    mode TEXT NOT NULL CHECK (mode IN ('offline', 'online')),
    status TEXT NOT NULL CHECK (status IN ('running', 'finished', 'abandoned')),
    seed TEXT NOT NULL,
    winner_player_id TEXT,
    final_state JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS match_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_slot INTEGER NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    runtime_player_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    character_id TEXT NOT NULL,
    is_bot BOOLEAN NOT NULL DEFAULT false,
    final_cash INTEGER,
    final_net_worth INTEGER
);

CREATE TABLE IF NOT EXISTS match_turns (
    id BIGSERIAL PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    turn_number INTEGER NOT NULL,
    actor_player_id TEXT NOT NULL,
    action_type TEXT NOT NULL,
    action_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    resulting_state JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(match_id, turn_number, actor_player_id, action_type, created_at)
);

CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
CREATE INDEX IF NOT EXISTS idx_match_turns_match_turn ON match_turns(match_id, turn_number);

-- v2.0 future PostgreSQL migration targets. The current free demo persists these as JSON files,
-- but these tables show the production-ready shape for reports/demo documentation.
CREATE TABLE IF NOT EXISTS leaderboard_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_key TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    is_bot BOOLEAN NOT NULL DEFAULT false,
    games INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    bankrupts INTEGER NOT NULL DEFAULT 0,
    avg_net_worth INTEGER NOT NULL DEFAULT 0,
    best_net_worth INTEGER NOT NULL DEFAULT 0,
    win_rate INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type TEXT NOT NULL,
    detail JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS match_replay_events (
    id BIGSERIAL PRIMARY KEY,
    room_code TEXT NOT NULL,
    match_id TEXT,
    seq INTEGER NOT NULL,
    actor_player_id TEXT,
    actor_name TEXT,
    source TEXT CHECK (source IN ('human', 'bot', 'admin')),
    action_type TEXT NOT NULL,
    compact_before JSONB,
    compact_after JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
