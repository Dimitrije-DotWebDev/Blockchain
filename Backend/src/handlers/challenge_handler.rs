use axum::{
    extract::{State, Extension, Path},
    Json,
};

use crate::{
    state::app_state::AppState,
    domain::{
        jwt::Claims,
        challenge::Challenge,
        challenge_type::ChallengeType,
        challenge_duration::ChallengeDuration,
    },
    services::challenge_service::ChallengeService,
};

use uuid::Uuid;
use serde::{Serialize, Deserialize};
use chrono::Utc;

use axum::http::StatusCode;


// =================================================
// DTOs
// =================================================

#[derive(Debug, Deserialize)]
pub struct JoinChallengeRequest {
    pub challenge_id: String,
}


#[derive(Debug, Deserialize)]
pub struct CreateChallengeRequest {
    pub title: String,
    pub challenge_type: ChallengeType,
    pub duration: ChallengeDuration,
    pub start_date: Option<i64>,
    pub end_date: Option<i64>,
}


#[derive(Debug, Deserialize)]
pub struct UpdateChallengeRequest {
    pub title: String,
    pub challenge_type: ChallengeType,
    pub duration: ChallengeDuration,
    pub start_date: Option<i64>,
    pub end_date: Option<i64>,
}


#[derive(Debug, Serialize)]
pub struct ChallengeDto {
    pub id: Uuid,
    pub title: String,
    pub challenge_type: String,
    pub duration: String,
    pub start_date: i64,
    pub end_date: i64,
    pub created_by: Uuid,
    pub participants: Vec<Uuid>,
    pub is_joined: bool,
}


// =================================================
// CREATE CHALLENGE
// =================================================

