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