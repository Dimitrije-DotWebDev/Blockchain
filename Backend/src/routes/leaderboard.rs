use crate::{
    state::app_state::AppState,
};

use crate::handlers::leaderboard_handler::*;

pub fn leaderboard_routes() -> axum::Router<AppState> {
    axum::Router::new().route(
        "/leaderboard/:challenge_id",
        axum::routing::get(get_leaderboard),
    )
}