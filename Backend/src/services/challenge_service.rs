use crate::{
    domain::{
        activity_type::ActivityType,
        challenge_type::ChallengeType,
        challenge_duration::ChallengeDuration,
        challenge::Challenge,
    },
    state::app_state::AppState,
};

use uuid::Uuid;


pub struct ChallengeService;


impl ChallengeService {

    // =================================================
    // CALCULATE END DATE
    // =================================================

    pub fn calculate_end_date(
        start: i64,
        duration: ChallengeDuration,
    ) -> i64 {

        match duration {

            ChallengeDuration::Day =>
                start + 86400000,

            ChallengeDuration::Week =>
                start + 7 * 86400000,

            ChallengeDuration::Month =>
                start + 30 * 86400000,

            ChallengeDuration::Year =>
                start + 365 * 86400000,

            ChallengeDuration::Custom =>
                start,
        }
    }


    // =================================================
    // UPDATE SCORE
    // =================================================

    pub fn update(
        state: &AppState,
        user_id: Uuid,
        activity_type: ActivityType,
        points: u32,
    ) {

        let Some(user_challenges) =
            state.user_challenges.get(&user_id)
        else {
            return;
        };

        for user_challenge in user_challenges.iter() {

            let Some(challenge) =
                state.challenges.get(
                    &user_challenge.challenge_id
                )
            else {
                continue;
            };

            if !Self::matches(
                &challenge.challenge_type,
                &activity_type
            ) {
                continue;
            }

            let mut entry = state
                .challenge_scores
                .entry(
                    user_challenge.challenge_id
                )
                .or_insert_with(Default::default);

            let mut score =
                entry.entry(user_id)
                    .or_insert(0);

            *score += points;

            println!(
                "[CHALLENGE UPDATED] c={} user={} +{} => {}",
                user_challenge.challenge_id,
                user_id,
                points,
                *score
            );
        }
    }


    // =================================================
    // UPDATE CHALLENGE
    // =================================================

    pub async fn update_challenge(
        state: &AppState,
        challenge_id: Uuid,
        title: String,
        challenge_type: ChallengeType,
        duration: ChallengeDuration,
        start_date: i64,
        end_date: i64,
    ) -> Result<Challenge, sqlx::Error> {

        sqlx::query!(
            r#"
            UPDATE challenges
            SET
                title = $1,
                challenge_type = $2,
                duration = $3,
                start_date = $4,
                end_date = $5
            WHERE id = $6
            "#,
            title,
            format!("{:?}", challenge_type),
            format!("{:?}", duration),
            start_date,
            end_date,
            challenge_id
        )
        .execute(&state.db)
        .await?;


        Self::get_by_id(
            state,
            challenge_id
        )
        .await
        .ok_or(sqlx::Error::RowNotFound)
    }


    // =================================================
    // GET ALL
    // =================================================

    pub async fn get_all(
        state: &AppState,
    ) -> Vec<Challenge> {

        let rows = sqlx::query_as!(
            Challenge,
            r#"
            SELECT
                id,
                title,
                challenge_type,
                duration,
                start_date,
                end_date,
                created_by,
                created_at
            FROM challenges
            ORDER BY created_at DESC
            "#
        )
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        rows
    }


    // =================================================
    // GET BY ID
    // =================================================

    pub async fn get_by_id(
        state: &AppState,
        challenge_id: Uuid,
    ) -> Option<Challenge> {

        sqlx::query_as!(
            Challenge,
            r#"
            SELECT
                id,
                title,
                challenge_type,
                duration,
                start_date,
                end_date,
                created_by,
                created_at
            FROM challenges
            WHERE id = $1
            "#,
            challenge_id
        )
        .fetch_optional(&state.db)
        .await
        .ok()
        .flatten()
    }


    // =================================================
    // MATCH ACTIVITY
    // =================================================

    fn matches(
        challenge_type: &ChallengeType,
        activity_type: &ActivityType
    ) -> bool {

        match challenge_type {

            ChallengeType::Study =>
                matches!(
                    activity_type,
                    ActivityType::Study
                ),

            ChallengeType::Training =>
                matches!(
                    activity_type,
                    ActivityType::Training
                ),

            ChallengeType::Mixed =>
                true,
        }
    }


    // =================================================
    // PARTICIPANTS
    // =================================================

    pub async fn get_participants(
        state: &AppState,
        challenge_id: Uuid,
    ) -> Vec<Uuid> {

        sqlx::query_scalar!(
            r#"
            SELECT user_id
            FROM user_challenges
            WHERE challenge_id = $1
            "#,
            challenge_id
        )
        .fetch_all(&state.db)
        .await
        .unwrap_or_default()
    }


    // =================================================
    // IS USER JOINED
    // =================================================

    pub async fn is_user_joined(
        state: &AppState,
        user_id: Uuid,
        challenge_id: Uuid,
    ) -> bool {

        sqlx::query_scalar!(
            r#"
            SELECT EXISTS(
                SELECT 1
                FROM user_challenges
                WHERE user_id = $1
                AND challenge_id = $2
            ) AS "exists!"
            "#,
            user_id,
            challenge_id
        )
        .fetch_one(&state.db)
        .await
        .unwrap_or(false)
    }
}