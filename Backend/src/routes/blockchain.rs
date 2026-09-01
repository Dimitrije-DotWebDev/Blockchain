use axum::{
    Router,
    routing::get,
};

use crate::{
    handlers::blockchain_handler::get_transaction,
    state::app_state::AppState,
};

pub fn blockchain_routes() -> Router<AppState> {
    Router::new()
        .route(
            "/blockchain/transaction/:tx_hash",
            get(get_transaction)
        )
}