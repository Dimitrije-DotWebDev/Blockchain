export type ChallengeType = 'study' | 'training' | 'mixed';
export type ChallengeDuration = 'day' | 'week' | 'month' | 'year' | 'custom';
export interface Challenge {
  id: string;
  title: string;

  type: ChallengeType;
  duration: ChallengeDuration;

  startDate: string;
  endDate: string;

  createdBy: string;

  participants: string[];
  isJoined: boolean;
  passwordProtected?: boolean;
  joinPassword?: string;
  createdAt: string;
}
