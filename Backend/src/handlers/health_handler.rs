use axum::extract::State;
use crate::state::app_state::AppState;

pub async fn health(State(state): State<AppState>) -> String {
    format!("OK - {}", state.app_name)
}