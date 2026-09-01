import { Component, HostListener, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {

  loginOpen = signal(false);
  menuOpen = signal(false);
  scrolled = signal(false);
  registerOpen = signal(false);
  registerError = '';
  registerSuccess = '';
  loginMessage = '';
  constructor(
    public auth: AuthService,
    private router: Router
  ) {}

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }

  openLogin(): void {
    this.loginOpen.set(true);
    this.menuOpen.set(false);
  }

  closeLogin(): void {
    this.loginOpen.set(false);
  }

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  onOverlayClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-overlay')) {
      this.closeLogin();
    }
  }

  onLogin(event: Event): void {
    event.preventDefault();

    const username = (document.getElementById('username') as HTMLInputElement).value;
    const password = (document.getElementById('password') as HTMLInputElement).value;

    this.auth.login(username, password).subscribe({
      next: () => {
        this.closeLogin();
        this.router.navigate(['/']);
      },
      error: () => {
        alert('Login failed');
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }

  openRegister(): void {
    this.loginOpen.set(false);
    this.registerOpen.set(true);
  }

  closeRegister(): void {
    this.registerOpen.set(false);
  }

  switchToLogin(): void {
    this.registerOpen.set(false);
    this.loginOpen.set(true);
  }
  onRegister(event: Event): void {
    event.preventDefault();

    const form = event.target as HTMLFormElement;

    const usernameInput =
      form.querySelector('#register-username') as HTMLInputElement;

    const passwordInput =
      form.querySelector('#register-password') as HTMLInputElement;

    const confirmPasswordInput =
      form.querySelector('#register-confirm-password') as HTMLInputElement;

    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    this.registerError = '';
    this.registerSuccess = '';

    if (!username) {
      this.registerError = 'Please enter a username.';
      return;
    }

    if (!password) {
      this.registerError = 'Please enter a password.';
      return;
    }

    if (!confirmPassword) {
      this.registerError = 'Please confirm your password.';
      return;
    }

    if (password !== confirmPassword) {
      this.registerError = 'Passwords do not match.';
      return;
    }

    this.auth.register(username, password).subscribe({
      next: response => {
        console.log('REGISTER SUCCESS:', response);

        this.registerError = '';
        this.registerSuccess = '';

        form.reset();

        setTimeout(() => {
          this.closeRegister();
          this.loginMessage = 'Registration successful! Please log in.';
          this.openLogin();
        }, 1500);
      },

      error: err => {
        console.error('REGISTER ERROR:', err);

        if (err.status === 409) {
          this.registerError = 'Username is already taken.';
        } else if (err.status === 400) {
          this.registerError = 'Invalid registration data.';
        } else {
          this.registerError = 'Registration failed. Please try again.';
        }

        this.registerSuccess = '';
      }
    });

    // API poziv ćemo dodati sledeće
  }
}