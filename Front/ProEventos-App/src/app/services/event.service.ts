import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface EventItem {
  id: number;
  tema: string;
  local?: string;
  dataEvento: string;
  qtdPessoas?: number;
  lote?: string;
  imagemURL?: string;
}

@Injectable({ providedIn: 'root' })
export class EventService {
  private baseUrl = '/api/eventos';

  constructor(private http: HttpClient) {}

  query(filter: { q?: string; from?: string; to?: string; category?: string }): Observable<EventItem[]> {
    return this.http.get<EventItem[]>(this.baseUrl).pipe(
      map((items) => {
        return items.filter((it) => {
          const matchesQ = !filter.q || `${it.tema} ${it.local}`.toLowerCase().includes(filter.q.toLowerCase());
          const matchesCategory = !filter.category || (it.lote || '').toLowerCase().includes(filter.category.toLowerCase());
          
          // Verificar datas apenas se filtros forem fornecidos
          let fromOk = true;
          let toOk = true;
          
          if (filter.from || filter.to) {
            const itDate = it.dataEvento ? new Date(it.dataEvento) : null;
            
            if (filter.from && itDate) {
              fromOk = itDate >= new Date(filter.from);
            }
            
            if (filter.to && itDate) {
              toOk = itDate <= new Date(filter.to);
            }
            
            // Se o evento não tiver data e há filtro de data, rejeitar
            if ((!itDate) && (filter.from || filter.to)) {
              fromOk = false;
            }
          }
          
          return matchesQ && matchesCategory && fromOk && toOk;
        });
      })
    );
  }

  create(evento: Partial<EventItem>): Observable<EventItem> {
    return this.http.post<EventItem>(this.baseUrl, evento);
  }

  update(id: number, evento: Partial<EventItem>): Observable<EventItem> {
    return this.http.put<EventItem>(`${this.baseUrl}/${id}`, evento);
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`);
  }
}
