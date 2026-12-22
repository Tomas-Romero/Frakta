import { describe, expect, it } from 'vitest';
import { calcularBalances, liquidar } from './liquidar';
import type { EventoCompartido, GastoItem, Transferencia } from '../../types/models';

// ---------- helpers ----------

const ids = (...nombres: string[]) => nombres.map((n) => ({ id: n, nombre: n }));

function evento(participantes: string[], gastos: Omit<GastoItem, 'id' | 'descripcion'>[]): EventoCompartido {
  return {
    id: 'e1',
    nombre: 'Evento de prueba',
    participantes: ids(...participantes),
    gastos: gastos.map((g, i) => ({ ...g, id: `g${i}`, descripcion: `gasto ${i}` })),
  };
}

/** Saldo de cada persona después de ejecutar las transferencias: tendría que quedar en ~0. */
function saldoFinal(balances: Record<string, number>, transferencias: Transferencia[]) {
  const saldo = { ...balances };
  for (const t of transferencias) {
    saldo[t.de] += t.monto; // el deudor paga: su saldo (negativo) sube hacia 0
    saldo[t.a] -= t.monto; // el acreedor cobra: su saldo (positivo) baja hacia 0
  }
  return saldo;
}

/** Cada transferencia redondea a centavos (error ≤ 0,005) y el umbral de "saldado" es 0,01. */
function tolerancia(id: string, transferencias: Transferencia[]) {
  const toques = transferencias.filter((t) => t.de === id || t.a === id).length;
  return 0.011 + 0.005 * toques;
}

function verificarInvariantes(balances: Record<string, number>, transferencias: Transferencia[]) {
  const personas = Object.keys(balances);
  for (const t of transferencias) {
    expect(t.de, 'nadie se transfiere a sí mismo').not.toBe(t.a);
    expect(t.monto, 'no hay transferencias de monto cero o negativo').toBeGreaterThan(0);
    expect(Number.isInteger(Math.round(t.monto * 100)), 'montos en centavos').toBe(true);
    expect(Math.abs(t.monto * 100 - Math.round(t.monto * 100))).toBeLessThan(1e-6);
  }
  const saldo = saldoFinal(balances, transferencias);
  for (const id of personas) {
    expect(Math.abs(saldo[id]), `saldo residual de ${id}`).toBeLessThanOrEqual(tolerancia(id, transferencias));
  }
  // Cota teórica del algoritmo goloso: como mucho N-1 transferencias.
  expect(transferencias.length).toBeLessThanOrEqual(Math.max(personas.length - 1, 0));
}

// ---------- calcularBalances ----------

