use jsonwebtoken::{encode, decode, Header, Validation, EncodingKey, DecodingKey};
use chrono::{Utc, Duration};
use uuid::Uuid;

use crate::domain::{jwt::Claims, user_role::UserRole};

pub struct JwtService;

impl JwtService {

    fn secret() -> Vec<u8> {
        std::env::var("JWT_SECRET")
            .unwrap_or_else(|_| "dev_secret".to_string())
            .into_bytes()
    }

    pub fn generate(user_id: Uuid, username: String, role: UserRole) -> String {
        let exp = Utc::now()
            .checked_add_signed(Duration::hours(24))
            .unwrap()
            .timestamp() as usize;

        let claims = Claims {
            sub: user_id.to_string(),
            username,
            role,
            exp,
        };

        encode(
            &Header::default(),
            &claims,
            &EncodingKey::from_secret(&Self::secret()),
        ).unwrap()
    }

    pub fn verify(token: &str) -> Result<Claims, String> {
        let data = decode::<Claims>(
            token,
            &DecodingKey::from_secret(&Self::secret()),
            &Validation::default(),
        ).map_err(|_| "Invalid token")?;

        Ok(data.claims)
    }
}