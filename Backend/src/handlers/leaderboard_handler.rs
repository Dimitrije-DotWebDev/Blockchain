use axum::{
    extract::{Path, State},
    Json,
};

use crate::{
    services::leaderboard_service::LeaderboardService,
    state::app_state::AppState,
};
use uuid::Uuid;
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct LeaderboardEntryDto {
    pub user_id: Uuid,
    pub username: String,
    pub score: i64,
}

pub async fn get_leaderboard(
    Path(challenge_id): Path<Uuid>,
    State(state): State<AppState>,
) -> Json<Vec<LeaderboardEntryDto>> {
    let leaderboard =
        LeaderboardService::get_leaderboard(&state, challenge_id, 10).await;

    let response: Vec<LeaderboardEntryDto> = leaderboard
        .into_iter()
        .map(|entry| LeaderboardEntryDto {
            user_id: entry.user_id,
            username: entry.username,
            score: entry.score,
        })
        .collect();

    Json(response)
}