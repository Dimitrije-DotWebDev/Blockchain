export interface ChallengeBlockchainState {
  configured: boolean;
  contractAddress: string | null;
  walletAddress: string | null;
  walletJoined: boolean;
  active: boolean;
  submittedActivities: number;
  eligibleActivities: number;
}

export interface ActivityProof {
  activityId: string;
  contentHash: string;
  occurredAt: number;
  duration: number;
  activityType: number;
  intensity: number;
}
