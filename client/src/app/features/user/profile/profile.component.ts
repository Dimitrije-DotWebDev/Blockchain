import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { UserService } from '../../../core/user/user.service';
import { AuthService, MeUser } from '../../../core/auth/auth.service';
import { WalletService } from '../../../blockchain/services/wallet.service';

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
    private userService: UserService,
    private walletService: WalletService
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

  async verifyWallet(): Promise<void> {

    this.walletSuccess = '';
    this.walletError = '';
    this.walletLoading = true;

    try {

      const wallet =
        await this.walletService.connect();

      const challenge = await firstValueFrom(
        this.userService.createWalletChallenge()
      );

      const signer =
        await this.walletService.getSigner();

      const signature =
        await signer.signMessage(
          challenge.message
        );

      const response = await firstValueFrom(
        this.userService.verifyWallet(
          wallet,
          signature
        )
      );

      this.walletAddress =
        response.wallet_address;

      this.walletSuccess =
        response.message;

      if (this.profile) {

        this.profile = {
          ...this.profile,
          wallet_address:
            response.wallet_address,
          wallet_verified: true
        };

        this.authService.currentUser.set(
          this.profile
        );
      }

    } catch (error: any) {

      console.error(
        'Failed to verify wallet:',
        error
      );

      this.walletError =
        typeof error?.error === 'string'
          ? error.error
          : error?.shortMessage ??
            error?.message ??
            'Failed to verify wallet. Please try again.';

    } finally {

      this.walletLoading = false;
    }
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
