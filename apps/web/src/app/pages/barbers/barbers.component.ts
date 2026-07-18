import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { ApiService } from '../../core/api.service';
import { Barber } from '../../core/models';
import { TooltipDirective } from '../../shared/tooltip.directive';
import { UiService } from '../../shared/ui.service';
import { BarberDialogComponent, BarberDialogResult } from './barber-dialog.component';

@Component({
  selector: 'app-barbers',
  standalone: true,
  imports: [TooltipDirective, FontAwesomeModule],
  templateUrl: './barbers.component.html',
  styleUrl: './barbers.component.css',
})
export class BarbersComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly ui = inject(UiService);
  private readonly dialog = inject(Dialog);

  readonly barbers = signal<Barber[]>([]);
  readonly searchTerm = signal('');
  readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  readonly icons = { add: faPlus, edit: faPen, delete: faTrash };
  readonly filteredBarbers = computed(() => {
    const search = this.normalize(this.searchTerm());
    const status = this.statusFilter();
    return this.barbers().filter((barber) => {
      const matchesSearch = !search || [barber.name, barber.phone].some((value) => this.normalize(value).includes(search));
      const matchesStatus =
        status === 'all' || (status === 'active' && barber.isActive) || (status === 'inactive' && !barber.isActive);
      return matchesSearch && matchesStatus;
    });
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.barbers().subscribe((barbers) => this.barbers.set(barbers));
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
    const ref = this.dialog.open<BarberDialogResult>(BarberDialogComponent, {
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.createBarber(result).subscribe(() => {
        this.ui.toast('Barbero creado');
        this.load();
      });
    });
  }

  edit(barber: Barber) {
    const ref = this.dialog.open<BarberDialogResult>(BarberDialogComponent, {
      data: { barber },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.updateBarber(barber.id, result).subscribe(() => {
        this.ui.toast('Barbero actualizado');
        this.load();
      });
    });
  }

  async remove(id: string) {
    const confirmed = await this.ui.confirm({
      title: 'Eliminar barbero',
      message: 'Si tiene citas asociadas, la API puede bloquear la eliminacion para proteger el historial.',
      confirmText: 'Eliminar',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.api.deleteBarber(id).subscribe({
      next: () => {
        this.ui.toast('Barbero eliminado');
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
