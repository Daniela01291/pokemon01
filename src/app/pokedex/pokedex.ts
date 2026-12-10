import { Component, OnInit, OnDestroy, AfterViewInit, ElementRef, ViewChild, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { PokemonService } from '../pokemon.service';

Chart.register(...registerables);

const FONTE = "'Press Start 2P'";

@Component({
  selector: 'app-pokedex',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './pokedex.html',
  styleUrl: './pokedex.css',
})
export class Pokedex implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('graficoJogos') graficoJogos!: ElementRef<HTMLCanvasElement>;
  pokemons: any[] = [];
  chart: Chart | undefined;
  private viewPronta = false;

  constructor(
    private service: PokemonService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    this.service.listar().subscribe({
      next: (lista) => {
        this.pokemons = lista;
        this.cdr.markForCheck();
        this.tentarRenderizar();
      },
      error: (erro) => console.log('Erro ao buscar Pokémon:', erro),
    });
  }

  ngAfterViewInit() {
    this.viewPronta = true;
    this.tentarRenderizar();
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }

  private async tentarRenderizar() {
    if (!this.viewPronta || this.pokemons.length === 0) return;
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      await document.fonts.load(`10px ${FONTE}`);
    } catch {}

    this.renderizarGrafico();
  }

  stat(p: any, nome: string): number {
    return p.stats.find((s: any) => s.stat.name === nome)?.base_stat ?? 0;
  }

  renderizarGrafico() {
    if (!this.graficoJogos) return;
    if (this.chart) this.chart.destroy();

    Chart.defaults.font.family = FONTE;
    Chart.defaults.font.size = 9;
    Chart.defaults.color = '#ffffff';

    const barra = (label: string, nome: string, cor: string) => ({
      label,
      data: this.pokemons.map((p) => this.stat(p, nome)),
      backgroundColor: cor,
      borderColor: '#000000',
      borderWidth: 3,
      borderSkipped: false as const,
      borderRadius: 0,
    });

    this.chart = new Chart(this.graficoJogos.nativeElement, {
      type: 'bar',
      data: {
        labels: this.pokemons.map((p) => p.name.toUpperCase()),
        datasets: [
          barra('HP', 'hp', '#e76e55'),
          barra('ATAQUE', 'attack', '#f7d51d'),
          barra('DEFESA', 'defense', '#92cc41'),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: {
            labels: { color: '#ffffff', boxWidth: 14, boxHeight: 14, padding: 16 },
          },
          tooltip: {
            backgroundColor: '#000000',
            borderColor: '#ffffff',
            borderWidth: 3,
            cornerRadius: 0,
            titleColor: '#f7d51d',
            bodyColor: '#ffffff',
            padding: 10,
          },
        },
        scales: {
          x: {
            ticks: { color: '#ffffff', maxRotation: 60, minRotation: 45 },
            grid: { color: '#3a3f44', lineWidth: 2 },
            border: { color: '#ffffff', width: 3 },
          },
          y: {
            beginAtZero: true,
            ticks: { color: '#ffffff' },
            grid: { color: '#3a3f44', lineWidth: 2 },
            border: { color: '#ffffff', width: 3 },
          },
        },
      },
    });
  }
}