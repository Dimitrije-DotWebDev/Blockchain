import {
  Component,
  OnDestroy,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';

import {
  interval,
  Subscription
} from 'rxjs';

import { ChallengeService } from '../../core/challenge/challenge.service';
import { ChainComponent } from '../../shared/components/chain/chain.component';
import { BlockchainService } from '../../blockchain/services/blockchain.service';

import { Challenge } from '../../shared/models/challenge.model';
import { Activity } from '../../shared/models/activity.model';
import { BlockchainBlock } from '../../blockchain/models/blockchain-block.model';

import { AuthService } from '../../core/auth/auth.service';


@Component({
  selector: 'app-challenge-detail',
  imports: [
    CommonModule,
    ChainComponent
  ],
  templateUrl: './challenge-detail.component.html',
  styleUrl: './challenge-detail.component.scss',
})
export class ChallengeDetailComponent
  implements OnDestroy {

  challenge: Challenge | null = null;

  activities: Activity[] = [];

  blocks: BlockchainBlock[] = [];

  brokenIndex = -1;

  progress = 0;

  timeLeft = '';

  leaderboard: {
    userId: string;
    score: number;
    username: string;
  }[] = [];

  joining = false;

  joinError = '';

  loading = true;

  private leaderboardSubscription?: Subscription;


  constructor(
    private route: ActivatedRoute,
    private challengeService: ChallengeService,
    private blockchainService: BlockchainService,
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

    this.activities =
      this.challengeService
        .getChallengeActivities(
          challenge
        );


    // =================================================
    // BLOCKCHAIN
    // =================================================

    this.loadBlockchainData();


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


  // =================================================
  // LOAD BLOCKCHAIN DATA
  // =================================================

  private async loadBlockchainData(): Promise<void> {

    // ---------------------------------------------
    // Get blocks already stored locally
    // ---------------------------------------------

    const storedBlocks =
      this.blockchainService.getChain();


    // ---------------------------------------------
    // Only blocks belonging to challenge activities
    // ---------------------------------------------

    this.blocks =
      this.activities
        .map(activity =>
          storedBlocks.find(
            block =>
              block.activityId === activity.id
          )
        )
        .filter(
          (block): block is BlockchainBlock =>
            block !== undefined
        );


    console.log(
      'CHALLENGE ACTIVITIES:',
      this.activities
    );

    console.log(
      'CHALLENGE BLOCKS:',
      this.blocks
    );


    // ---------------------------------------------
    // Validate local chain
    // ---------------------------------------------

    this.brokenIndex =
      await this.blockchainService
        .findBrokenBlockIndex(
          this.activities,
          this.blocks
        );


    console.log(
      'CHALLENGE BROKEN BLOCK INDEX:',
      this.brokenIndex
    );


    this.cdr.detectChanges();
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
      this.joining
    ) {

      return;
    }


    this.joining = true;

    this.joinError = '';


    this.challengeService
      .joinChallenge(
        this.challenge.id
      )
      .subscribe({

        next: () => {

          console.log(
            'JOIN SUCCESS'
          );

          this.joining = false;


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
        },

        error: (err) => {

          console.error(
            'JOIN ERROR:',
            err
          );

          this.joining = false;

          this.joinError =
            'Failed to join challenge. Please try again.';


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