import { Directive, HostBinding, Input } from '@angular/core';

@Directive({
  selector: '[appTooltip]',
  standalone: true,
})
export class TooltipDirective {
  @Input('appTooltip') tooltip = '';

  @HostBinding('class.has-tooltip')
  readonly hasTooltip = true;

  @HostBinding('attr.data-tooltip')
  get tooltipText() {
    return this.tooltip;
  }
}
