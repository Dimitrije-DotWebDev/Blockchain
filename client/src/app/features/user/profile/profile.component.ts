import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { UserService } from '../../../core/user/user.service';
import { AuthService, MeUser } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-profile',
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {

  profile: MeUser | null = null;

  walletAddress = '';

  currentPassword = '';
  newPassword = '';
  repeatPassword = '';

  loading = true;

  walletLoading = false;

  // SIGNALS
  passwordLoading = signal(false);

  walletSuccess = '';
  walletError = '';

  passwordSuccess = signal('');
  passwordError = signal('');

  profileError = '';

  constructor(
    private authService: AuthService,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  //──────────────────────────────────────────────
  // LOAD PROFILE
  //──────────────────────────────────────────────

  private loadProfile(): void {

    this.loading = true;
    this.profileError = '';

    const currentUser = this.authService.getCurrentUser();

    if (currentUser) {
      this.setProfile(currentUser);
      return;
    }

    this.authService.loadMe().subscribe({

      next: user => {
        this.setProfile(user);
      },

      error: err => {

        console.error(
          'Failed to load profile:',
          err
        );

        this.loading = false;

        this.profileError =
          'Failed to load profile. Please try again.';
      }

    });
  }

  //──────────────────────────────────────────────
  // SET PROFILE
  //──────────────────────────────────────────────

  private setProfile(user: MeUser): void {

    this.profile = user;

    this.walletAddress =
      user.wallet_address ?? '';

    this.loading = false;
  }

  //──────────────────────────────────────────────
  // UPDATE WALLET
  //──────────────────────────────────────────────

  updateWallet(): void {

    this.walletSuccess = '';
    this.walletError = '';

    const wallet = this.walletAddress.trim();

    if (!wallet) {

      this.walletError =
        'Wallet address cannot be empty.';

      return;
    }

    this.walletLoading = true;

    this.userService
      .updateWallet(wallet)
      .subscribe({

        next: response => {

          this.walletLoading = false;

          this.walletSuccess =
            response.message ??
            'Wallet updated successfully.';

          if (this.profile) {

            this.profile = {
              ...this.profile,
              wallet_address: wallet,
              wallet_verified: false
            };

            this.authService.currentUser.set(
              this.profile
            );
          }
        },

        error: err => {

          console.error(
            'Failed to update wallet:',
            err
          );

          this.walletLoading = false;

          this.walletError =
            typeof err?.error === 'string'
              ? err.error
              : err?.error?.message ??
                'Failed to update wallet. Please try again.';
        }

      });
  }

  //──────────────────────────────────────────────
  // CHANGE PASSWORD
  //──────────────────────────────────────────────

  changePassword(): void {

    // RESET
    this.passwordSuccess.set('');
    this.passwordError.set('');

    // VALIDATION
    if (!this.currentPassword) {

      this.passwordError.set(
        'Please enter your current password.'
      );

      return;
    }

    if (!this.newPassword) {

      this.passwordError.set(
        'Please enter a new password.'
      );

      return;
    }

    if (this.newPassword.length < 4) {

      this.passwordError.set(
        'New password must be at least 4 characters long.'
      );

      return;
    }

    if (this.newPassword !== this.repeatPassword) {

      this.passwordError.set(
        'Passwords do not match.'
      );

      return;
    }

    // START LOADING
    this.passwordLoading.set(true);

    this.userService
      .changePassword(
        this.currentPassword,
        this.newPassword
      )
      .subscribe({

        //──────────────────────────────
        // SUCCESS
        //──────────────────────────────

        next: response => {

          this.passwordLoading.set(false);

          this.passwordSuccess.set(
            response.message ??
            'Password changed successfully.'
          );

          this.currentPassword = '';
          this.newPassword = '';
          this.repeatPassword = '';
        },

        //──────────────────────────────
        // ERROR
        //──────────────────────────────

        error: err => {

          this.passwordLoading.set(false);

          let message =
            'Failed to change password. Please try again.';

          if (typeof err.error === 'string') {

            message = err.error;

          } else if (err.error?.message) {

            message = err.error.message;
          }

          this.passwordError.set(message);
          
        }
      });
  }
}