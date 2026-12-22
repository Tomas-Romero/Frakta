import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';

// Primera migración de datos EN VIVO del proyecto (Dexie `.upgrade()`, v3 → v4).
// Este archivo va solo a propósito: `db` se abre recién en el primer acceso, así
// que primero armamos a mano una base con el esquema viejo y después dejamos
// que la app real la abra y la actualice. Cada archivo de test tiene su propio
// IndexedDB en memoria, así que no contamina a los demás.

const NOMBRE_DB = 'organizador-local-first';

async function crearBaseVersion3() {
  const vieja = new Dexie(NOMBRE_DB);
  vieja.version(1).stores({
    materias: 'id, anioCursado, estado',
    bloquesHorario: 'id, materiaId, dia',
    tareas: 'id, estado, prioridad, fechaLimite, materiaId, proyectoId',
    proyectos: 'id',
    movimientos: 'id, tipo, categoria, fecha',
    suscripciones: 'id, activa, diaDelMes',
    eventosCompartidos: 'id',
    config: 'id',
  });
  vieja.version(2).stores({ presupuestos: 'categoria' });
  vieja.version(3).stores({
    rutinas: 'id, activa',
    registrosEjercicio: 'id, fecha, tipo',
    registrosNutricion: 'fecha',
  });
  await vieja.open();

  const base = { fecha: '2026-09-01', ejerciciosTriserie: null, duracionMin: null, distanciaKm: null, notas: null };
  await vieja.table('registrosEjercicio').bulkAdd([
    { ...base, id: 'fuerza-1', tipo: 'fuerza', nombreEjercicio: 'Banca', series: 3, repeticiones: 10, pesoKg: 80 },
    { ...base, id: 'fuerza-0', tipo: 'fuerza', nombreEjercicio: 'Dominadas', series: 0, repeticiones: 6, pesoKg: 0 },
    { ...base, id: 'cardio-1', tipo: 'cardio', nombreEjercicio: null, series: 0, repeticiones: 0, pesoKg: 0, duracionMin: 30, distanciaKm: 5 },
  ]);
  await vieja.table('materias').add({ id: 'm1', nombre: 'Álgebra', anioCursado: 1, estado: 'Cursando' });
  vieja.close();
}

describe('Dexie .upgrade() v3 → v4', () => {
  it('convierte cada registro de fuerza en sets por-serie sin perder datos, y no toca el resto', async () => {
    await crearBaseVersion3();

    const { db, SCHEMA_VERSION_ACTUAL } = await import('./db');
    expect(db.verno).toBe(SCHEMA_VERSION_ACTUAL);

    const fuerza = (await db.registrosEjercicio.get('fuerza-1'))!;
    expect(fuerza.seriesRealizadas).toEqual([
      { repeticiones: 10, pesoKg: 80 },
      { repeticiones: 10, pesoKg: 80 },
      { repeticiones: 10, pesoKg: 80 },
    ]);
    expect(fuerza.icono).toBeNull();
    expect(fuerza.nombreEjercicio).toBe('Banca');
    // Los campos planos viejos desaparecen: un solo formato de verdad.
    expect(fuerza).not.toHaveProperty('series');
    expect(fuerza).not.toHaveProperty('repeticiones');
    expect(fuerza).not.toHaveProperty('pesoKg');

    // Con "0 series" (dato inconsistente) se conserva al menos un set.
    expect((await db.registrosEjercicio.get('fuerza-0'))!.seriesRealizadas).toEqual([{ repeticiones: 6, pesoKg: 0 }]);

    const cardio = (await db.registrosEjercicio.get('cardio-1'))!;
    expect(cardio.seriesRealizadas).toBeNull();
    expect(cardio.duracionMin).toBe(30);
    expect(cardio.distanciaKm).toBe(5);

    // Las demás tablas siguen intactas y la tabla nueva existe y está vacía.
    expect(await db.materias.get('m1')).toMatchObject({ nombre: 'Álgebra' });
    expect(await db.fechasImportantes.count()).toBe(0);
  });
});
