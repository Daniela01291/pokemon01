import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, shareReplay, switchMap } from 'rxjs';

export const TOTAL_POKEMONS = 24;

@Injectable({ providedIn: 'root' })
export class PokemonService {
  private cache$?: Observable<any[]>;

  constructor(private http: HttpClient) {}

  listar(): Observable<any[]> {
    if (!this.cache$) {
      this.cache$ = this.http
        .get<any>(`https://pokeapi.co/api/v2/pokemon?limit=${TOTAL_POKEMONS}`)
        .pipe(
          switchMap((res) =>
            forkJoin(res.results.map((p: any) => this.http.get<any>(p.url)) as Observable<any>[])
          ),
          shareReplay(1)
        );
    }
    return this.cache$;
  }
}