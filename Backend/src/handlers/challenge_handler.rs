use axum::{
    extract::{State, Extension, Path},
    Json,
};

use crate::{
    state::app_state::AppState,
    domain::{
        jwt::Claims,
        challenge_type::ChallengeType,
        challenge_duration::ChallengeDuration,
    },
    services::challenge_service::{
        ChallengeService,
        CreateChallengeError,
        JoinChallengeError,
    },
};

use uuid::Uuid;
use serde::{Serialize, Deserialize};
use axum::http::StatusCode;


// =================================================
// DTOs
// =================================================

#[derive(Debug, Deserialize)]
pub struct JoinChallengeRequest {
    pub challenge_id: String,
    pub password: Option<String>,
}


#[derive(Debug, Deserialize)]
pub struct CreateChallengeRequest {
    pub title: String,
    pub challenge_type: ChallengeType,
    pub duration: ChallengeDuration,
    pub start_date: Option<i64>,
    pub end_date: Option<i64>,
    pub password: Option<String>,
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
    pub password_protected: bool,
}


// =================================================
// CREATE CHALLENGE
// =================================================

pub async fn create_challenge(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<CreateChallengeRequest>,
) -> Result<String, (StatusCode, String)> {
    let creator_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid user ID".into()))?;

    let challenge_id = ChallengeService::create_challenge(
        &state,
        creator_id,
        payload.title,
        payload.challenge_type,
        payload.duration,
        payload.start_date,
        payload.end_date,
        payload.password,
    )
    .await
    .map_err(map_create_challenge_error)?;

    println!(
        "[CHALLENGE CREATED] id={} by={}",
        challenge_id,
        creator_id
    );

    Ok(challenge_id.to_string())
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
            password_protected: ChallengeService::is_password_protected(
                &state,
                challenge_id,
            ).await,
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
) -> Result<String, (StatusCode, String)> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid user ID".into()))?;

    let challenge_id = Uuid::parse_str(&payload.challenge_id)
        .map_err(|_| (StatusCode::BAD_REQUEST, "Invalid challenge UUID".into()))?;

    ChallengeService::join_challenge(
        &state,
        user_id,
        challenge_id,
        payload.password,
    )
    .await
    .map_err(map_join_challenge_error)?;

    println!(
        "[CHALLENGE JOINED] user={} challenge={}",
        user_id,
        challenge_id
    );

    Ok("joined challenge".to_string())
}

fn map_create_challenge_error(
    error: CreateChallengeError,
) -> (StatusCode, String) {
    match error {
        CreateChallengeError::PasswordTooShort => (
            StatusCode::BAD_REQUEST,
            "Challenge password must be at least 4 characters long".into(),
        ),
        CreateChallengeError::PasswordHashFailed |
        CreateChallengeError::Database => (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Failed to create challenge".into(),
        ),
    }
}

fn map_join_challenge_error(
    error: JoinChallengeError,
) -> (StatusCode, String) {
    match error {
        JoinChallengeError::ChallengeNotFound => (
            StatusCode::NOT_FOUND,
            "Challenge not found".into(),
        ),
        JoinChallengeError::PasswordRequired => (
            StatusCode::UNAUTHORIZED,
            "Challenge password is required".into(),
        ),
        JoinChallengeError::InvalidPassword => (
            StatusCode::UNAUTHORIZED,
            "Invalid challenge password".into(),
        ),
        JoinChallengeError::AlreadyJoined => (
            StatusCode::CONFLICT,
            "User has already joined this challenge".into(),
        ),
        JoinChallengeError::Database => (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Failed to join challenge".into(),
        ),
    }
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
                password_protected: ChallengeService::is_password_protected(
                    &state,
                    c.id,
                ).await,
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
            password_protected: ChallengeService::is_password_protected(
                &state,
                challenge.id,
            ).await,
        }
    ))
}
