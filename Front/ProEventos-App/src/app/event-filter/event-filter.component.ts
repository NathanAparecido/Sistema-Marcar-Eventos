import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService, EventItem } from '../services/event.service';

@Component({
  selector: 'app-event-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './event-filter.component.html',
  styleUrls: ['./event-filter.component.scss'],
})
export class EventFilterComponent {
  q = '';
  from = '';
  to = '';
  category = '';
  results: EventItem[] = [];
  loading = false;
  error = '';
  successMessage = '';

  // Paginação
  currentPage = 1;
  itemsPerPage = 6;
  totalPages = 0;
  paginatedResults: EventItem[] = [];

  // Modal cadastro/edicao
  showModal = false;
  isEditing = false;
  editingEventId: number | null = null;
  newEvent = {
    tema: '',
    local: '',
    dataEvento: '',
    qtdPessoas: undefined as number | undefined,
    lote: '',
    imagemURL: '',
  };

  constructor(private eventService: EventService) {}

  search() {
    this.loading = true;
    this.error = '';
    this.successMessage = '';
    this.currentPage = 1;
    this.eventService
      .query({ q: this.q, from: this.from, to: this.to, category: this.category })
      .subscribe({
        next: (r) => {
          console.log('Eventos retornados:', r); // Debug
          this.results = r;
          this.calculatePagination();
          this.loading = false;
        },
        error: (e) => {
          console.error('Erro ao buscar eventos:', e);
          this.error = `Erro ao buscar eventos. Verifique se a API está rodando em http://localhost:5000 ou https://localhost:5001`;
          this.loading = false;
        },
      });
  }

  limpar() {
    this.q = '';
    this.from = '';
    this.to = '';
    this.category = '';
    this.results = [];
    this.error = '';
    this.successMessage = '';
    this.currentPage = 1;
    this.paginatedResults = [];
  }

  deleteEvent(id: number) {
    if (confirm('Tem certeza que deseja excluir este evento?')) {
      this.eventService.delete(id).subscribe({
        next: () => {
          this.successMessage = 'Evento excluído com sucesso!';
          this.search();
          setTimeout(() => (this.successMessage = ''), 3000);
        },
        error: (e) => {
          console.error('Erro ao excluir:', e);
          this.error = 'Erro ao excluir evento';
        },
      });
    }
  }

  openModal() {
    this.isEditing = false;
    this.editingEventId = null;
    this.showModal = true;
    this.newEvent = {
      tema: '',
      local: '',
      dataEvento: '',
      qtdPessoas: undefined,
      lote: '',
      imagemURL: '',
    };
  }

  openEditModal(ev: EventItem) {
    this.isEditing = true;
    this.editingEventId = ev.id;
    this.showModal = true;
    this.newEvent = {
      tema: ev.tema,
      local: ev.local || '',
      dataEvento: ev.dataEvento,
      qtdPessoas: ev.qtdPessoas,
      lote: ev.lote || '',
      imagemURL: ev.imagemURL || '',
    };
  }

  closeModal() {
    this.showModal = false;
  }

  createEvent() {
    if (!this.newEvent.tema || !this.newEvent.dataEvento) {
      this.error = 'Tema e data são obrigatórios';
      return;
    }
    this.loading = true;
    
    if (this.isEditing && this.editingEventId) {
      this.eventService.update(this.editingEventId, this.newEvent).subscribe({
        next: () => {
          this.successMessage = 'Evento atualizado com sucesso!';
          this.closeModal();
          this.search();
          this.loading = false;
          setTimeout(() => (this.successMessage = ''), 3000);
        },
        error: (e) => {
          console.error('Erro ao atualizar:', e);
          this.error = 'Erro ao atualizar evento';
          this.loading = false;
        },
      });
    } else {
      this.eventService.create(this.newEvent).subscribe({
        next: () => {
          this.successMessage = 'Evento criado com sucesso!';
          this.closeModal();
          this.search();
          this.loading = false;
          setTimeout(() => (this.successMessage = ''), 3000);
        },
        error: (e) => {
          console.error('Erro ao criar:', e);
          this.error = 'Erro ao criar evento';
          this.loading = false;
        },
      });
    }
  }

  private calculatePagination() {
    this.totalPages = Math.ceil(this.results.length / this.itemsPerPage);
    this.updatePaginatedResults();
  }

  private updatePaginatedResults() {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const end = start + this.itemsPerPage;
    this.paginatedResults = this.results.slice(start, end);
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePaginatedResults();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePaginatedResults();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

