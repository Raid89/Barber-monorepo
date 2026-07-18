import { Component, OnInit, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { SalesSummary } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  readonly summary = signal<SalesSummary | null>(null);

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.api.salesSummary().subscribe((summary) => this.summary.set(summary));
  }
}
