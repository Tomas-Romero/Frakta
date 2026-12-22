import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { reiniciarTodosLosDatos } from '../reiniciar';
import {
  actualizarGasto,
  agregarGasto,
  agregarParticipante,
  crearEvento,
  crearEventoDesdeImportacionQr,
  eliminarGasto,
  eliminarParticipante,
} from './eventosCompartidos';
import { calcularBalances } from '@/features/gastos-compartidos/liquidar';

beforeEach(async () => {
  await reiniciarTodosLosDatos();
});

async function eventoConTres() {
  const e = await crearEvento('Asado');
  await agregarParticipante(e.id, 'Ana');
  await agregarParticipante(e.id, 'Beto');
  await agregarParticipante(e.id, 'Caro');
  const { participantes } = (await db.eventosCompartidos.get(e.id))!;
  return { id: e.id, ana: participantes[0].id, beto: participantes[1].id, caro: participantes[2].id };
}

describe('eventos compartidos — CRUD básico', () => {
  it('crea un evento vacío y agrega participantes y gastos', async () => {
    const { id, ana, beto } = await eventoConTres();
    await agregarGasto(id, { descripcion: 'Carne', monto: 90, pagadoPor: [ana], participantes: [ana, beto] });
    const e = (await db.eventosCompartidos.get(id))!;
    expect(e.participantes).toHaveLength(3);
    expect(e.gastos).toHaveLength(1);
    expect(e.gastos[0].id).toBeTruthy();
  });

  it('actualizarGasto cambia solo el gasto pedido', async () => {
    const { id, ana } = await eventoConTres();
    await agregarGasto(id, { descripcion: 'A', monto: 10, pagadoPor: [ana], participantes: [ana] });
    await agregarGasto(id, { descripcion: 'B', monto: 20, pagadoPor: [ana], participantes: [ana] });
    const [g1] = (await db.eventosCompartidos.get(id))!.gastos;
    await actualizarGasto(id, g1.id, { monto: 15 });
    const gastos = (await db.eventosCompartidos.get(id))!.gastos;
    expect(gastos.map((g) => g.monto)).toEqual([15, 20]);
    expect(gastos[0].descripcion).toBe('A'); // el resto de los campos se conserva
  });

  it('eliminarGasto saca solo ese gasto', async () => {
    const { id, ana } = await eventoConTres();
    await agregarGasto(id, { descripcion: 'A', monto: 10, pagadoPor: [ana], participantes: [ana] });
    await agregarGasto(id, { descripcion: 'B', monto: 20, pagadoPor: [ana], participantes: [ana] });
    const [g1] = (await db.eventosCompartidos.get(id))!.gastos;
    await eliminarGasto(id, g1.id);
    expect((await db.eventosCompartidos.get(id))!.gastos.map((g) => g.descripcion)).toEqual(['B']);
  });

  it('operar sobre un evento que no existe es un no-op, no un error', async () => {
    await expect(agregarParticipante('no-existe', 'X')).resolves.toBeUndefined();
    await expect(agregarGasto('no-existe', { descripcion: '', monto: 1, pagadoPor: [], participantes: [] })).resolves.toBeUndefined();
    await expect(eliminarParticipante('no-existe', 'x')).resolves.toBeUndefined();
    expect(await db.eventosCompartidos.count()).toBe(0);
  });
});

describe('eliminarParticipante', () => {
  it('lo saca del evento y de pagadores/consumidores de todos los gastos (sin referencias colgando)', async () => {
    const { id, ana, beto, caro } = await eventoConTres();
    await agregarGasto(id, { descripcion: 'Carne', monto: 90, pagadoPor: [ana, beto], participantes: [ana, beto, caro] });
    await agregarGasto(id, { descripcion: 'Vino', monto: 30, pagadoPor: [beto], participantes: [beto, caro] });

    await eliminarParticipante(id, beto);

    const e = (await db.eventosCompartidos.get(id))!;
    expect(e.participantes.map((p) => p.id)).toEqual([ana, caro]);
    expect(e.gastos[0]).toMatchObject({ pagadoPor: [ana], participantes: [ana, caro] });
    expect(e.gastos[1]).toMatchObject({ pagadoPor: [], participantes: [caro] });
    // No queda ningún id inexistente en ningún gasto.
    const validos = new Set(e.participantes.map((p) => p.id));
    for (const g of e.gastos) {
      for (const pid of [...g.pagadoPor, ...g.participantes]) expect(validos.has(pid)).toBe(true);
    }
  });

  it('los balances siguen calculándose sin NaN después de borrar a alguien', async () => {
    const { id, ana, beto, caro } = await eventoConTres();
    await agregarGasto(id, { descripcion: 'Carne', monto: 90, pagadoPor: [ana], participantes: [ana, beto, caro] });
    await eliminarParticipante(id, beto);
    const balances = calcularBalances((await db.eventosCompartidos.get(id))!);
    expect(Object.values(balances).every(Number.isFinite)).toBe(true);
    expect(balances.beto).toBeUndefined();
  });
});

describe('crearEventoDesdeImportacionQr', () => {
  const datos = {
    nombre: 'Viaje',
    participantes: [
      { id: 'ajeno-1', nombre: 'Ana' },
      { id: 'ajeno-2', nombre: 'Beto' },
    ],
    gastos: [
      { id: 'g-ajeno', descripcion: 'Nafta', monto: 100, pagadoPor: ['ajeno-1'], participantes: ['ajeno-1', 'ajeno-2'] },
    ],
  };

  it('crea un evento nuevo y remapea ids de participantes Y las referencias dentro de cada gasto', async () => {
    const e = await crearEventoDesdeImportacionQr(datos);
    const [ana, beto] = e.participantes;
    expect(ana.id).not.toBe('ajeno-1');
    expect(ana.nombre).toBe('Ana');
    expect(e.gastos[0].id).not.toBe('g-ajeno');
    expect(e.gastos[0].pagadoPor).toEqual([ana.id]);
    expect(e.gastos[0].participantes).toEqual([ana.id, beto.id]);
    expect(await db.eventosCompartidos.get(e.id)).toEqual(e); // y se persistió igual
  });

  it('los balances del evento importado son idénticos a los del original', async () => {
    const original = { id: 'x', ...datos };
    const importado = await crearEventoDesdeImportacionQr(datos);
    const porNombre = (ev: typeof original) => {
      const b = calcularBalances(ev);
      return Object.fromEntries(ev.participantes.map((p) => [p.nombre, b[p.id]]));
    };
    expect(porNombre(importado)).toEqual(porNombre(original));
  });

  it('importar dos veces el mismo evento crea dos eventos independientes (nunca pisa ni mergea)', async () => {
    const a = await crearEventoDesdeImportacionQr(datos);
    const b = await crearEventoDesdeImportacionQr(datos);
    expect(a.id).not.toBe(b.id);
    expect(a.participantes[0].id).not.toBe(b.participantes[0].id);
    expect(await db.eventosCompartidos.count()).toBe(2);
  });

  it('una referencia a un participante que no está en la lista se conserva tal cual (no explota)', async () => {
    const e = await crearEventoDesdeImportacionQr({
      ...datos,
      gastos: [{ id: 'g', descripcion: 'x', monto: 1, pagadoPor: ['huerfano'], participantes: ['ajeno-1'] }],
    });
    expect(e.gastos[0].pagadoPor).toEqual(['huerfano']);
  });
});
