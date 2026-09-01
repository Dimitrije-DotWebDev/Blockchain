use axum::{
    extract::{State, Extension},
    Json,
};

use uuid::Uuid;

use crate::{
    domain::activity_event::ActivityEvent,
    domain::jwt::Claims,
    services::event_service::{
        ActivityEventDto,
        EventService,
    },
    state::app_state::AppState,
};

// ─────────────────────────────────────────────
// POST /event
// ─────────────────────────────────────────────

pub async fn event_handler(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
    Json(payload): Json<ActivityEvent>,
) -> Json<ActivityEventDto> {

    let activity =
        EventService::process(
            payload,
            claims.sub,
            state,
        )
        .await
        .expect("Failed to create activity");

    Json(activity)
}

// ─────────────────────────────────────────────
// GET /activities
// ─────────────────────────────────────────────

pub async fn get_activities(
    State(state): State<AppState>,
    Extension(claims): Extension<Claims>,
) -> Json<Vec<ActivityEventDto>> {

    let user_id = Uuid::parse_str(&claims.sub)
        .expect("Invalid user UUID in JWT");

    let activities =
        EventService::get_user_activities(
            &state,
            user_id,
        )
        .await;

    Json(activities)
}