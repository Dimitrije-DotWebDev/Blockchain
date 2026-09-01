use serde::{Serialize, Deserialize};

use crate::domain::{
    challenge_type::ChallengeType,
    challenge_duration::ChallengeDuration
};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Challenge {
    pub id: Uuid,
    pub title: String,

    pub challenge_type: ChallengeType,
    pub duration: ChallengeDuration,

    pub start_date: i64, // unix timestamp
    pub end_date: i64,   // computed or set

    pub created_by: Uuid,

    pub created_at: i64,
}