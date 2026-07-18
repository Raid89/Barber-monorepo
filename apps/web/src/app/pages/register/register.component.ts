import { Component, inject, signal } from '@angular/core';
import { email, FormField, form, minLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormField, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly model = signal({
    businessName: '',
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  readonly registerForm = form(this.model, (path) => {
    required(path.businessName);
    minLength(path.businessName, 2);
    required(path.name);
    minLength(path.name, 2);
    required(path.email);
    email(path.email);
    required(path.phone);
    required(path.password);
    minLength(path.password, 8);
  });

  submit() {
    if (!this.registerForm().valid()) return;
    this.loading.set(true);
    this.error.set('');
    this.auth.register(this.model()).subscribe({
      next: () => this.router.navigateByUrl('/dashboard'),
      error: () => {
        this.error.set('No fue posible registrar el negocio');
        this.loading.set(false);
      },
    });
  }
}
