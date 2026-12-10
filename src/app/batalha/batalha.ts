import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID, signal, WritableSignal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PokemonService } from '../pokemon.service';

interface Progresso {
  nivel: number;
  xp: number;
  vitorias: number;
}

interface Lutador {
  id: number;
  nome: string;
  sprite: string;
  spriteCostas: string;
  nivel: number;
  hpMax: number;
  hp: number;
  ataque: number;
  defesa: number;
}

const CHAVE = 'pokedex8bit-progresso';
const NIVEL_INICIAL = 5;
const NIVEL_MAXIMO = 100;

const calcHp = (base: number, nivel: number) => Math.floor((2 * base * nivel) / 100) + nivel + 10;
const calcStat = (base: number, nivel: number) => Math.floor((2 * base * nivel) / 100) + 5;
const xpNecessario = (nivel: number) => 20 + nivel * 15;

@Component({
  selector: 'app-batalha',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './batalha.html',
  styleUrl: './batalha.css',
})
export class Batalha implements OnInit, OnDestroy {
  pokemons = signal<any[]>([]);
  carregando = signal(true);
  erro = signal(false);
  progresso = signal<Record<number, Progresso>>({});

  fase = signal<'selecao' | 'batalha' | 'vitoria' | 'derrota'>('selecao');
  escolhido = signal<any | null>(null);

  jogador = signal<Lutador | null>(null);
  inimigo = signal<Lutador | null>(null);
  mensagens = signal<string[]>([]);
  travado = signal(false);
  defendendo = signal(false);
  tremerJogador = signal(false);
  tremerInimigo = signal(false);
  ganhoXp = signal(0);
  nivelNovo = signal<number | null>(null);

  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private service: PokemonService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  ngOnInit() {
    this.carregarProgresso();
    this.service.listar().subscribe({
      next: (lista) => {
        this.pokemons.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  ngOnDestroy() {
    this.limparTimers();
  }

  private carregarProgresso() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const salvo = localStorage.getItem(CHAVE);
      if (salvo) this.progresso.set(JSON.parse(salvo));
    } catch {}
  }

  private salvar() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(CHAVE, JSON.stringify(this.progresso()));
    } catch {}
  }

  zerarProgresso() {
    if (isPlatformBrowser(this.platformId) && !confirm('Apagar o nível de todos os Pokémon?')) return;
    this.progresso.set({});
    this.salvar();
  }

  nivelDe(id: number): number {
    return this.progresso()[id]?.nivel ?? NIVEL_INICIAL;
  }

  xpDe(id: number): number {
    return this.progresso()[id]?.xp ?? 0;
  }

  xpMax(id: number): number {
    return xpNecessario(this.nivelDe(id));
  }

  vitoriasDe(id: number): number {
    return this.progresso()[id]?.vitorias ?? 0;
  }

  escolher(p: any) {
    this.escolhido.set(p);
  }

  stat(p: any, nome: string): number {
    return p.stats.find((s: any) => s.stat.name === nome)?.base_stat ?? 0;
  }

  private criarLutador(p: any, nivel: number): Lutador {
    const hp = calcHp(this.stat(p, 'hp'), nivel);
    return {
      id: p.id,
      nome: p.name.toUpperCase(),
      sprite: p.sprites.front_default,
      spriteCostas: p.sprites.back_default ?? p.sprites.front_default,
      nivel,
      hpMax: hp,
      hp,
      ataque: calcStat(this.stat(p, 'attack'), nivel),
      defesa: calcStat(this.stat(p, 'defense'), nivel),
    };
  }

  iniciarBatalha() {
    const meu = this.escolhido();
    if (!meu) return;
    this.limparTimers();

    const nivelJogador = this.nivelDe(meu.id);
    const candidatos = this.pokemons().filter((p) => p.id !== meu.id);
    const adversario = candidatos[Math.floor(Math.random() * candidatos.length)];
    const variacao = Math.floor(Math.random() * 3) - 1;
    const nivelInimigo = Math.max(1, nivelJogador + variacao);

    this.jogador.set(this.criarLutador(meu, nivelJogador));
    this.inimigo.set(this.criarLutador(adversario, nivelInimigo));
    this.mensagens.set([`Um ${adversario.name.toUpperCase()} selvagem apareceu!`]);
    this.defendendo.set(false);
    this.travado.set(false);
    this.tremerJogador.set(false);
    this.tremerInimigo.set(false);
    this.ganhoXp.set(0);
    this.nivelNovo.set(null);
    this.fase.set('batalha');
  }

