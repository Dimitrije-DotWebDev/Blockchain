use serde::{Serialize, Deserialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserChallenge {
    pub user_id: Uuid,
    pub challenge_id: Uuid,
    pub joined_at: i64,
}