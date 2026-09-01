use axum::{Router, routing::post};

use crate::handlers::auth_handler;
use crate::state::app_state::AppState;

pub fn auth_routes() -> Router<AppState> {
    Router::new()
        .route("/register", post(auth_handler::register))
        .route("/login", post(auth_handler::login))
}