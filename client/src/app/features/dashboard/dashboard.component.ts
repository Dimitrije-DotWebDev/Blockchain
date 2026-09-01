import { Component, effect } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ActivityService } from '../../core/activity/activity.service';
import { AuthService } from '../../core/auth/auth.service';
import { ChallengeService } from '../../core/challenge/challenge.service';

@Component({
  selector: 'app-dashboard',
  imports: [RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {

  activities;
  public challenges;
  constructor(
    private activityService: ActivityService,
    public auth: AuthService,
    public challengeService: ChallengeService
  ) {
    this.activities = this.activityService.getActivities();
    this.challenges = this.challengeService.getAllChallenges();
    effect(() => {
      const loggedIn = this.auth.isLoggedIn();

      if (!loggedIn) {
        return;
      }

      this.activityService.loadActivities().subscribe({
        error: err => {
          console.error('Failed to load activities:', err);
        }
      });

      this.challengeService.loadChallenges().subscribe({
        error: err => {
          console.error('Failed to load challenges:', err);
        }
      });
    });
  }

  get total() {
    return this.auth.isLoggedIn()
      ? this.activities().length
      : 0;
  }

  get studyCount() {
    return this.auth.isLoggedIn()
      ? this.activities().filter(a => a.type === 'study').length
      : 0;
  }

  get trainingCount() {
    return this.auth.isLoggedIn()
      ? this.activities().filter(a => a.type === 'training').length
      : 0;
  }

}