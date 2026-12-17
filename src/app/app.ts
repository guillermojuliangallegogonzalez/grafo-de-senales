import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, linkedSignal, signal } from '@angular/core';
import type { Control } from './escenarios/escenario';
import { ESCENARIOS } from './escenarios/escenarios';
import { Inspector, type Grafo } from './inspector/inspector';
import { VistaGrafo } from './inspector/vista-grafo';

@Component({
  selector: 'gs-app',
  imports: [VistaGrafo],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly inyector = inject(Injector);

  protected readonly escenarios = ESCENARIOS.map((crear) => crear());
  protected readonly elegido = signal(0);
  protected readonly escenario = computed(() => this.escenarios[this.elegido()]!);

  private inspector!: Inspector;
  protected readonly grafo = signal<Grafo | undefined>(undefined);
  protected readonly paso = signal(0);
  /** Lo último que se ha tocado en este escenario. */
  protected readonly tocado = linkedSignal<number, string | undefined>({ source: this.elegido, computation: () => undefined });
  protected readonly hechos = signal(0);

  protected readonly resumen = computed(() => {
    const tocado = this.tocado();
    if (!tocado) return this.escenario().prueba;
    const ahorrados = this.grafo()!.nodos.filter((n) => n.suceso === 'librada' || n.suceso === 'pendiente').length;
    const hechos = this.hechos();
    const calculos = hechos === 0 ? 'ningún cálculo' : hechos === 1 ? 'un cálculo' : `${hechos} cálculos`;
    return `Has cambiado «${tocado}»: ${calculos}${ahorrados ? ` y ${ahorrados === 1 ? 'uno que se ahorra' : `${ahorrados} que se ahorran`}` : ''}.`;
  });

  constructor() {
    this.observar();
  }

  protected elegir(indice: number): void {
    if (indice === this.elegido()) return;
    this.elegido.set(indice);
    this.observar();
  }

  protected tocar(nombre: string, cambiar: () => void): void {
    cambiar();
    // La foto se hace después de pintar: es la plantilla quien lee las señales y las hace calcularse
    this.trasPintar(() => {
      const antes = this.grafo()!;
      const grafo = this.inspector.foto();
      const calculos = (g: Grafo) => g.nodos.reduce((suma, n) => suma + n.calculos, 0);
      this.hechos.set(calculos(grafo) - calculos(antes));
      this.grafo.set(grafo);
      this.tocado.set(nombre);
      this.paso.update((p) => p + 1);
    });
  }

  protected cantidad(control: Extract<Control, { tipo: 'cantidad' }>, sentido: 1 | -1): void {
    const nueva = Math.min(control.maximo, Math.max(control.minimo, control.senal() + control.paso * sentido));
    this.tocar(control.nombre, () => control.senal.set(nueva));
  }

  protected alternar(control: Extract<Control, { tipo: 'interruptor' }>): () => void {
    return () => control.senal.update((si) => !si);
  }

  protected poner(control: Extract<Control, { tipo: 'opciones' }>, opcion: string): () => void {
    return () => control.senal.set(opcion);
  }

  private observar(): void {
    this.inspector = new Inspector(this.escenario().senales);
    // La primera foto recoge los cálculos iniciales; la segunda parte ya de reposo
    this.grafo.set(this.inspector.foto());
    this.trasPintar(() => {
      this.inspector.foto();
      this.grafo.set(this.inspector.foto());
    });
  }

  private trasPintar(hacer: () => void): void {
    afterNextRender({ read: hacer }, { injector: this.inyector });
  }
}
