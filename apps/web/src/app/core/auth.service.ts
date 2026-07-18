import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { tap } from 'rxjs';
import { AuthResponse, User } from './models';

const API_URL = 'http://localhost:3000/api';
const TOKEN_KEY = 'barber_saas_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentUserSignal = signal<User | null>(null);
  readonly currentUser = computed(() => this.currentUserSignal());

  constructor(private readonly http: HttpClient) {
    if (this.token) this.loadMe().subscribe({ error: () => this.logout() });
  }

  get token() {
    return localStorage.getItem(TOKEN_KEY);
  }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, { email, password }).pipe(
      tap((response) => this.setSession(response)),
    );
  }

  register(payload: { businessName: string; name: string; email: string; password: string }) {
    return this.http.post<AuthResponse>(`${API_URL}/auth/register`, payload).pipe(
      tap((response) => this.setSession(response)),
    );
  }

  loadMe() {
    return this.http.get<User>(`${API_URL}/auth/me`).pipe(tap((user) => this.currentUserSignal.set(user)));
  }

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    this.currentUserSignal.set(null);
  }

  private setSession(response: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, response.accessToken);
    this.currentUserSignal.set(response.user);
  }
}