pub async fn create_challenge(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<CreateChallengeRequest>,
) -> String {

    let start = payload
        .start_date
        .unwrap_or_else(|| Utc::now().timestamp_millis());

    let end = match &payload.duration {
        ChallengeDuration::Custom =>
            payload.end_date.unwrap_or(start),
        _ =>
            ChallengeService::calculate_end_date(
                start,
                payload.duration.clone(),
            ),
    };

    let creator_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid user UUID in JWT");

    let challenge = Challenge {
        id: Uuid::new_v4(),
        title: payload.title,
        challenge_type: payload.challenge_type,
        duration: payload.duration,
        start_date: start,
        end_date: end,
        created_by: creator_id,
        created_at: Utc::now().timestamp_millis(),
    };

    sqlx::query!(
        r#"
        INSERT INTO challenges (
            id,
            title,
            challenge_type,
            duration,
            start_date,
            end_date,
            created_by,
            created_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        "#,
        challenge.id,
        challenge.title,
        format!("{:?}", challenge.challenge_type),
        format!("{:?}", challenge.duration),
        challenge.start_date,
        challenge.end_date,
        challenge.created_by,
        challenge.created_at
    )
    .execute(&state.db)
    .await
    .expect("Failed to create challenge");

    println!(
        "[CHALLENGE CREATED] id={} by={}",
        challenge.id,
        creator_id
    );

    challenge.id.to_string()
}


// =================================================
// UPDATE CHALLENGE
// =================================================

pub async fn update_challenge(
    Path(challenge_id): Path<Uuid>,
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<UpdateChallengeRequest>,
) -> Result<Json<ChallengeDto>, StatusCode> {

    // ---------------------------------------------
    // CURRENT USER
    // ---------------------------------------------

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;


    // ---------------------------------------------
    // GET CHALLENGE
    // ---------------------------------------------

    let Some(challenge) =
        ChallengeService::get_by_id(
            &state,
            challenge_id,
        )
        .await
    else {
        return Err(StatusCode::NOT_FOUND);
    };


    // ---------------------------------------------
    // CHECK CREATOR
    // ---------------------------------------------

    if challenge.created_by != user_id {

        println!(
            "[CHALLENGE UPDATE DENIED] user={} challenge={} creator={}",
            user_id,
            challenge_id,
            challenge.created_by
        );

        return Err(StatusCode::FORBIDDEN);
    }


    // ---------------------------------------------
    // START DATE
    // ---------------------------------------------

    let start = payload
        .start_date
        .unwrap_or(challenge.start_date);


    // ---------------------------------------------
    // END DATE
    // ---------------------------------------------

    let end = match &payload.duration {
        ChallengeDuration::Custom =>
            payload.end_date.unwrap_or(challenge.end_date),
        _ =>
            ChallengeService::calculate_end_date(
                start,
                payload.duration.clone(),
            ),
    };


    // ---------------------------------------------
    // UPDATE DATABASE
    // ---------------------------------------------

    let updated =
        ChallengeService::update_challenge(
            &state,
            challenge_id,
            payload.title,
            payload.challenge_type,
            payload.duration,
            start,
            end,
        )
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;


    // ---------------------------------------------
    // PARTICIPANTS
    // ---------------------------------------------

    let participants =
        ChallengeService::get_participants(
            &state,
            challenge_id,
        )
        .await;


    // ---------------------------------------------
    // IS JOINED
    // ---------------------------------------------

    let is_joined =
        ChallengeService::is_user_joined(
            &state,
            user_id,
            challenge_id,
        )
        .await;


    println!(
        "[CHALLENGE UPDATED] id={} by={}",
        challenge_id,
        user_id
    );


    Ok(Json(
        ChallengeDto {
            id: updated.id,
            title: updated.title,
            challenge_type: format!("{:?}", updated.challenge_type),
            duration: format!("{:?}", updated.duration),
            start_date: updated.start_date,
            end_date: updated.end_date,
            created_by: updated.created_by,
            participants,
            is_joined,
        }
    ))
}


// =================================================
// JOIN CHALLENGE
// =================================================

pub async fn join_challenge(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<JoinChallengeRequest>,
) -> String {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid user UUID in JWT");

    let challenge_id = Uuid::parse_str(&payload.challenge_id)
        .expect("Invalid challenge UUID");

    let joined_at = Utc::now().timestamp_millis();

    sqlx::query!(
        r#"
        INSERT INTO user_challenges (
            user_id,
            challenge_id,
            joined_at
        )
        VALUES ($1, $2, $3)
        "#,
        user_id,
        challenge_id,
        joined_at
    )
    .execute(&state.db)
    .await
    .expect("Failed to join challenge");

    println!(
        "[CHALLENGE JOINED] user={} challenge={}",
        user_id,
        challenge_id
    );

    "joined challenge".to_string()
}


// =================================================
// GET CHALLENGES
// =================================================

pub async fn get_challenges(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Json<Vec<ChallengeDto>> {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid user UUID");

    let challenges =
        ChallengeService::get_all(&state).await;

    let mut response = Vec::new();

    for c in challenges {

        let participants =
            ChallengeService::get_participants(
                &state,
                c.id
            )
            .await;

        let is_joined =
            ChallengeService::is_user_joined(
                &state,
                user_id,
                c.id
            )
            .await;

        response.push(
            ChallengeDto {
                id: c.id,
                title: c.title,
                challenge_type: format!("{:?}", c.challenge_type),
                duration: format!("{:?}", c.duration),
                start_date: c.start_date,
                end_date: c.end_date,
                created_by: c.created_by,
                participants,
                is_joined,
            }
        );
    }

    Json(response)
}


// =================================================
// GET SINGLE CHALLENGE
// =================================================

pub async fn get_challenge(
    Path(challenge_id): Path<Uuid>,
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Result<Json<ChallengeDto>, StatusCode> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;

    let Some(challenge) =
        ChallengeService::get_by_id(
            &state,
            challenge_id,
        )
        .await
    else {
        return Err(StatusCode::NOT_FOUND);
    };

    let participants =
        ChallengeService::get_participants(
            &state,
            challenge.id
        )
        .await;

    let is_joined =
        ChallengeService::is_user_joined(
            &state,
            user_id,
            challenge.id
        )
        .await;

    Ok(Json(
        ChallengeDto {
            id: challenge.id,
            title: challenge.title,
            challenge_type: format!("{:?}", challenge.challenge_type),
            duration: format!("{:?}", challenge.duration),
            start_date: challenge.start_date,
            end_date: challenge.end_date,
            created_by: challenge.created_by,
            participants,
            is_joined,
        }
    ))
}
