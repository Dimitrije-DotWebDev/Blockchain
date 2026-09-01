export type ActivityType = 'study' | 'training';

export interface Activity {
  id: string;
  userId: string;
  type: ActivityType;
  description: string;
  timestamp: string;
  duration: number; // in minutes
  intensity?: number; // 1-10 scale
}