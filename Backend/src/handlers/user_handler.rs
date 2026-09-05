use axum::{
    extract::{Extension, State},
    Json,
};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    domain::jwt::Claims,
    services::user_service::UserService,
    state::app_state::AppState,
};

//
// =====================
// DTOs
// =====================
//

#[derive(Debug, Serialize)]
pub struct MeDto {
    pub id: Uuid,
    pub username: String,
    pub role: String,
    pub is_active: bool,
    pub total_points: i64,
    pub streak_days: i32,
    pub wallet_address: Option<String>,
    pub wallet_verified: bool,
    pub auto_sync_activities: bool,
}

#[derive(Debug, Deserialize)]
pub struct UpdateWalletRequest {
    pub wallet_address: String,
}

#[derive(Debug, Deserialize)]
pub struct UpdateActivitySyncPreferenceRequest {
    pub auto_sync_activities: bool,
}

#[derive(Debug, Deserialize)]
pub struct VerifyWalletRequest {
    pub wallet_address: String,
    pub signature: String,
}

#[derive(Debug, Serialize)]
pub struct WalletChallengeResponse {
    pub message: String,
    pub expires_at: i64,
}

#[derive(Debug, Serialize)]
pub struct WalletVerificationResponse {
    pub message: String,
    pub wallet_address: String,
}

#[derive(Debug, Deserialize)]
pub struct ChangePasswordRequest {
    pub current_password: String,
    pub new_password: String,
}

#[derive(Debug, Serialize)]
pub struct MessageResponse {
    pub message: String,
}

#[derive(Debug, Serialize)]
pub struct MyChallengeDto {
    pub challenge_id: Uuid,
    pub title: String,
    pub challenge_type: String,
    pub duration: String,
    pub start_date: i64,
    pub end_date: i64,
    pub joined_at: i64,
}

#[derive(Debug, Serialize)]
pub struct ActivitySummaryDto {
    pub total_activities: i64,
    pub study: i64,
    pub training: i64,
}

//
// =====================
// GET /me
// =====================
//

pub async fn get_me(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Json<MeDto> {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid UUID in JWT");

    let user = sqlx::query!(
        r#"
        SELECT
            id,
            username,
            role,
            is_active,
            total_points,
            streak_days,
            wallet_address,
            wallet_verified,
            auto_sync_activities
        FROM users
        WHERE id = $1
        "#,
        user_id
    )
    .fetch_one(&state.db)
    .await
    .expect("User not found");

    Json(MeDto {
        id: user.id,
        username: user.username,
        role: user.role,
        is_active: user.is_active,
        total_points: user.total_points,
        streak_days: user.streak_days,
        wallet_address: user.wallet_address,
        wallet_verified: user.wallet_verified,
        auto_sync_activities: user.auto_sync_activities,
    })
}

//
// =====================
// PUT /me/wallet
// =====================
//

pub async fn update_wallet(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<UpdateWalletRequest>,
) -> Result<Json<MessageResponse>, (axum::http::StatusCode, String)> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (
            axum::http::StatusCode::UNAUTHORIZED,
            "Invalid UUID in token".to_string(),
        ))?;

    UserService::update_wallet(
        &state.db,
        user_id,
        payload.wallet_address,
    )
    .await
    .map_err(|error| (
        axum::http::StatusCode::BAD_REQUEST,
        error,
    ))?;

    Ok(Json(MessageResponse {
        message: "Wallet address updated successfully".into(),
    }))
}

//
// =====================
// PUT /me/password
// =====================
//

pub async fn change_password(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<ChangePasswordRequest>,
) -> Result<Json<MessageResponse>, (axum::http::StatusCode, String)> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (
            axum::http::StatusCode::UNAUTHORIZED,
            "Invalid UUID in token".to_string(),
        ))?;

    UserService::change_password(
        &state.db,
        user_id,
        payload.current_password,
        payload.new_password,
    )
    .await
    .map_err(|error| {

        if error == "Current password is incorrect" {
            (
                axum::http::StatusCode::BAD_REQUEST,
                error,
            )
        } else {
            (
                axum::http::StatusCode::BAD_REQUEST,
                error,
            )
        }
    })?;

    Ok(Json(MessageResponse {
        message: "Password changed successfully".into(),
    }))
}

