use axum::{Json, extract::State};
use serde::{Serialize, Deserialize};

use crate::state::app_state::AppState;
use crate::services::auth_service::AuthService;
use crate::services::jwt_service::JwtService;

#[derive(Deserialize)]
pub struct RegisterRequest {
    pub username: String,
    pub password: String,
}

#[derive(Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct LoginResponse {
    pub token: String,
}

pub async fn register(
    State(state): State<AppState>,
    Json(payload): Json<RegisterRequest>,
) -> Result<String, String> {

    let user = AuthService::register(
        &state.db,
        payload.username,
        payload.password,
    )
    .await?;

    Ok(format!("User created: {}", user.username))
}

pub async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, String> {

    let user = AuthService::login(
        &state.db,
        payload.username,
        payload.password,
    )
    .await?;

    let token = JwtService::generate(
        user.id,
        user.username,
        user.role,
    );

    Ok(Json(LoginResponse { token }))
}