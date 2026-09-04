export const CHALLENGE_FACTORY_ABI = [
  'function challengeContracts(bytes32 externalId) view returns (address)',
  'function createChallenge(bytes32 externalId, uint8 challengeType, uint64 startTime, uint64 endTime) returns (address)',
  'event ChallengeCreated(bytes32 indexed externalId, address indexed challengeContract, address indexed owner, uint8 challengeType, uint64 startTime, uint64 endTime)'
] as const;

export const ACTIVITY_CHALLENGE_ABI = [
  'function participants(address participant) view returns (bool)',
  'function activityRecordHash(address participant, bytes32 activityId) view returns (bytes32)',
  'function totalScore(address participant) view returns (uint256)',
  'function joinChallenge()',
  'function joinAndSubmitActivities((bytes32 activityId, bytes32 contentHash, uint64 occurredAt, uint32 duration, uint8 activityType, uint8 intensity)[] activities)',
  'function submitActivities((bytes32 activityId, bytes32 contentHash, uint64 occurredAt, uint32 duration, uint8 activityType, uint8 intensity)[] activities)',
  'event ParticipantJoined(address indexed participant, uint64 joinedAt)',
  'event ActivitySubmitted(address indexed participant, bytes32 indexed activityId, bytes32 contentHash, bytes32 recordHash, uint64 occurredAt, uint32 duration, uint8 activityType, uint8 intensity, uint256 score)'
] as const;
