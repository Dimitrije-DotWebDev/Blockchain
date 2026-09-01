import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

import {
  ChallengeService,
  ParticipationFilter,
  OwnershipFilter,
  StatusFilter,
  ChallengeFilters
} from '../../core/challenge/challenge.service';

@Component({
  selector: 'app-challenges',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule
  ],
  templateUrl: './challenges.component.html',
  styleUrl: './challenges.component.scss',
})
export class ChallengesComponent
  implements OnInit {

  participationFilter:
    ParticipationFilter = 'all';

  ownershipFilter:
    OwnershipFilter = 'all';

  statusFilter:
    StatusFilter = 'all';

  constructor(
    public challengeService: ChallengeService
  ) {}

  ngOnInit(): void {

    this.challengeService
      .loadChallenges()
      .subscribe();

  }

  get filteredChallenges() {

    const filters: ChallengeFilters = {

      participation:
        this.participationFilter,

      ownership:
        this.ownershipFilter,

      status:
        this.statusFilter

    };

    return this.challengeService
      .getFilteredChallenges(
        filters
      );
  }

  resetFilters(): void {

    this.participationFilter = 'all';

    this.ownershipFilter = 'all';

    this.statusFilter = 'all';
  }
}