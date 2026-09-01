import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface UserProfile {
  id: string;
  username: string;
  role: string;
  is_active: boolean;
  total_points: number;
  streak_days: number;
  wallet_address: string | null;
  wallet_verified: boolean;
}

export interface MessageResponse {
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {

  private readonly baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  // =========================
  // GET /me
  // =========================

  getMe(): Observable<UserProfile> {
    return this.http.get<UserProfile>(
      `${this.baseUrl}/me`
    );
  }

  // =========================
  // PUT /me/wallet
  // =========================

  updateWallet(
    walletAddress: string
  ): Observable<MessageResponse> {

    return this.http.put<MessageResponse>(
      `${this.baseUrl}/me/wallet`,
      {
        wallet_address: walletAddress
      }
    );
  }

  // =========================
  // PUT /me/password
  // =========================

  changePassword(
    currentPassword: string,
    newPassword: string
  ): Observable<MessageResponse> {

    return this.http.put<MessageResponse>(
      `${this.baseUrl}/me/password`,
      {
        current_password: currentPassword,
        new_password: newPassword
      }
    );
  }
}