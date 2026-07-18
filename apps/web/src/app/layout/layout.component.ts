import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import {
  faCalendarCheck,
  faCalendarDays,
  faChartLine,
  faCut,
  faGaugeHigh,
  faRightFromBracket,
  faScissors,
  faWandMagicSparkles,
  faUserGroup,
  faUsers,
  faGear,
} from '@fortawesome/free-solid-svg-icons';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FontAwesomeModule],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent {
  readonly icons = {
    brand: faScissors,
    dashboard: faGaugeHigh,
    clients: faUsers,
    barbers: faUserGroup,
    services: faCut,
    appointments: faCalendarCheck,
    calendar: faCalendarDays,
    reports: faChartLine,
    settings: faGear,
    logout: faRightFromBracket,
    sparkle: faWandMagicSparkles,
  };

  constructor(
    readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
