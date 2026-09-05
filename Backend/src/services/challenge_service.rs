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
use bcrypt::{hash, verify, DEFAULT_COST};
use chrono::Utc;


pub struct ChallengeService;

#[derive(Debug)]
pub enum CreateChallengeError {
    PasswordTooShort,
    PasswordHashFailed,
    Database,
}

#[derive(Debug)]
pub enum JoinChallengeError {
    ChallengeNotFound,
    PasswordRequired,
    InvalidPassword,
    AlreadyJoined,
    Database,
}


impl ChallengeService {

    pub async fn create_challenge(
        state: &AppState,
        creator_id: Uuid,
        title: String,
        challenge_type: ChallengeType,
        duration: ChallengeDuration,
        start_date: Option<i64>,
        end_date: Option<i64>,
        password: Option<String>,
    ) -> Result<Uuid, CreateChallengeError> {
        let start = start_date
            .unwrap_or_else(|| Utc::now().timestamp_millis());

        let end = match &duration {
            ChallengeDuration::Custom => end_date.unwrap_or(start),
            _ => Self::calculate_end_date(start, duration.clone()),
        };

        let join_password_hash = match password {
            Some(password) if !password.trim().is_empty() => {
                let password = password.trim();

                if password.chars().count() < 4 {
                    return Err(CreateChallengeError::PasswordTooShort);
                }

                Some(
                    hash(password, DEFAULT_COST)
                        .map_err(|_| CreateChallengeError::PasswordHashFailed)?
                )
            }
            _ => None,
        };

        let challenge = Challenge {
            id: Uuid::new_v4(),
            title,
            challenge_type,
            duration,
            start_date: start,
            end_date: end,
            created_by: creator_id,
            created_at: Utc::now().timestamp_millis(),
        };

        sqlx::query!(
            r#"
            INSERT INTO challenges (
                id, title, challenge_type, duration,
                start_date, end_date, created_by, created_at,
                join_password_hash
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
            "#,
            challenge.id,
            challenge.title,
            format!("{:?}", challenge.challenge_type),
            format!("{:?}", challenge.duration),
            challenge.start_date,
            challenge.end_date,
            challenge.created_by,
            challenge.created_at,
            join_password_hash
        )
        .execute(&state.db)
        .await
        .map_err(|error| {
            eprintln!("[CHALLENGE CREATE ERROR] {:?}", error);
            CreateChallengeError::Database
        })?;

        Ok(challenge.id)
    }

    pub async fn join_challenge(
        state: &AppState,
        user_id: Uuid,
        challenge_id: Uuid,
        password: Option<String>,
    ) -> Result<(), JoinChallengeError> {
        let password_hash = sqlx::query_scalar!(
            r#"
            SELECT join_password_hash
            FROM challenges
            WHERE id = $1
            "#,
            challenge_id
        )
        .fetch_optional(&state.db)
        .await
        .map_err(|error| {
            eprintln!("[CHALLENGE JOIN LOOKUP ERROR] {:?}", error);
            JoinChallengeError::Database
        })?
        .ok_or(JoinChallengeError::ChallengeNotFound)?;

        if let Some(password_hash) = password_hash {
            let supplied_password = password
                .as_deref()
                .filter(|value| !value.is_empty())
                .ok_or(JoinChallengeError::PasswordRequired)?;

            if !verify(supplied_password, &password_hash).unwrap_or(false) {
                return Err(JoinChallengeError::InvalidPassword);
            }
        }

        if Self::is_user_joined(state, user_id, challenge_id).await {
            return Err(JoinChallengeError::AlreadyJoined);
        }

        sqlx::query!(
            r#"
            INSERT INTO user_challenges (user_id, challenge_id, joined_at)
            VALUES ($1, $2, $3)
            "#,
            user_id,
            challenge_id,
            Utc::now().timestamp_millis()
        )
        .execute(&state.db)
        .await
        .map_err(|error| {
            eprintln!("[CHALLENGE JOIN ERROR] {:?}", error);
            JoinChallengeError::Database
        })?;

        Ok(())
    }

    pub async fn is_password_protected(
        state: &AppState,
        challenge_id: Uuid,
    ) -> bool {
        sqlx::query_scalar!(
            r#"
            SELECT join_password_hash IS NOT NULL AS "protected!"
            FROM challenges
            WHERE id = $1
            "#,
            challenge_id
        )
        .fetch_optional(&state.db)
        .await
        .ok()
        .flatten()
        .unwrap_or(false)
    }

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
