import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { CurrencyPipe } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { ApiService } from '../../core/api.service';
import { ServiceItem } from '../../core/models';
import { TooltipDirective } from '../../shared/tooltip.directive';
import { UiService } from '../../shared/ui.service';
import { ServiceDialogComponent, ServiceDialogResult } from './service-dialog.component';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [CurrencyPipe, TooltipDirective, FontAwesomeModule],
  templateUrl: './services.component.html',
  styleUrl: './services.component.css',
})
export class ServicesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly ui = inject(UiService);
  private readonly dialog = inject(Dialog);

  readonly services = signal<ServiceItem[]>([]);
  readonly searchTerm = signal('');
  readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  readonly icons = { add: faPlus, edit: faPen, delete: faTrash };
  readonly filteredServices = computed(() => {
    const search = this.normalize(this.searchTerm());
    const status = this.statusFilter();
    return this.services().filter((service) => {
      const matchesSearch =
        !search ||
        [service.name, String(service.price), `${service.durationMinutes} min`].some((value) => this.normalize(value).includes(search));
      const matchesStatus =
        status === 'all' || (status === 'active' && service.isActive) || (status === 'inactive' && !service.isActive);
      return matchesSearch && matchesStatus;
    });
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.services().subscribe((services) => this.services.set(services));
  }

  updateSearch(event: Event) {
    this.searchTerm.set(this.inputValue(event));
  }

  updateStatus(event: Event) {
    this.statusFilter.set(this.inputValue(event) as 'all' | 'active' | 'inactive');
  }

  clearFilters() {
    this.searchTerm.set('');
    this.statusFilter.set('all');
  }

  create() {
    const ref = this.dialog.open<ServiceDialogResult>(ServiceDialogComponent, {
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.createService(result).subscribe(() => {
        this.ui.toast('Servicio creado');
        this.load();
      });
    });
  }

  edit(service: ServiceItem) {
    const ref = this.dialog.open<ServiceDialogResult>(ServiceDialogComponent, {
      data: { service },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.updateService(service.id, result).subscribe(() => {
        this.ui.toast('Servicio actualizado');
        this.load();
      });
    });
  }

  async remove(id: string) {
    const confirmed = await this.ui.confirm({
      title: 'Eliminar servicio',
      message: 'Eliminar un servicio puede afectar citas asociadas. Confirma si deseas continuar.',
      confirmText: 'Eliminar',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.api.deleteService(id).subscribe({
      next: () => {
        this.ui.toast('Servicio eliminado');
        this.load();
      },
      error: () => this.ui.toast('No se pudo eliminar', 'Revisa si tiene citas asociadas.', 'error'),
    });
  }

  private inputValue(event: Event) {
    return (event.target as HTMLInputElement).value;
  }

  private normalize(value: string | undefined) {
    return (value || '').trim().toLowerCase();
  }
}