//
// =====================
// GET /me/challenges
// =====================
//

pub async fn get_my_challenges(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Json<Vec<MyChallengeDto>> {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid UUID in JWT");

    let rows = sqlx::query!(
        r#"
        SELECT
            c.id as challenge_id,
            c.title,
            c.challenge_type,
            c.duration,
            c.start_date,
            c.end_date,
            uc.joined_at
        FROM user_challenges uc
        JOIN challenges c ON c.id = uc.challenge_id
        WHERE uc.user_id = $1
        ORDER BY uc.joined_at DESC
        "#,
        user_id
    )
    .fetch_all(&state.db)
    .await
    .unwrap_or_default();

    let response = rows
        .into_iter()
        .map(|r| MyChallengeDto {
            challenge_id: r.challenge_id,
            title: r.title,
            challenge_type: r.challenge_type,
            duration: r.duration,
            start_date: r.start_date,
            end_date: r.end_date,
            joined_at: r.joined_at,
        })
        .collect();

    Json(response)
}

//
// =====================
// GET /me/activity-summary
// =====================
//

pub async fn get_activity_summary(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Json<ActivitySummaryDto> {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid UUID in token");

    let row = sqlx::query!(
        r#"
        SELECT
            COUNT(*) as total,

            COUNT(*) FILTER (
                WHERE activity_type = 'Study'
            ) as study,

            COUNT(*) FILTER (
                WHERE activity_type = 'Training'
            ) as training

        FROM activity_events
        WHERE user_id = $1
        "#,
        user_id
    )
    .fetch_one(&state.db)
    .await
    .unwrap();

    Json(ActivitySummaryDto {
        total_activities: row.total.unwrap_or(0),
        study: row.study.unwrap_or(0),
        training: row.training.unwrap_or(0),
    })
}

pub async fn update_activity_sync_preference(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<UpdateActivitySyncPreferenceRequest>,
) -> Result<Json<MessageResponse>, (axum::http::StatusCode, String)> {
    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (
            axum::http::StatusCode::UNAUTHORIZED,
            "Invalid UUID in token".to_string(),
        ))?;

    UserService::update_activity_sync_preference(
        &state.db,
        user_id,
        payload.auto_sync_activities,
    )
    .await
    .map_err(|error| (
        axum::http::StatusCode::INTERNAL_SERVER_ERROR,
        error,
    ))?;

    Ok(Json(MessageResponse {
        message: "Activity synchronization preference updated".into(),
    }))
}

pub async fn create_wallet_challenge(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Result<Json<WalletChallengeResponse>, (axum::http::StatusCode, String)> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (
            axum::http::StatusCode::UNAUTHORIZED,
            "Invalid UUID in token".to_string(),
        ))?;

    let (message, expires_at) =
        UserService::create_wallet_challenge(
            &state,
            user_id,
        );

    Ok(Json(WalletChallengeResponse {
        message,
        expires_at,
    }))
}

pub async fn verify_wallet(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<VerifyWalletRequest>,
) -> Result<Json<WalletVerificationResponse>, (axum::http::StatusCode, String)> {

    let user_id = Uuid::parse_str(&claims.sub)
        .map_err(|_| (
            axum::http::StatusCode::UNAUTHORIZED,
            "Invalid UUID in token".to_string(),
        ))?;

    let wallet_address = UserService::verify_wallet(
        &state,
        user_id,
        payload.wallet_address,
        payload.signature,
    )
    .await
    .map_err(|error| (
        axum::http::StatusCode::BAD_REQUEST,
        error,
    ))?;

    Ok(Json(WalletVerificationResponse {
        message: "Wallet verified successfully".into(),
        wallet_address,
    }))
}
