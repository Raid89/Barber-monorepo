import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { ApiService } from '../../core/api.service';
import { Client } from '../../core/models';
import { TooltipDirective } from '../../shared/tooltip.directive';
import { UiService } from '../../shared/ui.service';
import { ClientDialogComponent, ClientDialogResult } from './client-dialog.component';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [TooltipDirective, FontAwesomeModule],
  templateUrl: './clients.component.html',
  styleUrl: './clients.component.css',
})
export class ClientsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly ui = inject(UiService);
  private readonly dialog = inject(Dialog);

  readonly clients = signal<Client[]>([]);
  readonly searchTerm = signal('');
  readonly icons = { add: faPlus, edit: faPen, delete: faTrash };
  readonly filteredClients = computed(() => {
    const search = this.normalize(this.searchTerm());
    if (!search) return this.clients();
    return this.clients().filter((client) =>
      [client.name, client.phone, client.notes].some((value) => this.normalize(value).includes(search)),
    );
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.clients().subscribe((clients) => this.clients.set(clients));
  }

  updateSearch(event: Event) {
    this.searchTerm.set(this.inputValue(event));
  }

  clearFilters() {
    this.searchTerm.set('');
  }

  create() {
    const ref = this.dialog.open<ClientDialogResult>(ClientDialogComponent, {
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.createClient(result).subscribe(() => {
        this.ui.toast('Cliente creado');
        this.load();
      });
    });
  }

  edit(client: Client) {
    const ref = this.dialog.open<ClientDialogResult>(ClientDialogComponent, {
      data: { client },
      panelClass: 'app-dialog-panel',
      backdropClass: 'app-dialog-backdrop',
    });
    ref.closed.subscribe((result) => {
      if (!result) return;
      this.api.updateClient(client.id, result).subscribe(() => {
        this.ui.toast('Cliente actualizado');
        this.load();
      });
    });
  }

  async remove(id: string) {
    const confirmed = await this.ui.confirm({
      title: 'Eliminar cliente',
      message: 'Esta accion no se puede deshacer. Las citas asociadas pueden impedir la eliminacion.',
      confirmText: 'Eliminar',
      tone: 'danger',
    });
    if (!confirmed) return;
    this.api.deleteClient(id).subscribe({
      next: () => {
        this.ui.toast('Cliente eliminado');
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
