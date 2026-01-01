import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
} from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

@Injectable()
export class HttpLoggingInterceptor implements HttpInterceptor {
  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    console.log(`[HTTP] ${request.method} ${request.url}`);

    return next.handle(request).pipe(
      tap((event) => {
        console.log(`[HTTP] Resposta recebida para ${request.url}`, event);
      }),
      catchError((error) => {
        console.error(`[HTTP] Erro na requisição ${request.url}:`, error);
        return throwError(() => error);
      })
    );
  }
}
