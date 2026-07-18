import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faCalendarCheck } from '@fortawesome/free-solid-svg-icons';
import { Appointment } from '../../core/models';

@Component({
  selector: 'app-appointment-details-dialog',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FontAwesomeModule],
  templateUrl: './appointment-details-dialog.component.html',
  styleUrl: './appointment-details-dialog.component.css',
})
export class AppointmentDetailsDialogComponent {
  readonly data = inject<{ appointment: Appointment }>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  readonly icon = faCalendarCheck;

  close() {
    this.dialogRef.close();
  }
}
