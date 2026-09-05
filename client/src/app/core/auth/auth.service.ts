import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface MeUser {
  id: string;
  username: string;
  role: string;
  is_active: boolean;
  total_points: number;
  streak_days: number;
  wallet_address: string | null;
  wallet_verified: boolean;
  auto_sync_activities: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly baseUrl = environment.apiUrl;

  token = signal<string | null>(localStorage.getItem('token'));
  currentUser = signal<MeUser | null>(null);
  isLoggedIn = signal(!!localStorage.getItem('token'));

  constructor(private http: HttpClient) {

    if (!this.token()) {
      return;
    }

    this.loadMe().subscribe({
      error: () => this.logout()
    });
  }

  //──────────────────────────────────────────────
  // LOGIN
  //──────────────────────────────────────────────

  login(username: string, password: string) {
    return this.http
      .post<{ token: string }>(
        `${this.baseUrl}/auth/login`,
        {
          username,
          password
        }
      )
      .pipe(
        tap(res => {
          this.setToken(res.token);

          this.loadMe().subscribe({
            error: () => this.logout()
          });
        })
      );
  }

  //──────────────────────────────────────────────
  // REGISTER
  //──────────────────────────────────────────────

  register(username: string, password: string) {
    return this.http.post(
      `${this.baseUrl}/auth/register`,
      {
        username,
        password
      },
      {
        responseType: 'text'
      }
    );
  }

  //──────────────────────────────────────────────
  // CURRENT USER
  //──────────────────────────────────────────────

  loadMe() {
    return this.http
      .get<MeUser>(`${this.baseUrl}/me`)
      .pipe(
        tap(user => {
          this.currentUser.set(user);
        })
      );
  }

  //──────────────────────────────────────────────
  // SESSION
  //──────────────────────────────────────────────

  private setToken(token: string): void {
    this.token.set(token);
    this.isLoggedIn.set(true);

    localStorage.setItem('token', token);
  }

  logout(): void {
    this.token.set(null);
    this.currentUser.set(null);
    this.isLoggedIn.set(false);

    localStorage.removeItem('token');
  }

  //──────────────────────────────────────────────
  // HELPERS
  //──────────────────────────────────────────────

  getUserId(): string | null {
    return this.currentUser()?.id ?? null;
  }

  getCurrentUser(): MeUser | null {
    return this.currentUser();
  }
}
