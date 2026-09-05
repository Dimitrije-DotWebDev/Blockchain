use bcrypt::{hash, DEFAULT_COST};
use crate::domain::user::User;
use crate::domain::user_role::UserRole;
use uuid::Uuid;
use sqlx::PgPool;
use chrono::Utc;

pub struct AuthService;

impl AuthService {

    pub async fn register(
        pool: &PgPool,
        username: String,
        password: String,
    ) -> Result<User, String> {
        let exists = sqlx::query!(
            r#"SELECT id FROM users WHERE username = $1"#,
            username
        )
        .fetch_optional(pool)
        .await
        .map_err(|_| "DB error")?;

        if exists.is_some() {
            return Err("User already exists".into());
        }

        let password_hash = hash(password, DEFAULT_COST)
            .map_err(|_| "Hash error")?;

        let user = User {
            id: Uuid::new_v4(),
            username: username.clone(),
            password_hash,
            role: UserRole::User,
            is_active: true,
            total_points: 0,
            streak_days: 0,
            wallet_address: None,
            wallet_verified: false,
            auto_sync_activities: true,
            created_at: Utc::now().timestamp_millis()
        };

        sqlx::query!(
            r#"
            INSERT INTO users (id, username, password_hash, role, is_active, total_points, streak_days, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            "#,
            user.id,
            user.username,
            user.password_hash,
            format!("{:?}", user.role),
            user.is_active,
            user.total_points as i64,
            user.streak_days as i32,
            user.created_at
        )
        .execute(pool)
        .await
        .map_err(|e| {
            eprintln!("[REGISTER INSERT ERROR] {:#?}", e);
            "Insert failed"
        })?;

        Ok(user)
    }

    pub async fn login(
        pool: &PgPool,
        username: String,
        password: String,
    ) -> Result<User, String> {

        let user = sqlx::query!(
            r#"
            SELECT id, username, password_hash, role, is_active,
                total_points, streak_days,
                wallet_address, wallet_verified, auto_sync_activities, created_at
            FROM users
            WHERE username = $1
            "#,
            username
        )
        .fetch_one(pool)
        .await
        .map_err(|_| "User not found")?;

        let valid = bcrypt::verify(password, &user.password_hash)
            .map_err(|_| "Verify error")?;

        if !valid {
            return Err("Invalid password".into());
        }

        Ok(User {
            id: user.id,
            username: user.username,
            password_hash: user.password_hash,
            role: match user.role.as_str() {
                "Admin" => UserRole::Admin,
                "Guest" => UserRole::Guest,
                _ => UserRole::User,
            },
            is_active: user.is_active,
            total_points: user.total_points as u64,
            streak_days: user.streak_days as u32,
            wallet_address: user.wallet_address,
            wallet_verified: user.wallet_verified,
            auto_sync_activities: user.auto_sync_activities,
            created_at: user.created_at
        })
    }
}
