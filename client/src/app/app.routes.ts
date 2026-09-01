import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth-guard';
import { ProfileComponent } from './features/user/profile/profile.component';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component')
        .then(m => m.DashboardComponent)
  },
  {
    path: 'add',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/add-activity/add-activity.component')
        .then(m => m.AddActivityComponent)
  },
  {
    path: 'history',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/history/history.component')
        .then(m => m.HistoryComponent)
  },
  {
    path: 'challenges',
    loadComponent: () =>
      import('./features/challenges/challenges.component')
        .then(m => m.ChallengesComponent)
  },
  {
    path: 'challenges/create',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/create-challenge/create-challenge.component')
        .then(m => m.CreateChallengeComponent)
  },
  {
    path: 'challenges/:id',
    loadComponent: () =>
      import('./features/challenge-detail/challenge-detail.component')
        .then(m => m.ChallengeDetailComponent)
  },
  {
    path: 'profile',
    component: ProfileComponent,
    canActivate: [authGuard]
  },
  {
  path: 'challenges/:id/edit',
    loadComponent: () =>
      import('./features/edit-challenge/edit-challenge.component')
        .then(m => m.EditChallengeComponent)
  }
];
