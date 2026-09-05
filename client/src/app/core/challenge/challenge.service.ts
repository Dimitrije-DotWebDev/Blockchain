import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ActivityService } from '../activity/activity.service';

import {
  Challenge,
  ChallengeDuration,
  ChallengeType
} from '../../shared/models/challenge.model';

import { Activity } from '../../shared/models/activity.model';
import { AuthService } from '../auth/auth.service';

import { tap } from 'rxjs/internal/operators/tap';
import { map } from 'rxjs/internal/operators/map';

interface LeaderboardResponse {
  user_id: string;
  score: number;
  username: string;
}

// ─────────────────────────────────────────────
// FILTERS
// ─────────────────────────────────────────────

export type ParticipationFilter =
  | 'all'
  | 'joined'
  | 'not-joined';

export type OwnershipFilter =
  | 'all'
  | 'owned'
  | 'not-owned';

export type StatusFilter =
  | 'all'
  | 'active'
  | 'upcoming'
  | 'completed';

export interface ChallengeFilters {
  participation: ParticipationFilter;
  ownership: OwnershipFilter;
  status: StatusFilter;
}

// ─────────────────────────────────────────────
// STATUS
// ─────────────────────────────────────────────

export type ChallengeStatus =
  | 'active'
  | 'upcoming'
  | 'completed';

@Injectable({
  providedIn: 'root',
})
export class ChallengeService {

  private readonly baseUrl = environment.apiUrl;

  readonly challenges = signal<Challenge[]>([]);

  constructor(
    private http: HttpClient,
    private activityService: ActivityService,
    private authService: AuthService
  ) {}

  // ═════════════════════════════════════════════
  // DATA
  // ═════════════════════════════════════════════

  addChallenge(challenge: Challenge) {

    const request = {
      title: challenge.title,

      challenge_type:
        this.mapType(challenge.type),

      duration:
        this.mapDuration(challenge.duration),

      start_date:
        challenge.duration === 'custom'
          ? new Date(challenge.startDate).getTime()
          : null,

      end_date:
        challenge.duration === 'custom'
          ? new Date(challenge.endDate).getTime()
          : null,

      password:
        challenge.joinPassword?.trim() || null
    };

    return this.http.post(
      `${this.baseUrl}/challenges`,
      request,
      {
        responseType: 'text'
      }
    );
  }

  private mapType(type: ChallengeType): string {

    switch (type) {

      case 'study':
        return 'Study';

      case 'training':
        return 'Training';

      case 'mixed':
        return 'Mixed';
    }
  }

  private mapDuration(
    duration: ChallengeDuration
  ): string {

    switch (duration) {

      case 'day':
        return 'Day';

      case 'week':
        return 'Week';

      case 'month':
        return 'Month';

      case 'year':
        return 'Year';

      case 'custom':
        return 'Custom';
    }
  }

  loadChallenges() {

    return this.http
      .get<any[]>(
        `${this.baseUrl}/challenges`
      )
      .pipe(

        tap(challenges => {

          const mapped =
            challenges.map(c =>
              this.mapChallengeFromApi(c)
            );

          this.challenges.set(mapped);

        })

      );
  }

  getAllChallenges() {
    return this.challenges;
  }

  getChallengeById(id: string) {

    return this.challenges()
      .find(c => c.id === id);
  }

  loadChallenge(id: string) {

    return this.http
      .get<any>(
        `${this.baseUrl}/challenges/${id}`
      )
      .pipe(

        map(data =>
          this.mapChallengeFromApi(data)
        ),

        tap(challenge => {

          this.challenges.update(list => {

            const index =
              list.findIndex(
                c => c.id === challenge.id
              );

            if (index === -1) {
              return [...list, challenge];
            }

            const copy = [...list];

            copy[index] = challenge;

            return copy;
          });

        })

      );
  }

  joinChallenge(
    challengeId: string,
    password?: string
  ) {

    return this.http.post(
      `${this.baseUrl}/challenges/join`,
      {
        challenge_id: challengeId,
        password: password?.trim() || null
      },
      {
        responseType: 'text'
      }
    );
  }

  // ═════════════════════════════════════════════
  // FILTERING
  // ═════════════════════════════════════════════

  getFilteredChallenges(
    filters: ChallengeFilters
  ): Challenge[] {

    return this.challenges()
      .filter(challenge =>
        this.matchesParticipationFilter(
          challenge,
          filters.participation
        )
      )
      .filter(challenge =>
        this.matchesOwnershipFilter(
          challenge,
          filters.ownership
        )
      )
      .filter(challenge =>
        this.matchesStatusFilter(
          challenge,
          filters.status
        )
      );
  }

