use axum::{
    Router,
    routing::{get, post},
    middleware,
};

use crate::{
    handlers::event_handler::{
        event_handler,
        get_activities,
    },
    state::app_state::AppState,
};

pub fn event_routes() -> Router<AppState> {
    Router::new()
        .route(
            "/event",
            post(event_handler)
        )
        .route(
            "/activities",
            get(get_activities)
        )
        .layer(
            middleware::from_fn(
                crate::middleware::auth_middleware::auth_middleware
            )
        )
}