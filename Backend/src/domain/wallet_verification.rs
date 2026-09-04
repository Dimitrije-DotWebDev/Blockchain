#[derive(Debug, Clone)]
pub struct WalletVerificationChallenge {
    pub nonce: String,
    pub expires_at: i64,
}
