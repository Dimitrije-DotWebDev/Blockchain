import { Component, signal } from '@angular/core';
import { ActivityService } from '../../core/activity/activity.service';
import { ActivityType } from '../../shared/models/activity.model';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-add-activity',
  imports: [FormsModule],
  templateUrl: './add-activity.component.html',
  styleUrl: './add-activity.component.scss'
})
export class AddActivityComponent {

  type: ActivityType = 'study';
  description = '';
  duration = 0;
  intensity?: number;

  successMessage = signal('');
  errorMessage = signal('');

  constructor(
    private activityService: ActivityService
  ) {}

  onSubmit(): void {

    if (!this.duration || this.duration <= 0) {
      return;
    }

    this.successMessage.set('');
    this.errorMessage.set('');

    this.activityService
      .addActivity(
        this.type,
        this.description,
        this.duration,
        this.type === 'training'
          ? this.intensity
          : undefined
      )
      .subscribe({

        next: () => {

          this.successMessage.set(
            'Activity successfully added!'
          );

          setTimeout(() => {
            this.successMessage.set('');
          }, 2000);

          this.reset();
        },

        error: (err) => {

          console.error(
            'FAILED TO ADD ACTIVITY:',
            err
          );

          this.errorMessage.set(
            'Failed to add activity. Please try again.'
          );
        }

      });
  }

  private reset(): void {

    this.description = '';
    this.duration = 0;
    this.intensity = undefined;
  }
}
