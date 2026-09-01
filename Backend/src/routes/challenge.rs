use axum::{
    Router,
    routing::{get, post, put},
    middleware,
};

use crate::{
    handlers::challenge_handler::{
        join_challenge,
        create_challenge,
        get_challenges,
        get_challenge,
        update_challenge,
    },
    middleware::auth_middleware::auth_middleware,
    state::app_state::AppState,
};


pub fn challenge_routes() -> Router<AppState> {

    Router::new()

        // CREATE
        .route(
            "/challenges",
            post(create_challenge)
        )

        // GET ALL
        .route(
            "/challenges",
            get(get_challenges)
        )

        // JOIN
        .route(
            "/challenges/join",
            post(join_challenge)
        )

        // GET / UPDATE SINGLE CHALLENGE
        .route(
            "/challenges/:id",
            get(get_challenge)
                .put(update_challenge)
        )

        // AUTH
        .layer(
            middleware::from_fn(auth_middleware)
        )
}