import { computed, signal } from '@angular/core';
import type { Escenario } from './escenario';

const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });

function carrito(): Escenario {
  const precio = signal(18);
  const unidades = signal(2);
  const cupon = signal(false);
  const subtotal = computed(() => precio() * unidades());
  const descuento = computed(() => (cupon() ? subtotal() * 0.1 : 0));
  const envioGratis = computed(() => subtotal() >= 50);
  const envio = computed(() => (envioGratis() ? 0 : 4.9));
  const total = computed(() => subtotal() - descuento() + envio());
  return {
    id: 'carrito',
    titulo: 'Un cambio que se queda corto',
    idea: 'Si una señal calculada da el mismo resultado que antes, el cambio no pasa de ahí. Lo que cuelga de ella no se toca.',
    prueba: 'Pasa de 3 a 4 unidades: «envioGratis» se recalcula, sigue siendo verdadero y «envio» se libra.',
    codigo: `precio = signal(18);
unidades = signal(2);
cupon = signal(false);

subtotal = computed(() => this.precio() * this.unidades());
descuento = computed(() => this.cupon() ? this.subtotal() * 0.1 : 0);
envioGratis = computed(() => this.subtotal() >= 50);
envio = computed(() => this.envioGratis() ? 0 : 4.9);
total = computed(() => this.subtotal() - this.descuento() + this.envio());`,
    senales: { precio, unidades, cupon, subtotal, descuento, envioGratis, envio, total },
    controles: [
      { tipo: 'cantidad', etiqueta: 'Unidades', nombre: 'unidades', senal: unidades, minimo: 0, maximo: 9, paso: 1 },
      { tipo: 'cantidad', etiqueta: 'Precio', nombre: 'precio', senal: precio, minimo: 2, maximo: 60, paso: 4, unidad: '€' },
      { tipo: 'interruptor', etiqueta: 'Cupón del 10 %', nombre: 'cupon', senal: cupon },
    ],
    resultado: () => `Total: ${euros.format(total())}`,
  };
}

function rombo(): Escenario {
  const lado = signal(4);
  const perimetro = computed(() => lado() * 4);
  const area = computed(() => lado() ** 2);
  const ficha = computed(() => `${perimetro()} cm de perímetro y ${area()} cm² de área`);
  return {
    id: 'rombo',
    titulo: 'Dos caminos, un solo cálculo',
    idea: '«ficha» depende dos veces de «lado», por caminos distintos. Aun así se calcula una vez por cambio y nunca ve un valor nuevo mezclado con otro viejo.',
    prueba: 'Cambia el lado y fíjate en el contador de «ficha»: sube de uno en uno, no de dos en dos.',
    codigo: `lado = signal(4);

perimetro = computed(() => this.lado() * 4);
area = computed(() => this.lado() ** 2);
ficha = computed(() =>
  \`\${this.perimetro()} cm de perímetro y \${this.area()} cm² de área\`);`,
    senales: { lado, perimetro, area, ficha },
    controles: [{ tipo: 'cantidad', etiqueta: 'Lado', nombre: 'lado', senal: lado, minimo: 1, maximo: 20, paso: 1, unidad: 'cm' }],
    resultado: () => ficha(),
  };
}

function perezosa(): Escenario {
  const ventas = signal(120);
  const abierto = signal(false);
  const media = computed(() => ventas() / 30);
  const informe = computed(() => `${media().toLocaleString('es-ES', { maximumFractionDigits: 1 })} ventas al día`);
  return {
    id: 'perezosa',
    titulo: 'Lo que nadie mira no se calcula',
    idea: 'Una señal calculada no hace nada hasta que alguien la lee. Con el informe cerrado, da igual cuántas veces cambien las ventas. Y antes del primer cálculo Angular ni siquiera sabe de qué depende cada una: por eso no hay líneas.',
    prueba: 'Cambia las ventas varias veces con el informe cerrado y luego ábrelo: se calcula una sola vez.',
    codigo: `ventas = signal(120);
abierto = signal(false);

media = computed(() => this.ventas() / 30);
informe = computed(() => \`\${this.media()} ventas al día\`);

// En la plantilla:
// @if (abierto()) { {{ informe() }} }`,
    senales: { ventas, media, informe },
    controles: [
      { tipo: 'cantidad', etiqueta: 'Ventas del mes', nombre: 'ventas', senal: ventas, minimo: 0, maximo: 900, paso: 30 },
      { tipo: 'interruptor', etiqueta: 'Informe abierto', nombre: 'abierto', senal: abierto },
    ],
    resultado: () => (abierto() ? informe() : 'El informe está cerrado'),
  };
}

function cambiante(): Escenario {
  const nombre = signal('Lucía');
  const apodo = signal('Lu');
  const usarApodo = signal(false);
  const visible = computed(() => (usarApodo() ? apodo() : nombre()));
  const saludo = computed(() => `Hola, ${visible()}`);
  return {
    id: 'cambiante',
    titulo: 'Dependencias que aparecen y desaparecen',
    idea: 'Angular apunta de qué depende cada cálculo mientras lo hace. Si un «if» deja de leer una señal, deja de depender de ella.',
    prueba: 'Cambia el apodo con el interruptor apagado: no pasa nada. Enciéndelo y mira cómo la línea salta de un sitio a otro.',
    codigo: `nombre = signal('Lucía');
apodo = signal('Lu');
usarApodo = signal(false);

visible = computed(() =>
  this.usarApodo() ? this.apodo() : this.nombre());
saludo = computed(() => \`Hola, \${this.visible()}\`);`,
    senales: { nombre, apodo, usarApodo, visible, saludo },
    controles: [
      { tipo: 'interruptor', etiqueta: 'Usar el apodo', nombre: 'usarApodo', senal: usarApodo },
      { tipo: 'opciones', etiqueta: 'Nombre', nombre: 'nombre', senal: nombre, opciones: ['Lucía', 'Marta', 'Inés'] },
      { tipo: 'opciones', etiqueta: 'Apodo', nombre: 'apodo', senal: apodo, opciones: ['Lu', 'Capi', 'Rubi'] },
    ],
    resultado: () => saludo(),
  };
}

export const ESCENARIOS: readonly (() => Escenario)[] = [carrito, rombo, perezosa, cambiante];
