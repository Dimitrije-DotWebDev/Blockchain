use bcrypt::{hash, verify, DEFAULT_COST};
use chrono::Utc;
use ethers_core::types::{Address, Signature};
use sqlx::PgPool;
use uuid::Uuid;

use crate::{
    domain::wallet_verification::WalletVerificationChallenge,
    state::app_state::AppState,
};

pub struct UserService;

impl UserService {

    pub async fn update_activity_sync_preference(
        pool: &PgPool,
        user_id: Uuid,
        auto_sync_activities: bool,
    ) -> Result<(), String> {
        sqlx::query!(
            r#"
            UPDATE users
            SET auto_sync_activities = $1
            WHERE id = $2
            "#,
            auto_sync_activities,
            user_id
        )
        .execute(pool)
        .await
        .map_err(|error| {
            eprintln!("[ACTIVITY SYNC PREFERENCE ERROR] {:?}", error);
            "Failed to update activity synchronization preference".to_string()
        })?;

        Ok(())
    }

    pub fn create_wallet_challenge(
        state: &AppState,
        user_id: Uuid,
    ) -> (String, i64) {

        let nonce = Uuid::new_v4().to_string();
        let expires_at =
            Utc::now().timestamp_millis() + 5 * 60 * 1000;

        state
            .wallet_verification_challenges
            .insert(
                user_id,
                WalletVerificationChallenge {
                    nonce: nonce.clone(),
                    expires_at,
                },
            );

        (
            Self::wallet_verification_message(
                user_id,
                &nonce,
            ),
            expires_at,
        )
    }

    pub async fn verify_wallet(
        state: &AppState,
        user_id: Uuid,
        wallet_address: String,
        signature: String,
    ) -> Result<String, String> {

        let (_, challenge) = state
            .wallet_verification_challenges
            .remove(&user_id)
            .ok_or_else(|| {
                "Wallet verification challenge not found".to_string()
            })?;

        if Utc::now().timestamp_millis() > challenge.expires_at {
            return Err(
                "Wallet verification challenge expired".into()
            );
        }

        let address = wallet_address
            .parse::<Address>()
            .map_err(|_| {
                "Invalid wallet address".to_string()
            })?;

        let signature = signature
            .parse::<Signature>()
            .map_err(|_| {
                "Invalid wallet signature".to_string()
            })?;

        let message =
            Self::wallet_verification_message(
                user_id,
                &challenge.nonce,
            );

        let recovered_address = signature
            .recover(message.as_bytes())
            .map_err(|_| {
                "Failed to recover wallet address".to_string()
            })?;

        if recovered_address != address {
            return Err(
                "Wallet signature does not match the address".into()
            );
        }

        let normalized_address =
            format!("{:#x}", address);

        let existing_user = sqlx::query!(
            r#"
            SELECT id
            FROM users
            WHERE LOWER(wallet_address) = LOWER($1)
              AND id != $2
              AND wallet_verified = true
            "#,
            normalized_address,
            user_id
        )
        .fetch_optional(&state.db)
        .await
        .map_err(|e| {
            eprintln!("[WALLET LOOKUP ERROR] {:?}", e);
            "Failed to verify wallet".to_string()
        })?;

        if existing_user.is_some() {
            return Err(
                "Wallet is already linked to another user".into()
            );
        }

        sqlx::query!(
            r#"
            UPDATE users
            SET
                wallet_address = $1,
                wallet_verified = true
            WHERE id = $2
            "#,
            normalized_address,
            user_id
        )
        .execute(&state.db)
        .await
        .map_err(|e| {
            eprintln!("[WALLET VERIFY ERROR] {:?}", e);
            "Failed to verify wallet".to_string()
        })?;

        Ok(normalized_address)
    }

    fn wallet_verification_message(
        user_id: Uuid,
        nonce: &str,
    ) -> String {

        format!(
            "Activity Tracker wallet verification\nUser ID: {}\nNonce: {}",
            user_id,
            nonce
        )
    }

    // =========================
    // UPDATE WALLET
    // =========================

    pub async fn update_wallet(
        pool: &PgPool,
        user_id: Uuid,
        wallet_address: String,
    ) -> Result<(), String> {

        let wallet_address = wallet_address.trim().to_string();

        if wallet_address.is_empty() {
            return Err("Wallet address cannot be empty".into());
        }

        sqlx::query!(
            r#"
            UPDATE users
            SET
                wallet_address = $1,
                wallet_verified = false
            WHERE id = $2
            "#,
            wallet_address,
            user_id
        )
        .execute(pool)
        .await
        .map_err(|e| {
            eprintln!("[UPDATE WALLET ERROR] {:?}", e);
            "Failed to update wallet".to_string()
        })?;

        println!(
            "[WALLET UPDATED] user={} wallet={}",
            user_id,
            wallet_address
        );

        Ok(())
    }

    // =========================
    // CHANGE PASSWORD
    // =========================

    pub async fn change_password(
        pool: &PgPool,
        user_id: Uuid,
        current_password: String,
        new_password: String,
    ) -> Result<(), String> {

        println!(
            "[PASSWORD CHANGE] user={} request received",
            user_id
        );

        if new_password.len() < 4 {
            return Err(
                "New password must be at least 4 characters long".into()
            );
        }

        // ---------------------------------
        // 1. Uzimamo trenutni password hash
        // ---------------------------------

        let user = sqlx::query!(
            r#"
            SELECT password_hash
            FROM users
            WHERE id = $1
            "#,
            user_id
        )
        .fetch_optional(pool)
        .await
        .map_err(|e| {
            eprintln!("[PASSWORD SELECT ERROR] {:?}", e);
            "Database error".to_string()
        })?;

        let user = match user {
            Some(user) => user,
            None => {
                return Err("User not found".into());
            }
        };

        // ---------------------------------
        // 2. Provera trenutne šifre
        // ---------------------------------

        let valid = verify(
            &current_password,
            &user.password_hash,
        )
        .map_err(|e| {
            eprintln!("[PASSWORD VERIFY ERROR] {:?}", e);
            "Password verification failed".to_string()
        })?;

        if !valid {
            println!(
                "[PASSWORD CHANGE FAILED] user={} incorrect current password",
                user_id
            );

            return Err(
                "Current password is incorrect".into()
            );
        }

        // ---------------------------------
        // 3. Hash nove šifre
        // ---------------------------------

        let new_password_hash = hash(
            &new_password,
            DEFAULT_COST,
        )
        .map_err(|e| {
            eprintln!("[PASSWORD HASH ERROR] {:?}", e);
            "Failed to hash new password".to_string()
        })?;

        // ---------------------------------
        // 4. Update baze
        // ---------------------------------

        sqlx::query!(
            r#"
            UPDATE users
            SET password_hash = $1
            WHERE id = $2
            "#,
            new_password_hash,
            user_id
        )
        .execute(pool)
        .await
        .map_err(|e| {
            eprintln!("[PASSWORD UPDATE ERROR] {:?}", e);
            "Failed to update password".to_string()
        })?;

        println!(
            "[PASSWORD CHANGED] user={} success",
            user_id
        );

        Ok(())
    }
}