describe('calcularBalances', () => {
  it('grupo vacío: no hay balances', () => {
    expect(calcularBalances(evento([], []))).toEqual({});
  });

  it('participantes sin gastos: todos en cero', () => {
    expect(calcularBalances(evento(['ana', 'beto'], []))).toEqual({ ana: 0, beto: 0 });
  });

  it('un pagador, gasto dividido entre todos (incluido el pagador)', () => {
    const b = calcularBalances(
      evento(['ana', 'beto', 'caro'], [{ monto: 90, pagadoPor: ['ana'], participantes: ['ana', 'beto', 'caro'] }]),
    );
    expect(b.ana).toBeCloseTo(60); // pagó 90, consumió 30
    expect(b.beto).toBeCloseTo(-30);
    expect(b.caro).toBeCloseTo(-30);
  });

  it('exclusión por ítem: quien no consume no debe nada de ese gasto', () => {
    // Beto no toma alcohol: la birra se divide solo entre Ana y Caro.
    const b = calcularBalances(
      evento(
        ['ana', 'beto', 'caro'],
        [
          { monto: 60, pagadoPor: ['ana'], participantes: ['ana', 'caro'] }, // birra
          { monto: 30, pagadoPor: ['ana'], participantes: ['ana', 'beto', 'caro'] }, // pizza
        ],
      ),
    );
    expect(b.beto).toBeCloseTo(-10); // solo la parte de la pizza
    expect(b.caro).toBeCloseTo(-40);
    expect(b.ana).toBeCloseTo(50);
  });

  it('varios pagadores: el monto se reparte en partes iguales entre quienes adelantaron', () => {
    const b = calcularBalances(
      evento(['ana', 'beto', 'caro'], [{ monto: 100, pagadoPor: ['ana', 'beto'], participantes: ['ana', 'beto', 'caro'] }]),
    );
    expect(b.ana).toBeCloseTo(50 - 100 / 3);
    expect(b.beto).toBeCloseTo(50 - 100 / 3);
    expect(b.caro).toBeCloseTo(-100 / 3);
  });

  it('la suma de todos los balances es cero (nadie crea ni destruye plata)', () => {
    const b = calcularBalances(
      evento(
        ['a', 'b', 'c', 'd'],
        [
          { monto: 123.45, pagadoPor: ['a'], participantes: ['a', 'b', 'c'] },
          { monto: 77.7, pagadoPor: ['b', 'c'], participantes: ['a', 'b', 'c', 'd'] },
          { monto: 10, pagadoPor: ['d'], participantes: ['d'] },
        ],
      ),
    );
    const suma = Object.values(b).reduce((x, y) => x + y, 0);
    expect(suma).toBeCloseTo(0, 9);
  });

  it('gasto que se paga a sí mismo (pagador = único consumidor) no genera deuda', () => {
    const b = calcularBalances(
      evento(['ana', 'beto'], [{ monto: 50, pagadoPor: ['ana'], participantes: ['ana'] }]),
    );
    expect(b.ana).toBeCloseTo(0);
    expect(b.beto).toBe(0);
  });

  it('tolera ids que ya no están en la lista de participantes (no explota)', () => {
    const b = calcularBalances(
      evento(['ana'], [{ monto: 20, pagadoPor: ['fantasma'], participantes: ['ana'] }]),
    );
    expect(b.ana).toBeCloseTo(-20);
    expect(b.fantasma).toBeCloseTo(20);
  });

  // Caracterización de un estado que la app SÍ puede producir: al borrar al único
  // consumidor de un gasto con `eliminarParticipante`, el gasto queda sin
  // consumidores y el pagador figura como acreedor de plata que nadie debe.
  // No es un error de cálculo (la entrada está huérfana) pero la suma deja de ser 0.
  it('gasto huérfano (sin consumidores): el pagador queda a favor y la suma deja de ser 0', () => {
    const b = calcularBalances(
      evento(['ana', 'beto'], [{ monto: 40, pagadoPor: ['ana'], participantes: [] }]),
    );
    expect(b.ana).toBeCloseTo(40);
    expect(Object.values(b).reduce((x, y) => x + y, 0)).toBeCloseTo(40);
    expect(liquidar(b)).toEqual([]); // sin deudores no hay a quién cobrarle
  });
});

// ---------- liquidar ----------

