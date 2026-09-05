use axum::{
    Router,
    middleware,
};

use crate::state::app_state::AppState;
use crate::handlers::user_handler::*;
use crate::middleware::auth_middleware::auth_middleware;

pub fn user_routes() -> Router<AppState> {
    Router::new()
        .route(
            "/me",
            axum::routing::get(get_me)
        )
        .route(
            "/me/wallet",
            axum::routing::put(update_wallet)
        )
        .route(
            "/me/wallet/challenge",
            axum::routing::post(create_wallet_challenge)
        )
        .route(
            "/me/wallet/verify",
            axum::routing::post(verify_wallet)
        )
        .route(
            "/me/password",
            axum::routing::put(change_password)
        )
        .route(
            "/me/activity-sync-preference",
            axum::routing::put(update_activity_sync_preference)
        )
        .route(
            "/me/challenges",
            axum::routing::get(get_my_challenges)
        )
        .route(
            "/me/activity-summary",
            axum::routing::get(get_activity_summary)
        )
        .layer(
            middleware::from_fn(auth_middleware)
        )
}
