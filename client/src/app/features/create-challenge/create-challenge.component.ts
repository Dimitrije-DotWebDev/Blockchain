import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ChallengeService } from '../../core/challenge/challenge.service';
import { Challenge } from '../../shared/models/challenge.model';
import { ActivityType } from '../../shared/models/activity.model';
import { ChallengeDuration } from '../../shared/models/challenge.model';
import { ChallengeBlockchainService } from '../../blockchain/services/challenge-blockchain.service';

@Component({
  selector: 'app-create-challenge',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create-challenge.component.html',
  styleUrl: './create-challenge.component.scss',
})
export class CreateChallengeComponent {

  title = '';

  type: ActivityType = 'study';

  duration: ChallengeDuration = 'week';
  useCustomDates = false;
  startDate = '';
  endDate = '';
  passwordProtected = false;
  joinPassword = '';
  creating = false;

  constructor(
    private challengeService: ChallengeService,
    private challengeBlockchainService: ChallengeBlockchainService,
    private router: Router
  ) {}

  createChallenge() {

    if (
      !this.title.trim() ||
      this.creating ||
      (
        this.passwordProtected &&
        this.joinPassword.length < 4
      )
    ) {
      return;
    }

    this.creating = true;

    const startDate = this.useCustomDates
      ? new Date(this.startDate)
      : new Date();

    const endDate = this.useCustomDates
      ? new Date(this.endDate)
      : this.calculateEndDate();

    const challenge: Challenge = {
      id: crypto.randomUUID(),

      title: this.title,

      type: this.type,
      duration: this.duration,

      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),

      createdBy: 'current-user',

      participants: ['current-user'],
      isJoined: true,
      passwordProtected: this.passwordProtected,
      joinPassword: this.passwordProtected
        ? this.joinPassword
        : undefined,
      createdAt: new Date().toISOString()
    };

    this.challengeService.addChallenge(challenge).subscribe({
      next: async (challengeId) => {
        const createdChallenge: Challenge = {
          ...challenge,
          id: challengeId.trim()
        };

        try {
          await this.challengeBlockchainService
            .createChallengeContract(createdChallenge);
        } catch (error) {
          console.warn(
            'Challenge was saved, but automatic blockchain initialization failed. It can be retried from the challenge page.',
            error
          );
        } finally {
          this.creating = false;
          await this.router.navigate([
            '/challenges',
            createdChallenge.id
          ]);
        }
      },
      error: () => {
        this.creating = false;
      }
    });
  }

  private calculateEndDate(): Date {

    const end = new Date();

    switch (this.duration) {

      case 'day':
        end.setDate(end.getDate() + 1);
        break;

      case 'week':
        end.setDate(end.getDate() + 7);
        break;

      case 'month':
        end.setMonth(end.getMonth() + 1);
        break;

      case 'year':
        end.setFullYear(end.getFullYear() + 1);
        break;

      default:
        end.setDate(end.getDate() + 7);
        break;
    }

    return end;
  }
  onDurationChange(value: ChallengeDuration) {
    this.duration = value;

    this.useCustomDates = value === 'custom';

    if (!this.useCustomDates) {
      const end = this.calculateEndDate();
      this.startDate = new Date().toISOString();
      this.endDate = end.toISOString();
    }
  }
}