describe('liquidar — casos borde', () => {
  it('grupo vacío: sin transferencias', () => {
    expect(liquidar({})).toEqual([]);
  });

  it('un solo participante: nada que liquidar', () => {
    expect(liquidar({ ana: 0 })).toEqual([]);
  });

  it('todos en cero: nadie le debe a nadie', () => {
    expect(liquidar({ a: 0, b: 0, c: 0 })).toEqual([]);
  });

  it('un solo deudor y un solo acreedor: una transferencia por el monto exacto', () => {
    expect(liquidar({ ana: 100, beto: -100 })).toEqual([{ de: 'beto', a: 'ana', monto: 100 }]);
  });

  it('un deudor que le debe a varios acreedores: paga primero al mayor', () => {
    const t = liquidar({ ana: 60, beto: 40, caro: -100 });
    expect(t).toEqual([
      { de: 'caro', a: 'ana', monto: 60 },
      { de: 'caro', a: 'beto', monto: 40 },
    ]);
  });

  it('varios deudores con un solo acreedor: todos le pagan a él', () => {
    const t = liquidar({ ana: 90, beto: -50, caro: -30, dani: -10 });
    expect(t).toHaveLength(3);
    expect(t.every((x) => x.a === 'ana')).toBe(true);
    expect(t.reduce((s, x) => s + x.monto, 0)).toBeCloseTo(90);
  });

  it('montos iguales: se empareja sin sobrantes ni transferencias de más', () => {
    const balances = { a: 50, b: 50, c: -50, d: -50 };
    const t = liquidar(balances);
    expect(t).toHaveLength(2);
    expect(t.map((x) => x.monto)).toEqual([50, 50]);
    verificarInvariantes(balances, t);
  });

  it('todos deben lo mismo y uno puso todo', () => {
    const balances = { pagador: 300, a: -100, b: -100, c: -100 };
    const t = liquidar(balances);
    expect(t).toHaveLength(3);
    expect(t.every((x) => x.a === 'pagador' && x.monto === 100)).toBe(true);
  });

  it('un saldo por debajo del umbral de 1 centavo se ignora (polvo de redondeo)', () => {
    expect(liquidar({ a: 0.004, b: -0.004 })).toEqual([]);
  });

  it('no modifica el objeto de balances que recibe', () => {
    const balances = { ana: 100, beto: -60, caro: -40 };
    const copia = { ...balances };
    liquidar(balances);
    expect(balances).toEqual(copia);
  });

  it('es determinista: mismos balances, mismas transferencias', () => {
    const balances = { a: 70, b: 30, c: -45, d: -55 };
    expect(liquidar(balances)).toEqual(liquidar({ ...balances }));
  });
});

describe('liquidar — deudas que se cancelan entre sí', () => {
  it('A le debe a B y B le debe a A lo mismo: no hay que transferir nada', () => {
    const e = evento(
      ['a', 'b'],
      [
        { monto: 100, pagadoPor: ['a'], participantes: ['b'] }, // b le debe 100 a a
        { monto: 100, pagadoPor: ['b'], participantes: ['a'] }, // a le debe 100 a b
      ],
    );
    expect(liquidar(calcularBalances(e))).toEqual([]);
  });

  it('cancelación parcial: queda solo la diferencia neta', () => {
    const e = evento(
      ['a', 'b'],
      [
        { monto: 100, pagadoPor: ['a'], participantes: ['b'] },
        { monto: 40, pagadoPor: ['b'], participantes: ['a'] },
      ],
    );
    expect(liquidar(calcularBalances(e))).toEqual([{ de: 'b', a: 'a', monto: 60 }]);
  });

  it('cadena A→B→C: se simplifica a una sola transferencia A→C', () => {
    const e = evento(
      ['a', 'b', 'c'],
      [
        { monto: 10, pagadoPor: ['b'], participantes: ['a'] }, // a le debe 10 a b
        { monto: 10, pagadoPor: ['c'], participantes: ['b'] }, // b le debe 10 a c
      ],
    );
    expect(liquidar(calcularBalances(e))).toEqual([{ de: 'a', a: 'c', monto: 10 }]);
  });

  it('ciclo A→B→C→A del mismo monto: se anula por completo', () => {
    const e = evento(
      ['a', 'b', 'c'],
      [
        { monto: 25, pagadoPor: ['b'], participantes: ['a'] },
        { monto: 25, pagadoPor: ['c'], participantes: ['b'] },
        { monto: 25, pagadoPor: ['a'], participantes: ['c'] },
      ],
    );
    expect(liquidar(calcularBalances(e))).toEqual([]);
  });
});