  private calcularDano(atacante: Lutador, defensor: Lutador, poder: number): number {
    const base =
      Math.floor(
        (Math.floor((2 * atacante.nivel) / 5 + 2) * poder * atacante.ataque) / defensor.defesa / 50
      ) + 2;
    const aleatorio = 0.85 + Math.random() * 0.15;
    return Math.max(1, Math.floor(base * aleatorio));
  }

  atacar(forte: boolean) {
    if (this.travado() || this.fase() !== 'batalha') return;
    this.travado.set(true);

    const j = this.jogador()!;
    this.log(`${j.nome} usou ${forte ? 'GOLPE FORTE' : 'ATAQUE'}!`);

    if (forte && Math.random() > 0.75) {
      this.depois(700, () => {
        this.log('Mas errou!');
        this.depois(800, () => this.turnoInimigo());
      });
      return;
    }

    this.depois(400, () => {
      const atual = this.inimigo()!;
      const dano = this.calcularDano(this.jogador()!, atual, forte ? 70 : 40);
      const novoHp = Math.max(0, atual.hp - dano);

      this.tremer(this.tremerInimigo);
      this.inimigo.set({ ...atual, hp: novoHp });
      this.log(`Causou ${dano} de dano!`);

      if (novoHp === 0) {
        this.depois(900, () => this.vencer());
      } else {
        this.depois(900, () => this.turnoInimigo());
      }
    });
  }

  defender() {
    if (this.travado() || this.fase() !== 'batalha') return;
    this.travado.set(true);
    this.defendendo.set(true);
    this.log(`${this.jogador()!.nome} se defendeu!`);
    this.depois(800, () => this.turnoInimigo());
  }

  private turnoInimigo() {
    const i = this.inimigo()!;
    const forte = Math.random() < 0.3;
    this.log(`${i.nome} usou ${forte ? 'GOLPE FORTE' : 'ATAQUE'}!`);

    if (forte && Math.random() > 0.75) {
      this.depois(600, () => {
        this.log('Mas errou!');
        this.defendendo.set(false);
        this.travado.set(false);
      });
      return;
    }

    this.depois(400, () => {
      const j = this.jogador()!;
      let dano = this.calcularDano(i, j, forte ? 70 : 40);
      if (this.defendendo()) dano = Math.max(1, Math.floor(dano / 2));
      this.defendendo.set(false);

      const novoHp = Math.max(0, j.hp - dano);
      this.tremer(this.tremerJogador);
      this.jogador.set({ ...j, hp: novoHp });
      this.log(`${j.nome} sofreu ${dano} de dano!`);

      if (novoHp === 0) {
        this.depois(900, () => this.perder());
      } else {
        this.travado.set(false);
      }
    });
  }

  private vencer() {
    const j = this.jogador()!;
    const i = this.inimigo()!;
    const ganho = 15 + i.nivel * 10;

    const atual: Progresso = this.progresso()[j.id] ?? { nivel: NIVEL_INICIAL, xp: 0, vitorias: 0 };
    const p: Progresso = { ...atual, xp: atual.xp + ganho, vitorias: atual.vitorias + 1 };

    while (p.nivel < NIVEL_MAXIMO && p.xp >= xpNecessario(p.nivel)) {
      p.xp -= xpNecessario(p.nivel);
      p.nivel++;
    }

    this.progresso.update((m) => ({ ...m, [j.id]: p }));
    this.salvar();

    this.ganhoXp.set(ganho);
    this.nivelNovo.set(p.nivel > atual.nivel ? p.nivel : null);
    this.log(`${i.nome} foi derrotado!`);
    this.fase.set('vitoria');
  }

  private perder() {
    this.log(`${this.jogador()!.nome} desmaiou...`);
    this.fase.set('derrota');
  }

  fugir() {
    this.limparTimers();
    this.fase.set('selecao');
  }

  trocarPokemon() {
    this.limparTimers();
    this.fase.set('selecao');
  }

  corHp(l: Lutador): string {
    const pct = l.hp / l.hpMax;
    if (pct > 0.5) return 'is-success';
    if (pct > 0.2) return 'is-warning';
    return 'is-error';
  }

  private log(msg: string) {
    this.mensagens.update((m) => [...m, msg].slice(-3));
  }

  private tremer(sinal: WritableSignal<boolean>) {
    sinal.set(true);
    this.depois(350, () => sinal.set(false));
  }

  private depois(ms: number, fn: () => void) {
    const t = setTimeout(() => {
      this.timers = this.timers.filter((x) => x !== t);
      fn();
    }, ms);
    this.timers.push(t);
  }

  private limparTimers() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }
}