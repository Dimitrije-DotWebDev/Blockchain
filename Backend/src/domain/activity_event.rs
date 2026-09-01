use serde::{Deserialize, Serialize};

use crate::domain::{
    event_type::EventType,
    activity_payload::ActivityPayload,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityEvent {
    pub event_type: EventType,
    pub payload: ActivityPayload,
}