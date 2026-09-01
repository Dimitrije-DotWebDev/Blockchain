use serde::{Deserialize, Serialize};

use super::activity_type::ActivityType;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityPayload {
    pub activity_type: ActivityType,
    pub description: String,
    pub minutes: u32,
    pub intensity: Option<u8>, // samo za Training
}