  private matchesParticipationFilter(
    challenge: Challenge,
    filter: ParticipationFilter
  ): boolean {

    switch (filter) {

      case 'joined':
        return challenge.isJoined;

      case 'not-joined':
        return !challenge.isJoined;

      case 'all':
      default:
        return true;
    }
  }

  private matchesOwnershipFilter(
    challenge: Challenge,
    filter: OwnershipFilter
  ): boolean {

    const isOwner =
      this.isChallengeOwnedByCurrentUser(
        challenge
      );

    switch (filter) {

      case 'owned':
        return isOwner;

      case 'not-owned':
        return !isOwner;

      case 'all':
      default:
        return true;
    }
  }

  private matchesStatusFilter(
    challenge: Challenge,
    filter: StatusFilter
  ): boolean {

    if (filter === 'all') {
      return true;
    }

    return (
      this.getChallengeStatus(challenge)
      === filter
    );
  }

  // ═════════════════════════════════════════════
  // CURRENT USER
  // ═════════════════════════════════════════════

  getCurrentUserId(): string | null {

    return this.authService.getUserId();
  }

  isChallengeOwnedByCurrentUser(
    challenge: Challenge
  ): boolean {

    const currentUserId =
      this.getCurrentUserId();

    if (!currentUserId) {
      return false;
    }

    return challenge.createdBy === currentUserId;
  }

  isChallengeJoined(
    challenge: Challenge
  ): boolean {

    return challenge.isJoined;
  }

  // ═════════════════════════════════════════════
  // STATUS
  // ═════════════════════════════════════════════

  getChallengeStatus(
    challenge: Challenge
  ): ChallengeStatus {

    const now = Date.now();

    const start =
      new Date(
        challenge.startDate
      ).getTime();

    const end =
      new Date(
        challenge.endDate
      ).getTime();

    if (now < start) {
      return 'upcoming';
    }

    if (now > end) {
      return 'completed';
    }

    return 'active';
  }

  isChallengeActive(
    challenge: Challenge
  ): boolean {

    return (
      this.getChallengeStatus(challenge)
      === 'active'
    );
  }

  isChallengeCompleted(
    challenge: Challenge
  ): boolean {

    return (
      this.getChallengeStatus(challenge)
      === 'completed'
    );
  }

  isChallengeUpcoming(
    challenge: Challenge
  ): boolean {

    return (
      this.getChallengeStatus(challenge)
      === 'upcoming'
    );
  }

  // ═════════════════════════════════════════════
  // VIEW
  // ═════════════════════════════════════════════

  getChallengeView(
    challenge: Challenge
  ) {

    const progress =
      this.getChallengeProgress(
        challenge
      );

    return {
      ...challenge,

      progress,

      status:
        this.getChallengeStatus(
          challenge
        ),

      isActive:
        this.isChallengeActive(
          challenge
        ),

      isOwner:
        this.isChallengeOwnedByCurrentUser(
          challenge
        ),

      isJoined:
        this.isChallengeJoined(
          challenge
        ),

      timeLeft:
        this.getTimeLeft(
          challenge
        ),

      isCompleted:
        this.isChallengeCompleted(
          challenge
        )
    };
  }

  getTimeLeft(
    challenge: Challenge
  ): string {

    const diff =
      new Date(
        challenge.endDate
      ).getTime()
      - Date.now();

    const days =
      Math.ceil(
        diff /
        (1000 * 60 * 60 * 24)
      );

    if (days <= 0) {
      return 'Ended';
    }

    if (days === 1) {
      return '1 day left';
    }

    return `${days} days left`;
  }

  // ═════════════════════════════════════════════
  // PROGRESS
  // ═════════════════════════════════════════════

  getChallengeProgress(
    challenge: Challenge
  ): number {

    const start =
      new Date(
        challenge.startDate
      ).getTime();

    const end =
      new Date(
        challenge.endDate
      ).getTime();

    const total =
      end - start;

    if (total <= 0) {
      return 1;
    }

    const now =
      Date.now();

    const current =
      now - start;

    const progress =
      Math.min(
        Math.max(
          current / total,
          0
        ),
        1
      );

    return Math.round(
      progress * 10000
    ) / 10000;
  }

  // ═════════════════════════════════════════════
  // LEADERBOARD
  // ═════════════════════════════════════════════

