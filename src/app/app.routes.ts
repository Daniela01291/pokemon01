import { Routes } from '@angular/router';
import { Pokedex } from './pokedex/pokedex';
import { Batalha } from './batalha/batalha';

export const routes: Routes = [
  { path: '', component: Pokedex },
  { path: 'batalha', component: Batalha },
  { path: '**', redirectTo: '' },
];