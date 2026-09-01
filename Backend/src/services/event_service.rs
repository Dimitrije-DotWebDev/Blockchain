use crate::{
    domain::activity_event::ActivityEvent,
    domain::event_type::EventType,
    services::scoring_service::ScoringService,
    state::app_state::AppState,
};

use uuid::Uuid;
use chrono::Utc;
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct ActivityEventDto {
    pub id: Uuid,
    pub user_id: Uuid,
    pub activity_type: String,
    pub description: String,
    pub minutes: i32,
    pub intensity: i32,
    pub points: i64,
    pub created_at: i64,
}

pub struct EventService;

impl EventService {

    // ─────────────────────────────────────────────
    // EVENT PROCESSING
    // ─────────────────────────────────────────────

    pub async fn process(
        event: ActivityEvent,
        user_id: String,
        state: AppState,
    ) -> Option<ActivityEventDto> {

        let user_id = match Uuid::parse_str(&user_id) {
            Ok(id) => id,
            Err(_) => {
                eprintln!(
                    "[EVENT ERROR] Invalid UUID: {}",
                    user_id
                );

                return None;
            }
        };

        println!(
            "[EVENT RECEIVED] user={} type={:?}",
            user_id,
            event.event_type
        );

        match event.event_type {
            EventType::ActivityAdded => {
                Self::handle_activity_added(
                    event,
                    user_id,
                    state,
                )
                .await
            }
        }
    }

    // ─────────────────────────────────────────────
    // ACTIVITY ADDED
    // ─────────────────────────────────────────────

    async fn handle_activity_added(
        event: ActivityEvent,
        user_id: Uuid,
        state: AppState,
    ) -> Option<ActivityEventDto> {

        println!(
            "[ACTIVITY] user={} type={:?} description=\"{}\" minutes={} intensity={:?}",
            user_id,
            event.payload.activity_type,
            event.payload.description,
            event.payload.minutes,
            event.payload.intensity
        );

        let points =
            ScoringService::calculate(&event);

        println!(
            "[SCORING] user={} points={}",
            user_id,
            points
        );

        let activity_id =
            Uuid::new_v4();

        let created_at =
            Utc::now().timestamp_millis();

        let intensity =
            event.payload.intensity.unwrap_or(1) as i32;

        let activity_type =
            format!("{:?}", event.payload.activity_type);

        let result = sqlx::query!(
            r#"
            INSERT INTO activity_events (
                id,
                user_id,
                activity_type,
                description,
                minutes,
                intensity,
                points,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            "#,
            activity_id,
            user_id,
            activity_type,
            event.payload.description,
            event.payload.minutes as i32,
            intensity,
            points,
            created_at
        )
        .execute(&state.db)
        .await;

        if let Err(e) = result {

            eprintln!(
                "[DB INSERT ERROR] {:?}",
                e
            );

            return None;
        }

        println!(
            "[EVENT STORED] user={} success",
            user_id
        );

        Some(ActivityEventDto {
            id: activity_id,
            user_id,
            activity_type,
            description: event.payload.description,
            minutes: event.payload.minutes as i32,
            intensity,
            points,
            created_at,
        })
    }

    // ─────────────────────────────────────────────
    // GET USER ACTIVITIES
    // ─────────────────────────────────────────────

    pub async fn get_user_activities(
        state: &AppState,
        user_id: Uuid,
    ) -> Vec<ActivityEventDto> {

        let rows = sqlx::query!(
            r#"
            SELECT
                id,
                user_id,
                activity_type,
                description,
                minutes,
                intensity,
                points,
                created_at
            FROM activity_events
            WHERE user_id = $1
            ORDER BY created_at ASC
            "#,
            user_id
        )
        .fetch_all(&state.db)
        .await
        .unwrap_or_default();

        rows
            .into_iter()
            .map(|r| ActivityEventDto {
                id: r.id,
                user_id: r.user_id,
                activity_type: r.activity_type,
                description: r.description,
                minutes: r.minutes,
                intensity: r.intensity,
                points: r.points,
                created_at: r.created_at,
            })
            .collect()
    }
}