import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let pagina: HTMLElement;

  beforeEach(async () => {
    // jsdom no mide elementos
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    fixture = TestBed.createComponent(App);
    pagina = fixture.nativeElement;
    await fixture.whenStable();
  });
  afterEach(() => vi.unstubAllGlobals());

  const pulsar = async (boton: Element | null | undefined) => {
    (boton as HTMLButtonElement).click();
    await fixture.whenStable();
  };
  const escenario = (titulo: string) => pulsar([...pagina.querySelectorAll('.pestanas button')].find((b) => b.textContent!.includes(titulo)));
  const mando = (etiqueta: string, boton: string) => pulsar(pagina.querySelector(`[aria-label="${etiqueta}"] button${boton}`));
  const sucesos = () => Object.fromEntries([...pagina.querySelectorAll('gs-vista-grafo li')].map((n) => [n.querySelector('.nombre')!.textContent, n.getAttribute('data-suceso')]));
  const resumen = () => pagina.querySelector('.resumen')!.textContent;

  it('empieza en reposo y con todo calculado', () => {
    expect(new Set(Object.values(sucesos()))).toEqual(new Set(['quieta']));
    expect(pagina.querySelector('.resultado')!.textContent).toContain('40,90');
  });

  it('cumple lo que dice el escenario del carrito', async () => {
    await mando('Unidades', '[aria-label="Más"]');
    expect(sucesos()).toMatchObject({ unidades: 'escrita', subtotal: 'cambia', envioGratis: 'cambia', envio: 'cambia' });
    await mando('Unidades', '[aria-label="Más"]');
    expect(sucesos()).toMatchObject({ envioGratis: 'igual', envio: 'librada', total: 'cambia', cupon: 'quieta' });
    // Sin cupón, «descuento» no llega a leer «subtotal» y ni se entera
    expect(sucesos()).toMatchObject({ descuento: 'quieta' });
    expect(resumen()).toBe('Has cambiado «unidades»: 3 cálculos y uno que se ahorra.');
  });

  it('no calcula el informe hasta que se abre', async () => {
    await escenario('nadie mira');
    expect(sucesos()).toEqual({ ventas: 'quieta', media: 'pendiente', informe: 'pendiente' });
    for (let i = 0; i < 3; i++) await mando('Ventas del mes', '[aria-label="Más"]');
    expect(resumen()).toContain('ningún cálculo');
    await mando('Informe abierto', '');
    expect(sucesos()).toEqual({ ventas: 'quieta', media: 'cambia', informe: 'cambia' });
    expect([...pagina.querySelectorAll('.veces')].map((v) => v.textContent)).toEqual(['1', '1']);
  });

  it('mueve la línea cuando cambia la dependencia', async () => {
    await escenario('aparecen y desaparecen');
    const lineas = () => pagina.querySelectorAll('svg path:not(.viaje)').length;
    expect(lineas()).toBe(3);
    await pulsar(pagina.querySelectorAll('[aria-label="Apodo"] button')[1]);
    expect(sucesos()).toMatchObject({ apodo: 'escrita', visible: 'quieta', saludo: 'quieta' });
    await mando('Usar el apodo', '');
    expect(pagina.querySelector('.resultado')!.textContent).toContain('Hola, Capi');
    expect(lineas()).toBe(3);
  });

  it('vuelve al reposo al cambiar de escenario', async () => {
    await mando('Unidades', '[aria-label="Más"]');
    await escenario('Dos caminos');
    expect(new Set(Object.values(sucesos()))).toEqual(new Set(['quieta']));
    expect(resumen()).toContain('Cambia el lado');
  });
});
