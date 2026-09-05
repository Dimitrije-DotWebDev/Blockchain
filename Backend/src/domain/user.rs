use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::domain::user_role::UserRole;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct User {
    pub id: Uuid,
    pub username: String,

    // AUTH
    pub password_hash: String,

    // ROLE
    pub role: UserRole,
    pub is_active: bool,

    // SCORING
    pub total_points: u64,
    pub streak_days: u32,

    // WEB3 (future)
    pub wallet_address: Option<String>,
    pub wallet_verified: bool,
    pub auto_sync_activities: bool,

    pub created_at: i64
}