describe('liquidar — redondeos', () => {
  it('100 dividido entre 3: cada deudor paga 33,33 y el residuo no pasa de un centavo', () => {
    const e = evento(
      ['a', 'b', 'c'],
      [{ monto: 100, pagadoPor: ['a'], participantes: ['a', 'b', 'c'] }],
    );
    const balances = calcularBalances(e);
    const t = liquidar(balances);
    expect(t).toEqual([
      { de: 'b', a: 'a', monto: 33.33 },
      { de: 'c', a: 'a', monto: 33.33 },
    ]);
    verificarInvariantes(balances, t);
  });

  it('1 dividido entre 3 (balances de fracciones muy chicas): no inventa transferencias', () => {
    const e = evento(['a', 'b', 'c'], [{ monto: 1, pagadoPor: ['a'], participantes: ['a', 'b', 'c'] }]);
    const balances = calcularBalances(e);
    const t = liquidar(balances);
    verificarInvariantes(balances, t);
    expect(t.map((x) => x.monto)).toEqual([0.33, 0.33]);
  });

  it('el error de punto flotante (0.1 + 0.2) no genera transferencias fantasma', () => {
    const e = evento(
      ['a', 'b'],
      [
        { monto: 0.1, pagadoPor: ['a'], participantes: ['a', 'b'] },
        { monto: 0.2, pagadoPor: ['b'], participantes: ['a', 'b'] },
      ],
    );
    const balances = calcularBalances(e);
    const t = liquidar(balances);
    // b puso 0.05 más que a: diferencia de 5 centavos a repartir en dos → 0.05 neto
    verificarInvariantes(balances, t);
    expect(t).toEqual([{ de: 'a', a: 'b', monto: 0.05 }]);
  });

  it('montos grandes con centavos mantienen el saldo cerrado', () => {
    const e = evento(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
      [
        { monto: 1234567.89, pagadoPor: ['a'], participantes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
        { monto: 98765.43, pagadoPor: ['b', 'c'], participantes: ['a', 'd', 'e'] },
      ],
    );
    const balances = calcularBalances(e);
    verificarInvariantes(balances, liquidar(balances));
  });
});

describe('liquidar — optimalidad del algoritmo goloso', () => {
  it('nunca supera N-1 transferencias (la cota que promete el README)', () => {
    const balances = { a: 7, b: 6, c: -6, d: -5, e: -2 };
    expect(liquidar(balances).length).toBeLessThanOrEqual(4);
  });

  // El README dice que el goloso "en la práctica coincide con el óptimo casi
  // siempre": acá está el contraejemplo mínimo hallado por búsqueda exhaustiva.
  // El óptimo es 3 ({6,-6} se cancelan solos + {7,-5,-2}); el goloso, que
  // empareja siempre al mayor con el mayor, hace 4. Es una limitación conocida
  // y aceptada (minimizar de verdad es NP-difícil), no un bug: si alguien
  // mejora el algoritmo este test debería actualizarse a `toBe(3)`.
  it('limitación conocida: puede dar 1 transferencia más que el óptimo', () => {
    const balances = { a: 7, b: 6, c: -6, d: -5, e: -2 };
    const t = liquidar(balances);
    expect(t).toHaveLength(4);
    verificarInvariantes(balances, t); // pero igual liquida todo correctamente
  });
});

// ---------- propiedades sobre entradas aleatorias (semilla fija → reproducible) ----------

function mulberry32(semilla: number) {
  let a = semilla;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('calcularBalances + liquidar — propiedades con eventos aleatorios', () => {
  it('500 eventos al azar: siempre cierran en cero, sin auto-transferencias y con ≤ N-1 pagos', () => {
    const azar = mulberry32(20260506);
    const elegirSubconjunto = (pool: string[]) => {
      const elegidos = pool.filter(() => azar() < 0.6);
      return elegidos.length > 0 ? elegidos : [pool[Math.floor(azar() * pool.length)]];
    };

    for (let caso = 0; caso < 500; caso++) {
      const n = 2 + Math.floor(azar() * 7); // 2..8 participantes
      const personas = Array.from({ length: n }, (_, i) => `p${i}`);
      const cantidadGastos = 1 + Math.floor(azar() * 8);
      const gastos = Array.from({ length: cantidadGastos }, () => ({
        monto: Math.round(azar() * 500000) / 100, // hasta 5.000,00 con centavos
        pagadoPor: elegirSubconjunto(personas),
        participantes: elegirSubconjunto(personas),
      }));

      const balances = calcularBalances(evento(personas, gastos));
      const suma = Object.values(balances).reduce((x, y) => x + y, 0);
      expect(Math.abs(suma), `caso ${caso}: la suma de balances`).toBeLessThan(1e-6);

      verificarInvariantes(balances, liquidar(balances));
    }
  });
});