  getLeaderboard(
    challengeId: string
  ) {

    return this.http
      .get<LeaderboardResponse[]>(
        `${this.baseUrl}/leaderboard/${challengeId}`
      )
      .pipe(

        map(users =>
          users.map(user => ({
            userId: user.user_id,
            username: user.username,
            score: user.score
          }))
        )

      );
  }

  // ═════════════════════════════════════════════
  // MAPPING
  // ═════════════════════════════════════════════

  private mapChallengeFromApi(
    data: any
  ): Challenge {

    return {

      id: data.id,

      title: data.title,

      type:
        data.challenge_type
          .toLowerCase(),

      duration:
        data.duration
          .toLowerCase(),

      startDate:
        new Date(
          data.start_date
        ).toISOString(),

      endDate:
        new Date(
          data.end_date
        ).toISOString(),

      createdBy:
        data.created_by,

      participants:
        data.participants ?? [],

      isJoined:
        data.is_joined,

      passwordProtected:
        data.password_protected ?? false,

      createdAt:
        new Date().toISOString()
    };
  }

  // ═════════════════════════════════════════════
  // ACTIVITIES
  // ═════════════════════════════════════════════

  getActivitiesInRange(
    start: Date,
    end: Date
  ): Activity[] {

    return this.activityService
      .getAll()
      .filter(a => {

        const time =
          new Date(
            a.timestamp
          ).getTime();

        return (
          time >= start.getTime() &&
          time <= end.getTime()
        );

      });
  }

  getScoreMap(
    challenge: Challenge
  ): Record<string, number> {

    const start =
      new Date(
        challenge.startDate
      );

    const end =
      new Date(
        challenge.endDate
      );

    const activities =
      this.getActivitiesInRange(
        start,
        end
      );

    return {
      currentUser:
        activities.length
    };
  }

  private getStudyScore(
    activities: Activity[]
  ): number {

    return activities

      .filter(
        a => a.type === 'study'
      )

      .reduce(
        (sum, a) =>
          sum + a.duration,
        0
      );
  }

  private getTrainingScore(
    activities: Activity[]
  ): number {

    return activities

      .filter(
        a => a.type === 'training'
      )

      .reduce(
        (sum, a) =>
          sum +
          (
            a.duration *
            (a.intensity ?? 1)
          ),
        0
      );
  }

  private getMixedScore(
    activities: Activity[]
  ): number {

    return (
      this.getStudyScore(
        activities
      )
      +
      this.getTrainingScore(
        activities
      )
    );
  }

  // ═════════════════════════════════════════════
  // CHALLENGE ACTIVITIES
  // ═════════════════════════════════════════════

  getChallengeActivities(
    challenge: Challenge
  ): Activity[] {

    const start =
      new Date(
        challenge.startDate
      ).getTime();

    const end =
      new Date(
        challenge.endDate
      ).getTime();

    return this.activityService
      .getAll()
      .filter(a => {

        const time =
          new Date(
            a.timestamp
          ).getTime();

        const inTimeRange =
          time >= start &&
          time <= end;

        const typeMatch =
          challenge.type === 'mixed'
            ? true
            : a.type === challenge.type;

        return (
          inTimeRange &&
          typeMatch
        );

      });
  }

  getUserScore(
    challenge: Challenge,
    userId: string
  ): number {

    const activities =
      this.getChallengeActivities(
        challenge
      );

    return activities

      .filter(
        a => a.userId === userId
      )

      .reduce(
        (sum, a) =>
          sum +
          this.activityService
            .getActivityScore(a),

        0
      );
  }

  updateChallenge(challenge: Challenge) {

    const request = {
      title: challenge.title,

      challenge_type:
        this.mapType(challenge.type),

      duration:
        this.mapDuration(challenge.duration),

      start_date:
        challenge.duration === 'custom'
          ? new Date(challenge.startDate).getTime()
          : null,

      end_date:
        challenge.duration === 'custom'
          ? new Date(challenge.endDate).getTime()
          : null
    };

    return this.http
      .put(
        `${this.baseUrl}/challenges/${challenge.id}`,
        request,
        {
          responseType: 'text'
        }
      )
      .pipe(

        tap(() => {

          this.challenges.update(list => {

            const index =
              list.findIndex(
                c => c.id === challenge.id
              );

            if (index === -1) {
              return list;
            }

            const copy = [...list];

            copy[index] = challenge;

            return copy;

          });

        })

      );
  }
}
