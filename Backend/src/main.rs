mod routes;
mod handlers;
mod state;
mod domain;
mod services;
mod middleware;

use axum::Router;
use state::app_state::AppState;
use dashmap::DashMap;
use tower_http::cors::{CorsLayer, Any};
use axum::http::Method;

use dotenvy::dotenv;
use sqlx::postgres::PgPoolOptions;
use std::env;

use routes::health::health_routes;
use routes::event::event_routes;
use routes::auth::auth_routes;
use routes::challenge::challenge_routes;
use routes::leaderboard::leaderboard_routes;
use routes::user::user_routes;
use routes::blockchain::blockchain_routes;

use std::sync::Arc;

#[tokio::main]
async fn main() {
    dotenv().ok();

    let database_url = env::var("DATABASE_URL")
        .expect("DATABASE_URL must be set");

    let pool = PgPoolOptions::new()
        .max_connections(5)
        .connect(&database_url)
        .await
        .unwrap();

    sqlx::query("SELECT 1")
    .fetch_one(&pool)
    .await
    .unwrap();

    println!("✅ PostgreSQL connected");
    
    let state = AppState {
        app_name: "Activity tracker".to_string(),
        db: pool,
        users: Arc::new(DashMap::new()),
        challenge_scores: Arc::new(DashMap::new()),
        user_challenges: Arc::new(DashMap::new()),
        challenges: Arc::new(DashMap::new()),
        wallet_verification_challenges: Arc::new(DashMap::new())
    };

    let cors = CorsLayer::new()
        .allow_origin("http://localhost:4200".parse::<axum::http::HeaderValue>().unwrap())
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE, Method::OPTIONS])
        .allow_headers(Any);


    let app = Router::new()
        .merge(health_routes())
        .merge(event_routes())
        .merge(challenge_routes())
        .merge(leaderboard_routes())
        .merge(user_routes())
        .merge(blockchain_routes())
        .nest("/auth", auth_routes())
        .layer(cors)
        .with_state(state);

    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000")
        .await
        .unwrap();

    println!("🚀 Server running on http://127.0.0.1:3000");

    axum::serve(listener, app).await.unwrap();
}
