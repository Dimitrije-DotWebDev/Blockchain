use serde::{Serialize, Deserialize};
use crate::domain::user_role::UserRole;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Claims {
    pub sub: String,   // user_id kao string
    pub username: String,
    pub role: UserRole,
    pub exp: usize,
}