use serde::{Deserialize, Serialize};
use std::fmt;

#[derive(Debug, Clone, Serialize, Deserialize)]

pub enum ChallengeType {

    Study,

    Training,

    Mixed,
}

impl From<String> for ChallengeType {
    fn from(s: String) -> Self {
        match s.as_str() {
            "Study" => ChallengeType::Study,
            "Training" => ChallengeType::Training,
            "Mixed" => ChallengeType::Mixed,
            _ => panic!("Invalid ChallengeType"),
        }
    }
}

impl fmt::Display for ChallengeType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ChallengeType::Study => write!(f, "Study"),
            ChallengeType::Training => write!(f, "Training"),
            ChallengeType::Mixed => write!(f, "Mixed"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::ChallengeType;

    #[test]
    fn converts_all_persisted_challenge_types() {
        assert!(matches!(
            ChallengeType::from("Study".to_string()),
            ChallengeType::Study
        ));
        assert!(matches!(
            ChallengeType::from("Training".to_string()),
            ChallengeType::Training
        ));
        assert!(matches!(
            ChallengeType::from("Mixed".to_string()),
            ChallengeType::Mixed
        ));
    }
}
