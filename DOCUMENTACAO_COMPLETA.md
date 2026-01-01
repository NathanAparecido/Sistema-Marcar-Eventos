# 📚 Documentação Completa - Sistema de Gerenciamento de Eventos

## Índice
1. [Visão Geral da Arquitetura](#visão-geral-da-arquitetura)
2. [Frontend (Angular)](#frontend-angular)
3. [Backend (C# .NET)](#backend-c-net)
4. [Banco de Dados](#banco-de-dados)
5. [Fluxo de Comunicação](#fluxo-de-comunicação)
6. [Funcionamento de Cada Botão](#funcionamento-de-cada-botão)
7. [Estilo e Design (SCSS)](#estilo-e-design-scss)
8. [Sistema de Filtros](#sistema-de-filtros)

---

## Visão Geral da Arquitetura

O sistema é baseado em arquitetura **cliente-servidor** com separação de responsabilidades:

```
┌─────────────────┐                    ┌──────────────────┐
│  NAVEGADOR      │  HTTP/CORS        │  SERVIDOR .NET   │
│  (Angular 19)   │  ◄──────────────►  │  (Porta 5000)    │
│  (Porta 4200)   │                    │                  │
└─────────────────┘                    └──────────────────┘
        │                                       │
        │                                       │
    [Frontend]                            [Backend API]
  - TypeScript                         - C# Controllers
  - Componentes                        - Serviços
  - Serviços HTTP                      - Validações
  - SCSS Styling                       - Lógica de Negócio
        │                                       │
        │                                       │
        └────────────────┬────────────────────┘
                         │
                  ┌──────▼──────┐
                  │  SQLite     │
                  │  Database   │
                  │  (eventos)  │
                  └─────────────┘
```

### Stack Tecnológico

| Camada | Tecnologia | Versão |
|--------|-----------|--------|
| Frontend | Angular | 19.2.0 |
| UI Framework | Bootstrap | 5.3.8 |
| Styling | SCSS | - |
| Backend | .NET | 6.0+ |
| Banco de Dados | SQLite | - |
| HTTP Client | HttpClient | Nativa do Angular |

---

## Frontend (Angular)

### Estrutura de Pastas

```
src/
├── app/
│   ├── event-filter/
│   │   ├── event-filter.component.ts      # Lógica do componente
│   │   ├── event-filter.component.html    # Template
│   │   └── event-filter.component.scss    # Estilos
│   ├── services/
│   │   └── event.service.ts               # Comunicação com API
│   ├── interceptors/
│   │   └── http-logging.interceptor.ts    # Logging de requisições
│   ├── app.component.ts                   # Componente raiz
│   └── app.config.ts                      # Configuração da app
├── main.ts                                # Entrada da aplicação
└── proxy.conf.json                        # Proxy para desenvolvimento
```

### 1. app.config.ts - Configuração da Aplicação

```typescript
import { ApplicationConfig, importProvidersFrom } from '@angular/core';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { HttpLoggingInterceptor } from './interceptors/http-logging.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    importProvidersFrom(HttpClientModule),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: HttpLoggingInterceptor,
      multi: true
    }
  ]
};
```

**O que faz:**
- Importa o HttpClientModule (módulo para fazer requisições HTTP)
- Registra o interceptor de logging para monitorar todas as requisições HTTP
- Torna esses serviços disponíveis em toda a aplicação

### 2. event.service.ts - Serviço de Dados

```typescript
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

// Interface que define a estrutura de um evento
export interface EventItem {
  id: number;
  tema: string;
  local?: string;           // Opcional
  dataEvento: string;
  qtdPessoas?: number;      // Opcional
  lote?: string;            // Opcional
  imagemURL?: string;       // Opcional
}

@Injectable({ providedIn: 'root' })
export class EventService {
  private baseUrl = '/api/eventos';  // URL base da API

  constructor(private http: HttpClient) {}

  // ========== LEITURA ==========
  
  /**
   * Busca todos os eventos e aplica filtros no frontend
   * @param filter - Objeto com critérios de filtro
   * @returns Observable com array de eventos filtrados
   */
  query(filter: { 
    q?: string;           // Texto livre para busca
    from?: string;        // Data inicial (YYYY-MM-DD)
    to?: string;          // Data final (YYYY-MM-DD)
    category?: string;    // Categoria/Lote
  }): Observable<EventItem[]> {
    
    return this.http.get<EventItem[]>(this.baseUrl).pipe(
      map((items) => {
        // Aplicar filtros no cliente (frontend)
        return items.filter((it) => {
          
          // FILTRO 1: Texto de busca
          // Procura no título (tema) e local
          const matchesQ = !filter.q || 
            `${it.tema} ${it.local}`.toLowerCase()
            .includes(filter.q.toLowerCase());
          
          // FILTRO 2: Categoria (Lote)
          // Verifica se o lote contém a categoria buscada
          const matchesCategory = !filter.category || 
            (it.lote || '').toLowerCase()
            .includes(filter.category.toLowerCase());
          
          // FILTRO 3: Data
          let fromOk = true;
          let toOk = true;
          
          if (filter.from || filter.to) {
            const itDate = it.dataEvento ? 
              new Date(it.dataEvento) : null;
            
            // Se tem data inicial, verifica se evento é depois dela
            if (filter.from && itDate) {
              fromOk = itDate >= new Date(filter.from);
            }
            
            // Se tem data final, verifica se evento é antes dela
            if (filter.to && itDate) {
              toOk = itDate <= new Date(filter.to);
            }
            
            // Se filtro de data existe mas evento não tem data, rejeita
            if ((!itDate) && (filter.from || filter.to)) {
              fromOk = false;
            }
          }
          
          // Retorna true apenas se passou em TODOS os filtros
          return matchesQ && matchesCategory && fromOk && toOk;
        });
      })
    );
  }

  // ========== CRIAÇÃO ==========
  
  /**
   * Cria um novo evento no banco
   * @param evento - Dados do evento a criar
   * @returns Observable com o evento criado (com ID do banco)
   */
  create(evento: Partial<EventItem>): Observable<EventItem> {
    return this.http.post<EventItem>(this.baseUrl, evento);
  }

  // ========== ATUALIZAÇÃO ==========
  
  /**
   * Atualiza um evento existente
   * @param id - ID do evento a atualizar
   * @param evento - Novos dados do evento
   * @returns Observable com o evento atualizado
   */
  update(id: number, evento: Partial<EventItem>): Observable<EventItem> {
    return this.http.put<EventItem>(`${this.baseUrl}/${id}`, evento);
  }

  // ========== EXCLUSÃO ==========
  
  /**
   * Deleta um evento
   * @param id - ID do evento a deletar
   * @returns Observable com resposta da API
   */
  delete(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`);
  }
}
```

**Explicação detalhada:**

- **@Injectable({ providedIn: 'root' })**: Torna o serviço singleton (uma única instância em toda app)
- **HttpClient**: Classe do Angular para fazer requisições HTTP (GET, POST, PUT, DELETE)
- **Observable**: Padrão reativo que permite inscrever-se a mudanças de dados
- **pipe() e map()**: Transformam os dados da resposta antes de retornar
- **Filtros no frontend**: Os dados são buscados do servidor mas filtrados no navegador (melhor performance para poucos dados)

### 3. event-filter.component.ts - Componente Principal

```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventService, EventItem } from '../services/event.service';

@Component({
  selector: 'app-event-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],  // Módulos necessários
  templateUrl: './event-filter.component.html',
  styleUrls: ['./event-filter.component.scss'],
})
export class EventFilterComponent {
  
  // ========== DADOS DE FILTRO ==========
  
  q = '';              // Texto de busca
  from = '';           // Data inicial
  to = '';             // Data final
  category = '';       // Categoria/Lote

  // ========== DADOS DE RESULTADO ==========
  
  results: EventItem[] = [];           // Todos os eventos filtrados
  paginatedResults: EventItem[] = [];  // Eventos da página atual

  // ========== ESTADO DA UI ==========
  
  loading = false;        // True enquanto aguarda resposta da API
  error = '';             // Mensagem de erro
  successMessage = '';    // Mensagem de sucesso

  // ========== PAGINAÇÃO ==========
  
  currentPage = 1;        // Página atual
  itemsPerPage = 6;       // Itens por página
  totalPages = 0;         // Total de páginas

  // ========== MODAL ==========
  
  showModal = false;      // Mostrar/ocultar modal
  isEditing = false;      // True se estamos editando um evento
  editingEventId: number | null = null;  // ID do evento sendo editado

  // ========== FORMULÁRIO ==========
  
  newEvent = {
    tema: '',
    local: '',
    dataEvento: '',
    qtdPessoas: undefined as number | undefined,
    lote: '',
    imagemURL: '',
  };

  constructor(private eventService: EventService) {}

  // ========== BUSCA ==========
  
  /**
   * Executa a busca com os filtros atuais
   */
  search() {
    this.loading = true;
    this.error = '';
    this.successMessage = '';
    this.currentPage = 1;  // Volta para página 1
    
    // Chama o serviço com os filtros
    this.eventService
      .query({ 
        q: this.q, 
        from: this.from, 
        to: this.to, 
        category: this.category 
      })
      .subscribe({
        next: (r) => {  // Se deu sucesso
          console.log('Eventos retornados:', r);
          this.results = r;
          this.calculatePagination();
          this.loading = false;
        },
        error: (e) => {  // Se houve erro
          console.error('Erro ao buscar eventos:', e);
          this.error = `Erro ao buscar eventos. Verifique se a API está rodando`;
          this.loading = false;
        },
      });
  }

  // ========== LIMPEZA ==========
  
  /**
   * Limpa todos os filtros e resultados
   */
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

  // ========== MODAL - NOVO EVENTO ==========
  
  /**
   * Abre o modal para criar novo evento
   */
  openModal() {
    this.isEditing = false;
    this.editingEventId = null;
    this.showModal = true;
    // Limpa o formulário
    this.newEvent = {
      tema: '',
      local: '',
      dataEvento: '',
      qtdPessoas: undefined,
      lote: '',
      imagemURL: '',
    };
  }

  /**
   * Fecha o modal
   */
  closeModal() {
    this.showModal = false;
  }

  // ========== MODAL - EDITAR EVENTO ==========
  
  /**
   * Abre o modal preenchido com dados do evento
   * @param ev - Evento a editar
   */
  openEditModal(ev: EventItem) {
    this.isEditing = true;
    this.editingEventId = ev.id;
    this.showModal = true;
    
    // Preenche o formulário com dados do evento
    this.newEvent = {
      tema: ev.tema,
      local: ev.local || '',
      dataEvento: ev.dataEvento,
      qtdPessoas: ev.qtdPessoas,
      lote: ev.lote || '',
      imagemURL: ev.imagemURL || '',
    };
  }

  // ========== CRIAR OU ATUALIZAR EVENTO ==========
  
  /**
   * Cria novo evento ou atualiza existente
   */
  createEvent() {
    // Validação básica
    if (!this.newEvent.tema || !this.newEvent.dataEvento) {
      this.error = 'Tema e data são obrigatórios';
      return;
    }
    
    this.loading = true;
    
    // Verifica se está editando ou criando
    if (this.isEditing && this.editingEventId) {
      // ATUALIZAR
      this.eventService.update(this.editingEventId, this.newEvent).subscribe({
        next: () => {
          this.successMessage = 'Evento atualizado com sucesso!';
          this.closeModal();
          this.search();  // Recarrega lista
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
      // CRIAR
      this.eventService.create(this.newEvent).subscribe({
        next: () => {
          this.successMessage = 'Evento criado com sucesso!';
          this.closeModal();
          this.search();  // Recarrega lista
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

  // ========== DELETAR EVENTO ==========
  
  /**
   * Deleta um evento com confirmação
   * @param id - ID do evento
   */
  deleteEvent(id: number) {
    // Pede confirmação ao usuário
    if (confirm('Tem certeza que deseja excluir este evento?')) {
      this.eventService.delete(id).subscribe({
        next: () => {
          this.successMessage = 'Evento excluído com sucesso!';
          this.search();  // Recarrega lista
          setTimeout(() => (this.successMessage = ''), 3000);
        },
        error: (e) => {
          console.error('Erro ao excluir:', e);
          this.error = 'Erro ao excluir evento';
        },
      });
    }
  }

  // ========== PAGINAÇÃO ==========
  
  /**
   * Calcula o número total de páginas
   */
  private calculatePagination() {
    this.totalPages = Math.ceil(this.results.length / this.itemsPerPage);
    this.updatePaginatedResults();
  }

  /**
   * Atualiza os resultados para a página atual
   */
  private updatePaginatedResults() {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const end = start + this.itemsPerPage;
    this.paginatedResults = this.results.slice(start, end);
  }

  /**
   * Vai para próxima página
   */
  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePaginatedResults();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /**
   * Volta para página anterior
   */
  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePaginatedResults();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
```

---

## Backend (C# .NET)

### Estrutura

```
ProEventos.API/
├── Controllers/
│   └── EventosController.cs        # Endpoints da API
├── Models/
│   └── Evento.cs                  # Modelo do banco
├── Data/
│   └── ProEventosContext.cs       # Contexto do Entity Framework
├── Program.cs                     # Configuração da app
├── Startup.cs                     # Middleware
└── appsettings.json              # Configurações
```

### 1. Modelo (Evento.cs)

```csharp
namespace ProEventos.API.Models
{
    public class Evento
    {
        public int Id { get; set; }
        public string Tema { get; set; } = string.Empty;
        public string? Local { get; set; }
        public DateTime DataEvento { get; set; }
        public int? QtdPessoas { get; set; }
        public string? Lote { get; set; }
        public string? ImagemURL { get; set; }
    }
}
```

**O que é:**
- Classe que representa um evento no banco de dados
- Cada propriedade vira uma coluna na tabela
- `?` significa que a propriedade é opcional (pode ser null)

### 2. Controller (EventosController.cs)

```csharp
[ApiController]
[Route("api/[controller]")]
public class EventosController : ControllerBase
{
    private readonly ProEventosContext _context;

    public EventosController(ProEventosContext context)
    {
        _context = context;
    }

    // GET: api/eventos
    // Retorna todos os eventos
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Evento>>> GetEventos()
    {
        return await _context.Eventos.ToListAsync();
    }

    // GET: api/eventos/5
    // Retorna um evento específico
    [HttpGet("{id}")]
    public async Task<ActionResult<Evento>> GetEvento(int id)
    {
        var evento = await _context.Eventos.FindAsync(id);
        if (evento == null)
            return NotFound();
        return evento;
    }

    // POST: api/eventos
    // Cria um novo evento
    [HttpPost]
    public async Task<ActionResult<Evento>> PostEvento(Evento evento)
    {
        _context.Eventos.Add(evento);
        await _context.SaveChangesAsync();
        return CreatedAtAction("GetEvento", new { id = evento.Id }, evento);
    }

    // PUT: api/eventos/5
    // Atualiza um evento existente
    [HttpPut("{id}")]
    public async Task<IActionResult> PutEvento(int id, Evento evento)
    {
        if (id != evento.Id)
            return BadRequest();

        _context.Entry(evento).State = EntityState.Modified;
        await _context.SaveChangesAsync();
        return NoContent();
    }

    // DELETE: api/eventos/5
    // Deleta um evento
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteEvento(int id)
    {
        var evento = await _context.Eventos.FindAsync(id);
        if (evento == null)
            return NotFound();

        _context.Eventos.Remove(evento);
        await _context.SaveChangesAsync();
        return NoContent();
    }
}
```

**Explicação:**
- `[HttpGet]`: Atende requisições GET
- `[HttpPost]`: Atende requisições POST (criar)
- `[HttpPut]`: Atende requisições PUT (atualizar)
- `[HttpDelete]`: Atende requisições DELETE

### 3. Configuração (Startup.cs)

```csharp
public class Startup
{
    public void ConfigureServices(IServiceCollection services)
    {
        // Adiciona suporte a CORS
        services.AddCors(options =>
        {
            options.AddPolicy("AllowAngular", builder =>
            {
                builder
                    .WithOrigins("http://localhost:4200")
                    .AllowAnyMethod()
                    .AllowAnyHeader();
            });
        });

        // Adiciona Entity Framework com SQLite
        services.AddDbContext<ProEventosContext>(options =>
            options.UseSqlite("Data Source=ProEventos.db"));

        services.AddControllers();
    }

    public void Configure(IApplicationBuilder app, IWebHostEnvironment env)
    {
        app.UseRouting();
        
        // Usa CORS (IMPORTANTE: antes de endpoints)
        app.UseCors("AllowAngular");

        app.UseEndpoints(endpoints =>
        {
            endpoints.MapControllers();
        });
    }
}
```

---

## Banco de Dados

### Tabela Eventos (SQLite)

```sql
CREATE TABLE Eventos (
    Id INTEGER PRIMARY KEY AUTOINCREMENT,
    Tema TEXT NOT NULL,
    Local TEXT,
    DataEvento DATETIME NOT NULL,
    QtdPessoas INTEGER,
    Lote TEXT,
    ImagemURL TEXT
);
```

### Exemplo de Dados

| Id | Tema | Local | DataEvento | QtdPessoas | Lote | ImagemURL |
|----|------|-------|-----------|-----------|------|-----------|
| 1 | Angular 11 .net 5 | Lagoa Da Prata | 2025-01-15 | 250 | 2 | https://... |
| 2 | Ana Carolina - Extreia Livro de Jó | Lagoa da Prata - MG | 2025-01-21 | 100 | 2 | https://... |
| 3 | Outro Evento | São Paulo | 2025-02-10 | 150 | 1 | https://... |

---

## Fluxo de Comunicação

### Exemplo: Buscar Eventos

```
1. USUÁRIO CLICA EM "PESQUISAR"
   ▼
2. HTML ATIVA FUNÇÃO: (click)="search()"
   ▼
3. TypeScript EXECUTA: search()
   ├─ this.loading = true  (mostra spinner)
   └─ this.eventService.query({filtros})
   ▼
4. SERVIÇO EXECUTA: query()
   └─ this.http.get('/api/eventos')
   ▼
5. PROXY REDIRECIONA PARA: localhost:5000/api/eventos
   ▼
6. BACKEND RECEBE: GET request
   ├─ EventosController.GetEventos()
   └─ Busca todos no banco
   ▼
7. BACKEND RETORNA: [evento1, evento2, evento3]
   ▼
8. FRONTEND RECEBE: Array de eventos
   ├─ Aplica filtros (texto, data, categoria)
   └─ Atualiza this.results
   ▼
9. HTML DETECTA: Mudança em results
   └─ Renderiza cards com *ngFor
   ▼
10. USUÁRIO VÊ: Eventos na tela ✅
```

### Exemplo: Criar Evento

```
1. USUÁRIO CLICA EM "➕ Novo Evento"
   ▼
2. HTML ATIVA: (click)="openModal()"
   ├─ this.isEditing = false
   └─ this.showModal = true
   ▼
3. MODAL APARECE NA TELA
   ├─ Formulário em branco
   └─ Botão "Criar Evento"
   ▼
4. USUÁRIO PREENCHE FORMULÁRIO
   ├─ tema: "Conferência Tech"
   ├─ local: "São Paulo"
   ├─ dataEvento: "2025-03-15"
   ├─ qtdPessoas: 200
   ├─ lote: "1"
   └─ imagemURL: "https://..."
   ▼
5. USUÁRIO CLICA EM "Criar Evento"
   └─ HTML ATIVA: (click)="createEvent()"
   ▼
6. TypeScript VALIDA:
   ├─ if (!tema) → erro
   └─ if (!data) → erro
   ▼
7. SERVIÇO EXECUTA: create(newEvent)
   └─ this.http.post('/api/eventos', newEvent)
   ▼
8. PROXY REDIRECIONA PARA: localhost:5000/api/eventos
   ▼
9. BACKEND RECEBE: POST request com JSON
   ├─ EventosController.PostEvento(evento)
   ├─ Adiciona à tabela
   └─ Retorna evento com ID do banco
   ▼
10. FRONTEND RECEBE: Evento criado
    ├─ this.successMessage = "Evento criado!"
    ├─ closeModal()
    └─ search() (recarrega lista)
    ▼
11. USUÁRIO VÊ: Mensagem de sucesso + novo evento na lista ✅
```

---

## Funcionamento de Cada Botão

### 1. Botão "Pesquisar"

**HTML:**
```html
<button type="button" class="btn btn-primary" (click)="search()">
  <strong>🔎 Pesquisar</strong>
</button>
```

**Fluxo:**
```typescript
search() {
  this.loading = true;  // Mostra spinner
  
  // Chama serviço passando os filtros atuais
  this.eventService.query({
    q: this.q,              // Texto (ex: "Angular")
    from: this.from,        // Data inicial
    to: this.to,            // Data final
    category: this.category // Categoria
  }).subscribe({
    next: (r) => {
      this.results = r;              // Armazena resultados
      this.calculatePagination();    // Calcula páginas
      this.loading = false;          // Esconde spinner
    },
    error: (e) => {
      this.error = 'Erro ao buscar';
      this.loading = false;
    }
  });
}
```

**O que acontece:**
1. Pega os valores dos inputs de filtro
2. Manda para o serviço
3. Serviço busca TODOS os eventos do servidor
4. Filtra no frontend (JavaScript)
5. Mostra resultados paginados

---

### 2. Botão "Limpar Filtros"

**HTML:**
```html
<button type="button" class="btn btn-outline-secondary" (click)="limpar()">
  Limpar Filtros
</button>
```

**Função:**
```typescript
limpar() {
  this.q = '';                      // Limpa busca de texto
  this.from = '';                   // Limpa data inicial
  this.to = '';                     // Limpa data final
  this.category = '';               // Limpa categoria
  this.results = [];                // Limpa resultados
  this.error = '';                  // Limpa erro
  this.successMessage = '';         // Limpa sucesso
  this.currentPage = 1;             // Volta página 1
  this.paginatedResults = [];       // Limpa paginação
}
```

**O que faz:**
- Reseta todos os filtros
- Limpa a lista de resultados
- Mostra a tela vazia novamente

---

### 3. Botão "➕ Novo Evento"

**HTML:**
```html
<button type="button" class="btn btn-light btn-sm" (click)="openModal()">
  <strong>➕ Novo</strong>
</button>
```

**Função:**
```typescript
openModal() {
  this.isEditing = false;  // Modo criar
  this.showModal = true;   // Mostra modal
  
  // Limpa formulário
  this.newEvent = {
    tema: '',
    local: '',
    dataEvento: '',
    qtdPessoas: undefined,
    lote: '',
    imagemURL: '',
  };
}
```

**Resultado:** Modal aparece com formulário em branco

---

### 4. Botão "Criar Evento" (no Modal)

**HTML:**
```html
<button type="button" class="btn btn-primary" (click)="createEvent()">
  {{ loading ? 'Processando...' : 
    (isEditing ? 'Atualizar Evento' : 'Criar Evento') }}
</button>
```

**Função:**
```typescript
createEvent() {
  // Validação
  if (!this.newEvent.tema || !this.newEvent.dataEvento) {
    this.error = 'Tema e data são obrigatórios';
    return;
  }
  
  this.loading = true;
  
  if (this.isEditing && this.editingEventId) {
    // MODO EDITAR - PUT
    this.eventService.update(this.editingEventId, this.newEvent).subscribe({
      next: () => {
        this.successMessage = 'Evento atualizado!';
        this.closeModal();
        this.search();
        this.loading = false;
      },
      error: (e) => {
        this.error = 'Erro ao atualizar';
        this.loading = false;
      }
    });
  } else {
    // MODO CRIAR - POST
    this.eventService.create(this.newEvent).subscribe({
      next: () => {
        this.successMessage = 'Evento criado!';
        this.closeModal();
        this.search();
        this.loading = false;
      },
      error: (e) => {
        this.error = 'Erro ao criar';
        this.loading = false;
      }
    });
  }
}
```

---

### 5. Botão "✏️ Editar"

**HTML (em cada card):**
```html
<button class="btn btn-sm btn-warning" (click)="openEditModal(ev)">
  ✏️ Editar
</button>
```

**Função:**
```typescript
openEditModal(ev: EventItem) {
  this.isEditing = true;           // Modo editar
  this.editingEventId = ev.id;     // Guarda qual evento editar
  this.showModal = true;           // Mostra modal
  
  // PREENCHE formulário com dados atuais
  this.newEvent = {
    tema: ev.tema,
    local: ev.local || '',
    dataEvento: ev.dataEvento,
    qtdPessoas: ev.qtdPessoas,
    lote: ev.lote || '',
    imagemURL: ev.imagemURL || '',
  };
}
```

**Resultado:** Modal abre com dados preenchidos, pronto para editar

---

### 6. Botão "🗑️ Excluir"

**HTML (em cada card):**
```html
<button class="btn btn-sm btn-danger" (click)="deleteEvent(ev.id)">
  🗑️ Excluir
</button>
```

**Função:**
```typescript
deleteEvent(id: number) {
  // Pede confirmação
  if (confirm('Tem certeza que deseja excluir?')) {
    this.eventService.delete(id).subscribe({
      next: () => {
        this.successMessage = 'Evento excluído!';
        this.search();  // Recarrega lista
      },
      error: (e) => {
        this.error = 'Erro ao excluir';
      }
    });
  }
}
```

---

### 7. Botões de Paginação (Anterior / Próxima)

**HTML:**
```html
<button class="page-link" (click)="previousPage()" 
  [disabled]="currentPage === 1">
  ← Anterior
</button>

<button class="page-link" (click)="nextPage()" 
  [disabled]="currentPage === totalPages">
  Próxima →
</button>
```

**Funções:**
```typescript
previousPage() {
  if (this.currentPage > 1) {
    this.currentPage--;
    this.updatePaginatedResults();  // Mostra 6 eventos da página anterior
    window.scrollTo({ top: 0, behavior: 'smooth' });  // Scroll para topo
  }
}

nextPage() {
  if (this.currentPage < this.totalPages) {
    this.currentPage++;
    this.updatePaginatedResults();  // Mostra 6 eventos da próxima página
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

private updatePaginatedResults() {
  const start = (this.currentPage - 1) * 6;
  const end = start + 6;
  this.paginatedResults = this.results.slice(start, end);
}
```

---

## Estilo e Design (SCSS)

### 1. Estrutura do SCSS

```scss
// ========== VARIÁVEIS DE COR ==========
$primary-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
$secondary-color: #667eea;
$danger-color: #dc3545;
$warning-color: #ffc107;

// ========== CONTAINER PRINCIPAL ==========
.event-filter-container {
  background: linear-gradient(180deg, rgba(102, 126, 234, 0.05) 0%, 
                                      rgba(118, 75, 162, 0.05) 100%);
  min-height: 100vh;
  padding: 2rem 0;
}

// ========== CARD ==========
.card {
  border-radius: 12px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
  
  &:hover {
    transform: translateY(-8px);  // Sobe 8px
    box-shadow: 0 12px 16px rgba(0, 0, 0, 0.15);  // Sombra maior
  }
}

// ========== BOTÕES ==========

// Botão primário (Pesquisar)
.btn-primary {
  background: $primary-gradient;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1.5rem;
  
  &:hover {
    background: linear-gradient(135deg, #5568d3 0%, #6a3f91 100%);
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
  }
}

// Botão warning (Editar)
.btn-warning {
  background-color: #ffc107;
  color: #000;
  border: none;
  border-radius: 6px;
  transition: all 0.2s;
  
  &:hover {
    background-color: #ffb700;
    transform: scale(1.05);
  }
}

// Botão danger (Excluir)
.btn-danger {
  background-color: #dc3545;
  border: none;
  border-radius: 6px;
  transition: all 0.2s;
  
  &:hover {
    background-color: #c82333;
    transform: scale(1.05);
  }
}

// ========== MODAL ==========
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease;  // Fade in suave
}

.modal-content {
  background: white;
  border-radius: 12px;
  max-width: 600px;
  width: 90%;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
  animation: slideUp 0.3s ease;  // Slide up suave
}

// ========== ANIMAÇÕES ==========
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    transform: translateY(30px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

// ========== RESPONSIVIDADE ==========
@media (max-width: 768px) {
  .card {
    &:hover {
      transform: translateY(-4px);  // Menos movimento em mobile
    }
  }
  
  .btn {
    padding: 0.5rem 1rem;
    font-size: 0.9rem;
  }
}
```

### 2. Como as Classes Bootstrap Funcionam

```html
<!-- Grid Responsivo -->
<div class="row g-4">                    <!-- Linha com gap de 4 (24px) -->
  <div class="col-lg-4">...</div>        <!-- 4/12 em telas ≥992px -->
  <div class="col-lg-8">...</div>        <!-- 8/12 em telas ≥992px -->
</div>

<!-- Espaçamento -->
<div class="p-4">...</div>               <!-- padding: 1.5rem -->
<div class="m-5">...</div>               <!-- margin: 3rem -->
<div class="mt-3">...</div>              <!-- margin-top: 1rem -->
<div class="mb-2">...</div>              <!-- margin-bottom: 0.5rem -->

<!-- Flexbox -->
<div class="d-flex justify-content-between">...</div>  <!-- Espaço entre -->
<div class="d-flex gap-2">...</div>                     <!-- Gap 0.5rem -->
<div class="d-grid">...</div>                           <!-- 100% width block -->

<!-- Texto -->
<h1 class="display-5 fw-bold">...</h1>  <!-- Tamanho display, bold -->
<p class="text-primary">...</p>         <!-- Cor primária -->
<p class="text-muted">...</p>           <!-- Cor cinza -->

<!-- Cores de Fundo -->
<div class="bg-primary">...</div>       <!-- Fundo primário -->
<div class="bg-light">...</div>         <!-- Fundo cinza claro -->
<div class="bg-danger">...</div>        <!-- Fundo vermelho -->
```

---

## Sistema de Filtros

### Como Funciona a Filtragem

```typescript
// DADOS BRUTOS DO BANCO:
[
  { id: 1, tema: "Angular", local: "SP", lote: "1" },
  { id: 2, tema: "React", local: "RJ", lote: "2" },
  { id: 3, tema: "Angular Avançado", local: "SP", lote: "1" }
]

// USUÁRIO DIGITA:
{
  q: "Angular",      // Busca por texto
  category: "1",     // Lote 1
  from: "2025-01-01",
  to: "2025-12-31"
}

// FILTRO TEXTO (q):
Verifica se tema + local contém "angular"
✅ id: 1  (tema contém "Angular")
❌ id: 2  (não contém "Angular")
✅ id: 3  (tema contém "Angular")

// FILTRO CATEGORIA (lote):
Verifica se lote contém "1"
✅ id: 1  (lote = "1")
❌ id: 2  (lote = "2")
✅ id: 3  (lote = "1")

// FILTRO DATA:
Verifica se data está entre from e to
(Pula este passo pois não filtrou por data)

// RESULTADO FINAL:
[
  { id: 1, tema: "Angular", local: "SP", lote: "1" },
  { id: 3, tema: "Angular Avançado", local: "SP", lote: "1" }
]
```

### Código do Filtro (Service)

```typescript
query(filter: { q?: string; from?: string; to?: string; category?: string }) {
  return this.http.get<EventItem[]>(this.baseUrl).pipe(
    map((items) => {
      return items.filter((it) => {
        // FILTRO 1: Texto
        const matchesQ = !filter.q || 
          `${it.tema} ${it.local}`.toLowerCase()
          .includes(filter.q.toLowerCase());
        
        // FILTRO 2: Categoria/Lote
        const matchesCategory = !filter.category || 
          (it.lote || '').toLowerCase()
          .includes(filter.category.toLowerCase());
        
        // FILTRO 3 e 4: Datas
        let fromOk = true;
        let toOk = true;
        
        if (filter.from || filter.to) {
          const itDate = it.dataEvento ? 
            new Date(it.dataEvento) : null;
          
          if (filter.from && itDate) {
            fromOk = itDate >= new Date(filter.from);
          }
          
          if (filter.to && itDate) {
            toOk = itDate <= new Date(filter.to);
          }
          
          if ((!itDate) && (filter.from || filter.to)) {
            fromOk = false;
          }
        }
        
        // RETORNA true só se passou em TODOS
        return matchesQ && matchesCategory && fromOk && toOk;
      });
    })
  );
}
```

---

## Resumo da Arquitetura

```
┌──────────────────────────────────────────────┐
│  NAVEGADOR (Angular)                         │
│  ┌────────────────────────────────────────┐  │
│  │ Template HTML                          │  │
│  │ └─ *ngFor renderiza cards             │  │
│  │ └─ (click) ativa funções TypeScript   │  │
│  └────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────┐  │
│  │ Component TypeScript                   │  │
│  │ └─ Gerencia estado (dados, loading)   │  │
│  │ └─ Lógica de negócio (filtros, CRUD) │  │
│  └────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────┐  │
│  │ Service (EventService)                 │  │
│  │ └─ HttpClient.get/post/put/delete     │  │
│  └────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────┐  │
│  │ SCSS Styling                           │  │
│  │ └─ Classes Bootstrap                  │  │
│  │ └─ Classes customizadas               │  │
│  └────────────────────────────────────────┘  │
└──────────────────────────────────────────────┘
           │ HTTP (Proxy: /api)
           ▼
┌──────────────────────────────────────────────┐
│ SERVIDOR (.NET 6)                            │
│ ┌────────────────────────────────────────┐   │
│ │ EventosController                      │   │
│ │ └─ Get() → SELECT * FROM eventos      │   │
│ │ └─ Post() → INSERT INTO eventos       │   │
│ │ └─ Put() → UPDATE eventos             │   │
│ │ └─ Delete() → DELETE FROM eventos     │   │
│ └────────────────────────────────────────┘   │
│ ┌────────────────────────────────────────┐   │
│ │ Entity Framework (ORM)                 │   │
│ │ └─ Mapeia C# para SQL                 │   │
│ └────────────────────────────────────────┘   │
│ ┌────────────────────────────────────────┐   │
│ │ CORS Middleware                        │   │
│ │ └─ Permite requisições de localhost   │   │
│ └────────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
           │ SQL Queries
           ▼
┌──────────────────────────────────────────────┐
│ SQLite Database (ProEventos.db)              │
│ ┌────────────────────────────────────────┐   │
│ │ Tabela: Eventos                        │   │
│ │ ├─ id (INTEGER)                        │   │
│ │ ├─ tema (TEXT)                         │   │
│ │ ├─ local (TEXT)                        │   │
│ │ ├─ dataEvento (DATETIME)               │   │
│ │ ├─ qtdPessoas (INTEGER)                │   │
│ │ ├─ lote (TEXT)                         │   │
│ │ └─ imagemURL (TEXT)                    │   │
│ └────────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

---

## Conclusão

Este sistema demonstra os conceitos fundamentais de desenvolvimento web moderno:

✅ **Frontend Reativo**: Angular com componentes reativos
✅ **Comunicação HTTP**: RESTful API com CORS
✅ **Banco de Dados**: SQLite com Entity Framework
✅ **CRUD Completo**: Create, Read, Update, Delete
✅ **UX/UI**: Bootstrap + SCSS customizado
✅ **Validação**: Frontend e Backend
✅ **Paginação**: Gerenciamento de grandes listas
✅ **Filtros**: Busca avançada com múltiplos critérios

---

**Desenvolvido com ❤️ para aprendizado**
