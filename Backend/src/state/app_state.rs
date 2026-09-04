use std::sync::Arc;
use dashmap::DashMap;

use crate::domain::{
    user::User,
    user_challenge::UserChallenge,
    challenge::Challenge,
    wallet_verification::WalletVerificationChallenge,
};
use uuid::Uuid;
use sqlx::PgPool;

pub type UserId = Uuid;

#[derive(Clone)]
pub struct AppState {
    pub app_name: String,
    pub db: PgPool,
    pub challenge_scores: Arc<DashMap<Uuid, DashMap<Uuid, u32>>>,
    pub users: Arc<DashMap<UserId, User>>,
    pub user_challenges: Arc<DashMap<UserId, Vec<UserChallenge>>>,
    pub challenges: Arc<DashMap<Uuid, Challenge>>,
    pub wallet_verification_challenges: Arc<DashMap<UserId, WalletVerificationChallenge>>,
}
