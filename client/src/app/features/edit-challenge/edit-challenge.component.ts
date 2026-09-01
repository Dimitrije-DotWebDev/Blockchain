import {
  Component,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ActivatedRoute,
  Router
} from '@angular/router';

import { ChallengeService } from '../../core/challenge/challenge.service';

import {
  Challenge,
  ChallengeDuration,
  ChallengeType
} from '../../shared/models/challenge.model';


@Component({
  selector: 'app-edit-challenge',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './edit-challenge.component.html',
  styleUrl: './edit-challenge.component.scss'
})
export class EditChallengeComponent {

  challenge: Challenge | null = null;

  title = '';

  type: ChallengeType = 'study';

  duration: ChallengeDuration = 'week';

  useCustomDates = false;

  startDate = '';

  endDate = '';

  loading = true;

  saving = false;

  errorMessage = '';


  constructor(
    private route: ActivatedRoute,
    private challengeService: ChallengeService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {

    const id =
      this.route.snapshot.paramMap.get('id');

    console.log(
      'EDIT CHALLENGE ID:',
      id
    );


    if (!id) {

      console.error(
        'NO CHALLENGE ID'
      );

      this.loading = false;

      this.router.navigate([
        '/challenges'
      ]);

      return;
    }


    this.challengeService
      .loadChallenge(id)
      .subscribe({

        next: challenge => {

          console.log(
            'EDIT CHALLENGE LOADED:',
            challenge
          );


          this.challenge = challenge;


          this.title =
            challenge.title;


          this.type =
            challenge.type;


          this.duration =
            challenge.duration;


          this.useCustomDates =
            challenge.duration === 'custom';


          this.startDate =
            this.toDateInputValue(
              challenge.startDate
            );


          this.endDate =
            this.toDateInputValue(
              challenge.endDate
            );


          console.log(
            'EDIT FORM:',
            {
              title: this.title,
              type: this.type,
              duration: this.duration,
              startDate: this.startDate,
              endDate: this.endDate
            }
          );


          this.loading = false;


          // Angularu eksplicitno kažemo
          // da je došlo do promene podataka.
          this.cdr.detectChanges();

        },


        error: err => {

          console.error(
            'EDIT CHALLENGE LOAD ERROR:',
            err
          );


          this.errorMessage =
            'Failed to load challenge.';


          this.loading = false;


          this.cdr.detectChanges();

        }

      });

  }


  // =================================================
  // SAVE
  // =================================================

  saveChanges(): void {

    if (
      !this.challenge ||
      !this.title.trim() ||
      this.saving
    ) {

      return;

    }


    this.saving = true;

    this.errorMessage = '';


    const updatedChallenge: Challenge = {

      ...this.challenge,

      title:
        this.title.trim(),

      type:
        this.type,

      duration:
        this.duration,

      startDate:
        this.useCustomDates
          ? new Date(
              this.startDate
            ).toISOString()
          : this.challenge.startDate,

      endDate:
        this.useCustomDates
          ? new Date(
              this.endDate
            ).toISOString()
          : this.challenge.endDate

    };


    this.challengeService
      .updateChallenge(updatedChallenge)
      .subscribe({

        next: () => {

          this.saving = false;


          this.router.navigate([
            '/challenges',
            updatedChallenge.id
          ]);

        },


        error: err => {

          console.error(
            'FAILED TO UPDATE CHALLENGE:',
            err
          );


          this.saving = false;


          this.errorMessage =
            'Failed to update challenge. Please try again.';


          this.cdr.detectChanges();

        }

      });

  }


  // =================================================
  // CANCEL
  // =================================================

  cancel(): void {

    if (!this.challenge) {

      this.router.navigate([
        '/challenges'
      ]);

      return;

    }


    this.router.navigate([
      '/challenges',
      this.challenge.id
    ]);

  }


  // =================================================
  // DURATION
  // =================================================

  onDurationChange(
    value: ChallengeDuration
  ): void {

    this.duration = value;

    this.useCustomDates =
      value === 'custom';


    if (this.useCustomDates) {

      return;

    }


    if (!this.challenge) {

      return;

    }


    this.startDate =
      this.toDateInputValue(
        this.challenge.startDate
      );


    const start =
      new Date(
        this.challenge.startDate
      );


    const end =
      new Date(start);


    switch (value) {

      case 'day':

        end.setDate(
          end.getDate() + 1
        );

        break;


      case 'week':

        end.setDate(
          end.getDate() + 7
        );

        break;


      case 'month':

        end.setMonth(
          end.getMonth() + 1
        );

        break;


      case 'year':

        end.setFullYear(
          end.getFullYear() + 1
        );

        break;

    }


    this.endDate =
      this.toDateInputValue(
        end.toISOString()
      );

  }


  // =================================================
  // DATE INPUT
  // =================================================

  private toDateInputValue(
    value: string
  ): string {

    const date =
      new Date(value);

    return date
      .toISOString()
      .split('T')[0];

  }

}
