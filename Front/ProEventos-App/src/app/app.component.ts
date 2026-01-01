import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { EventFilterComponent } from './event-filter/event-filter.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, EventFilterComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'ProEventos-App';
}
