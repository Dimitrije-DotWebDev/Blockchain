export interface UserProfile {
  id: string;
  username: string;
  role: string;
  isActive: boolean;
  totalPoints: number;
  streakDays: number;
  walletAddress: string | null;
  walletVerified: boolean;
}