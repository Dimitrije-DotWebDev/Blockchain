use crate::state::app_state::AppState;
use uuid::Uuid;

pub struct LeaderboardEntry {
    pub user_id: Uuid,
    pub username: String,
    pub score: i64,
}

pub struct LeaderboardService;

impl LeaderboardService {
    pub async fn get_leaderboard(
        state: &AppState,
        challenge_id: Uuid,
        limit: usize,
    ) -> Vec<LeaderboardEntry> {

        // 1. Get challenge metadata
        let challenge = sqlx::query!(
            r#"
            SELECT start_date, end_date, challenge_type
            FROM challenges
            WHERE id = $1
            "#,
            challenge_id
        )
        .fetch_one(&state.db)
        .await
        .unwrap();

        // 2. Build conditional filter
        let activity_filter = if challenge.challenge_type == "Mixed" {
            None
        } else {
            Some(challenge.challenge_type)
        };

        // 3. Get leaderboard
        let rows = sqlx::query!(
            r#"
            SELECT
                ae.user_id AS user_id,
                u.username AS username,
                SUM(ae.points)::BIGINT AS score
            FROM activity_events ae

            JOIN user_challenges uc
                ON uc.user_id = ae.user_id
                AND uc.challenge_id = $1

            JOIN challenges c
                ON c.id = uc.challenge_id

            JOIN users u
                ON u.id = ae.user_id

            WHERE ae.created_at BETWEEN c.start_date AND c.end_date
            AND ($2::text IS NULL OR ae.activity_type = $2)

            GROUP BY
                ae.user_id,
                u.username

            ORDER BY score DESC

            LIMIT $3
            "#,
            challenge_id,
            activity_filter,
            limit as i64
        )
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        rows.into_iter()
            .map(|r| LeaderboardEntry {
                user_id: r.user_id,
                username: r.username,
                score: r.score.unwrap_or(0),
            })
            .collect()
    }
}