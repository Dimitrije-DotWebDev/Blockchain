use crate::domain::{
    activity_event::ActivityEvent,
    activity_type::ActivityType,
};

pub struct ScoringService;

impl ScoringService {
    pub fn calculate(event: &ActivityEvent) -> i64 {
        match event.payload.activity_type {
            ActivityType::Study => {
                // Study = minutes = points
                event.payload.minutes as i64
            }

            ActivityType::Training => {
                // Training = minutes * intensity
                let intensity = event.payload.intensity.unwrap_or(1);
                let points = event.payload.minutes * intensity as u32;
                points as i64
            }
        }
    }
}