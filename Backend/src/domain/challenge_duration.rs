use serde::{Serialize, Deserialize};
use std::fmt;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ChallengeDuration {
    Day,
    Week,
    Month,
    Year,
    Custom,
}

impl From<String> for ChallengeDuration {
    fn from(s: String) -> Self {
        match s.as_str() {
            "Day" => ChallengeDuration::Day,
            "Week" => ChallengeDuration::Week,
            "Month" => ChallengeDuration::Month,
            "Year" => ChallengeDuration::Year,
            "Custom" => ChallengeDuration::Custom,
            _ => panic!("Invalid ChallengeDuration"),
        }
    }
}

impl fmt::Display for ChallengeDuration {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ChallengeDuration::Day => write!(f, "Day"),
            ChallengeDuration::Week => write!(f, "Week"),
            ChallengeDuration::Month => write!(f, "Month"),
            ChallengeDuration::Year => write!(f, "Year"),
            ChallengeDuration::Custom => write!(f, "Custom"),
        }
    }
}