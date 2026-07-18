import { Component, OnInit, computed, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ChartConfiguration } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { ApiService } from '../../core/api.service';
import { SalesSummary } from '../../core/models';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CurrencyPipe, BaseChartDirective],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
})
export class ReportsComponent implements OnInit {
  readonly summary = signal<SalesSummary | null>(null);
  readonly loading = signal(false);
  readonly from = signal(this.dateValue(new Date(Date.now() - 29 * 24 * 60 * 60_000)));
  readonly to = signal(this.dateValue(new Date()));
  readonly serviceSearch = signal('');
  readonly barberSearch = signal('');
  readonly rangeLabel = computed(() => {
    const summary = this.summary();
    if (!summary) return '';
    return `${this.longDate(summary.from)} - ${this.longDate(summary.to)}`;
  });
  readonly statusLabels: Record<string, string> = {
    pending: 'Pendientes',
    confirmed: 'Confirmadas',
    completed: 'Completadas',
    cancelled: 'Canceladas',
  };
  readonly chartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, labels: { boxWidth: 12, usePointStyle: true } } },
    scales: {
      x: { grid: { color: 'rgba(20, 28, 32, .06)' } },
      y: { beginAtZero: true, grid: { color: 'rgba(20, 28, 32, .06)' } },
    },
  };
  readonly filteredRevenueByService = computed(() => {
    const search = this.normalize(this.serviceSearch());
    const rows = this.summary()?.revenueByService || [];
    if (!search) return rows;
    return rows.filter((item) => this.normalize(item.serviceName).includes(search));
  });
  readonly filteredRevenueByBarber = computed(() => {
    const search = this.normalize(this.barberSearch());
    const rows = this.summary()?.revenueByBarber || [];
    if (!search) return rows;
    return rows.filter((item) => this.normalize(item.barberName).includes(search));
  });
  readonly dailyRevenueChart = computed<ChartConfiguration<'line'>['data']>(() => {
    const rows = this.summary()?.dailyRevenue ?? [];
    return {
      labels: rows.map((item) => this.shortDate(item.date)),
      datasets: [
        {
          data: rows.map((item) => item.revenue),
          label: 'Ingresos',
          borderColor: '#1f6f68',
          backgroundColor: 'rgba(31, 111, 104, .16)',
          fill: true,
          tension: 0.35,
          pointRadius: 2,
        },
      ],
    };
  });
  readonly statusChart = computed<ChartConfiguration<'doughnut'>['data']>(() => {
    const rows = this.summary()?.statusCounts ?? [];
    return {
      labels: rows.map((item) => this.statusLabels[item.status] ?? item.status),
      datasets: [{
        data: rows.map((item) => item.count),
        backgroundColor: ['#c9952f', '#1f6f68', '#25364a', '#b55335'],
        borderWidth: 0,
      }],
    };
  });
  readonly serviceChart = computed<ChartConfiguration<'bar'>['data']>(() => {
    const rows = (this.summary()?.revenueByService ?? []).slice(0, 6);
    return {
      labels: rows.map((item) => item.serviceName),
      datasets: [{ data: rows.map((item) => item.total), label: 'Ingresos', backgroundColor: '#c9952f', borderRadius: 6 }],
    };
  });
  readonly barberChart = computed<ChartConfiguration<'bar'>['data']>(() => {
    const rows = (this.summary()?.revenueByBarber ?? []).slice(0, 6);
    return {
      labels: rows.map((item) => item.barberName),
      datasets: [{ data: rows.map((item) => item.total), label: 'Ingresos', backgroundColor: '#1f6f68', borderRadius: 6 }],
    };
  });

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.api.salesSummary({ from: this.from(), to: this.to() }).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  updateFrom(event: Event) {
    this.from.set(this.inputValue(event));
  }

  updateTo(event: Event) {
    this.to.set(this.inputValue(event));
  }

  updateServiceSearch(event: Event) {
    this.serviceSearch.set(this.inputValue(event));
  }

  updateBarberSearch(event: Event) {
    this.barberSearch.set(this.inputValue(event));
  }

  clearServiceFilter() {
    this.serviceSearch.set('');
  }

  clearBarberFilter() {
    this.barberSearch.set('');
  }

  private inputValue(event: Event) {
    return (event.target as HTMLInputElement).value;
  }

  private normalize(value: string | undefined) {
    return (value || '').trim().toLowerCase();
  }

  private dateValue(date: Date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }

  private shortDate(date: string) {
    const [, month, day] = date.split('-');
    return `${day}/${month}`;
  }

  private longDate(date: string) {
    const [year, month, day] = date.split('-');
    return `${day}/${month}/${year}`;
  }
}
