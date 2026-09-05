import {
  Component,
  OnDestroy,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';

import {
  firstValueFrom,
  interval,
  Subscription
} from 'rxjs';

import { ChallengeService } from '../../core/challenge/challenge.service';

import { Challenge } from '../../shared/models/challenge.model';
import { Activity } from '../../shared/models/activity.model';

import { AuthService } from '../../core/auth/auth.service';
import { ActivityService } from '../../core/activity/activity.service';
import { ChallengeBlockchainService } from '../../blockchain/services/challenge-blockchain.service';
import { ChallengeBlockchainState } from '../../blockchain/models/challenge-blockchain.model';


@Component({
  selector: 'app-challenge-detail',
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './challenge-detail.component.html',
  styleUrl: './challenge-detail.component.scss',
})
export class ChallengeDetailComponent
  implements OnDestroy {

  challenge: Challenge | null = null;

  activities: Activity[] = [];

  progress = 0;

  timeLeft = '';

  leaderboard: {
    userId: string;
    score: number;
    username: string;
  }[] = [];

  joining = false;

  joinError = '';

  joinPassword = '';

  blockchainState: ChallengeBlockchainState | null = null;

  blockchainLoading = false;

  blockchainMessage = '';

  blockchainError = '';

  activityVerification: Record<string, boolean> = {};

  verifyingActivities = false;

  verificationMessage = '';

  loading = true;

  private leaderboardSubscription?: Subscription;


  constructor(
    private route: ActivatedRoute,
    private challengeService: ChallengeService,
    private challengeBlockchainService: ChallengeBlockchainService,
    private activityService: ActivityService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) {

    const id =
      this.route.snapshot.paramMap.get('id');

    if (!id) {

      this.loading = false;

      return;
    }


    // =================================================
    // CHECK IF CHALLENGE IS ALREADY LOADED
    // =================================================

    const existingChallenge =
      this.challengeService.getChallengeById(id);

    if (existingChallenge) {

      this.setChallengeData(
        existingChallenge
      );

      this.loading = false;

      return;
    }


    // =================================================
    // LOAD CHALLENGE FROM BACKEND
    // =================================================

    this.challengeService
      .loadChallenge(id)
      .subscribe({

        next: (challenge) => {

          console.log(
            'LOADED CHALLENGE:',
            challenge
          );

          this.setChallengeData(
            challenge
          );

          this.loading = false;

          this.cdr.detectChanges();
        },

        error: (err) => {

          console.error(
            'LOAD ERROR:',
            err
          );

          this.challenge = null;

          this.loading = false;

          this.cdr.detectChanges();
        }

      });
  }


  // =================================================
  // SET CHALLENGE DATA
  // =================================================

  private setChallengeData(
    challenge: Challenge
  ): void {

    this.challenge = challenge;


    // =================================================
    // ACTIVITIES
    // =================================================

    this.activities = [];


    // =================================================
    // BLOCKCHAIN
    // =================================================

    this.loadActivityData();


    // =================================================
    // PROGRESS
    // =================================================

    this.progress =
      this.challengeService
        .getChallengeProgress(
          challenge
        );


    // =================================================
    // TIME LEFT
    // =================================================

    this.timeLeft =
      this.challengeService
        .getTimeLeft(
          challenge
        );


    // =================================================
    // INITIAL LEADERBOARD
    // =================================================

    this.loadLeaderboard();


    // =================================================
    // AUTO REFRESH LEADERBOARD
    // =================================================

    this.leaderboardSubscription =
      interval(5000)
        .subscribe(() => {

          this.loadLeaderboard();

        });
  }


  private async loadActivityData(): Promise<void> {

    if (!this.challenge) {
      return;
    }

    try {

      await firstValueFrom(
        this.activityService.loadActivities()
      );

      this.activities =
        this.challengeService
          .getChallengeActivities(
            this.challenge
          );

      await this.refreshChallengeBlockchainState();

    } catch (error) {

      console.error(
        'FAILED TO LOAD CHALLENGE ACTIVITIES:',
        error
      );
    }
  }


  async initializeChallengeContract(): Promise<void> {

    if (
      !this.challenge ||
      !this.isOwner ||
      this.blockchainLoading
    ) {
      return;
    }

    this.blockchainLoading = true;
    this.blockchainMessage = '';
    this.blockchainError = '';

    try {

      const address =
        await this.challengeBlockchainService
          .createChallengeContract(
            this.challenge
          );

      this.blockchainMessage =
        `Challenge contract created: ${address}`;

      await this.refreshChallengeBlockchainState();

    } catch (error) {

      this.blockchainError =
        this.getBlockchainError(error);

    } finally {

      this.blockchainLoading = false;
      this.cdr.detectChanges();
    }
  }


  async synchronizeChallengeActivities(): Promise<void> {

    if (
      !this.challenge ||
      this.blockchainLoading
    ) {
      return;
    }

    this.blockchainLoading = true;
    this.blockchainMessage = '';
    this.blockchainError = '';

    try {

      const submitted =
        await this.challengeBlockchainService
          .synchronizeActivities(
            this.challenge,
            this.activities
          );

      this.blockchainMessage = submitted === 0
        ? 'All eligible activities are already on-chain.'
        : `${submitted} activities submitted on-chain.`;

      await this.refreshChallengeBlockchainState();

    } catch (error) {

      this.blockchainError =
        this.getBlockchainError(error);

    } finally {

      this.blockchainLoading = false;
      this.cdr.detectChanges();
    }
  }


  async registerWalletOnChallenge(): Promise<void> {

    if (
      !this.challenge ||
      this.blockchainLoading
    ) {
      return;
    }

    this.blockchainLoading = true;
    this.blockchainMessage = '';
    this.blockchainError = '';

    try {

      const submitted =
        await this.challengeBlockchainService
          .joinAndSynchronizeActivities(
            this.challenge,
            this.activities
          );

      this.blockchainMessage = submitted === 0
        ? 'Wallet registered for this challenge.'
        : `Wallet registered and ${submitted} earlier activities were submitted.`;

      await this.refreshChallengeBlockchainState();

    } catch (error) {

      this.blockchainError =
        this.getBlockchainError(error);

    } finally {

      this.blockchainLoading = false;
      this.cdr.detectChanges();
    }
  }


  private async refreshChallengeBlockchainState(): Promise<void> {

    if (!this.challenge) {
      return;
    }

    try {

      this.blockchainState =
        await this.challengeBlockchainService
          .getState(
            this.challenge,
            this.activities
          );

    } catch (error) {

      console.error(
        'FAILED TO LOAD CHALLENGE CONTRACT:',
        error
      );

      this.blockchainState = null;
    }

    this.cdr.detectChanges();
  }


  async verifyChallengeActivities(): Promise<void> {

    if (
      !this.challenge ||
      !this.blockchainState?.contractAddress ||
      this.verifyingActivities
    ) {
      return;
    }

    this.verifyingActivities = true;
    this.verificationMessage = '';
    this.activityVerification = {};

    try {
      for (const activity of this.activities) {
        this.activityVerification[activity.id] =
          await this.challengeBlockchainService
            .verifyActivityInChallenge(
              this.challenge,
              activity
            );
      }

      const validCount = Object.values(
        this.activityVerification
      ).filter(Boolean).length;

      this.verificationMessage =
        `${validCount} of ${this.activities.length} challenge activities verified on-chain.`;

    } finally {
      this.verifyingActivities = false;
      this.cdr.detectChanges();
    }
  }


  private getBlockchainError(error: unknown): string {

    if (
      typeof error === 'object' &&
      error !== null &&
      'shortMessage' in error &&
      typeof error.shortMessage === 'string'
    ) {
      return error.shortMessage;
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Blockchain operation failed.';
  }


  // =================================================
  // LOAD LEADERBOARD
  // =================================================

  private loadLeaderboard(): void {

    if (!this.challenge) {
      return;
    }


    this.challengeService
      .getLeaderboard(
        this.challenge.id
      )
      .subscribe({

        next: (leaderboard) => {

          console.log(
            'LEADERBOARD UPDATED:',
            leaderboard
          );

          this.leaderboard =
            leaderboard;

          this.cdr.detectChanges();
        },

        error: (err) => {

          console.error(
            'FAILED TO LOAD LEADERBOARD:',
            err
          );

        }

      });
  }


  // =================================================
  // DESTROY
  // =================================================

  ngOnDestroy(): void {

    this.leaderboardSubscription
      ?.unsubscribe();

  }


  // =================================================
  // CURRENT USER
  // =================================================

  get currentUserId(): string | null {

    return this.authService.getUserId();

  }


  // =================================================
  // JOIN CHALLENGE
  // =================================================

  joinChallenge(): void {

    if (
      !this.challenge ||
      this.joining ||
      !this.canJoinChallenge
    ) {

      return;
    }


    this.joining = true;

    this.joinError = '';


    this.challengeService
      .joinChallenge(
        this.challenge.id,
        this.joinPassword
      )
      .subscribe({

        next: async () => {

          console.log(
            'JOIN SUCCESS'
          );

          this.joining = false;
          this.joinPassword = '';


          this.challenge = {

            ...this.challenge!,

            isJoined: true

          };


          console.log(
            'joining:',
            this.joining
          );

          console.log(
            'isJoined:',
            this.challenge.isJoined
          );


          this.cdr.detectChanges();

          try {

            const submitted =
              await this.challengeBlockchainService
                .joinAndSynchronizeActivities(
                  this.challenge!,
                  this.activities
                );

            this.blockchainMessage = submitted === 0
              ? 'Wallet joined the challenge.'
              : `Wallet joined and ${submitted} earlier activities were submitted.`;

            await this.refreshChallengeBlockchainState();

          } catch (error) {

            this.joinError =
              `Application join succeeded. ${this.getBlockchainError(error)}`;

            this.cdr.detectChanges();
          }
        },

        error: (err) => {

          console.error(
            'JOIN ERROR:',
            err
          );

          this.joining = false;

          this.joinError =
            typeof err.error === 'string'
              ? err.error
              : 'Failed to join challenge. Please try again.';


          this.cdr.detectChanges();
        }

      });

  }


  // =================================================
  // OWNER
  // =================================================

  get isOwner(): boolean {

    if (!this.challenge) {
      return false;
    }

    return (
      this.challenge.createdBy ===
      this.currentUserId
    );
  }


  get canJoinChallenge(): boolean {

    if (!this.challenge) {
      return false;
    }

    return (
      this.challengeService
        .isChallengeActive(
          this.challenge
        ) &&
      !!this.blockchainState?.contractAddress
    );
  }


  get canInitializeBlockchain(): boolean {

    if (!this.challenge) {
      return false;
    }

    return (
      Date.now() <=
      new Date(
        this.challenge.endDate
      ).getTime()
    );
  }


  // =================================================
  // EDIT CHALLENGE
  // =================================================

  editChallenge(): void {

    if (
      !this.challenge ||
      !this.isOwner
    ) {

      return;
    }


    this.router.navigate([
      '/challenges',
      this.challenge.id,
      'edit'
    ]);
  }
}
