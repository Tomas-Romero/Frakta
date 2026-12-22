import { beforeEach, describe, expect, it } from 'vitest';
import { db, SCHEMA_VERSION_ACTUAL, actualizarConfig } from './db';
import { generarBackup, importarBackupDesdeTexto, migrarBackup } from './backup';
import { reiniciarTodosLosDatos } from './reiniciar';
import demoRaw from '../../frakta-demo.json?raw';

beforeEach(async () => {
  await reiniciarTodosLosDatos();
});

const demo = JSON.parse(demoRaw);

describe('migrarBackup — validación del encabezado', () => {
  it.each([
    ['null', null],
    ['un string', 'hola'],
    ['un objeto sin schemaVersion', { datos: {} }],
  ])('rechaza %s', (_nombre, entrada) => {
    expect(() => migrarBackup(entrada)).toThrow('schemaVersion');
  });

  it.each([0, -1, 1.5, '2', null])('rechaza una schemaVersion inválida (%s)', (v) => {
    expect(() => migrarBackup({ schemaVersion: v, datos: {} })).toThrow('inválido');
  });

  it('rechaza un backup de una versión más nueva que la app, pidiendo actualizar', () => {
    expect(() => migrarBackup({ schemaVersion: SCHEMA_VERSION_ACTUAL + 1, datos: {} })).toThrow(/versión más nueva/);
  });

  it('un backup ya actual pasa sin tocarse', () => {
    const json = { schemaVersion: SCHEMA_VERSION_ACTUAL, datos: { materias: [] } };
    expect(migrarBackup(json)).toBe(json);
  });
});

describe('migrarBackup — cadena v1 → v4', () => {
  it('agrega las colecciones que no existían y sube la versión', () => {
    const r = migrarBackup({ schemaVersion: 1, datos: { materias: [] } }) as {
      schemaVersion: number;
      datos: Record<string, unknown>;
    };
    expect(r.schemaVersion).toBe(SCHEMA_VERSION_ACTUAL);
    expect(r.datos).toMatchObject({
      presupuestos: [],
      rutinas: [],
      registrosEjercicio: [],
      registrosNutricion: [],
      fechasImportantes: [],
    });
  });

  it('no pisa los presupuestos que un backup v1 ya trajera (por las dudas)', () => {
    const r = migrarBackup({ schemaVersion: 1, datos: { presupuestos: [{ categoria: 'x', montoMensual: 1 }] } }) as {
      datos: { presupuestos: unknown[] };
    };
    expect(r.datos.presupuestos).toHaveLength(1);
  });

  it('no muta el objeto original', () => {
    const original = { schemaVersion: 2, datos: { materias: [] } };
    migrarBackup(original);
    expect(original).toEqual({ schemaVersion: 2, datos: { materias: [] } });
  });
});

describe('migración v3 → v4 de registros de ejercicio (camino JSON)', () => {
  const registroViejo = (extra: Record<string, unknown>) => ({
    id: 'r',
    fecha: '2026-09-01',
    nombreEjercicio: null,
    ejerciciosTriserie: null,
    duracionMin: null,
    distanciaKm: null,
    notas: null,
    ...extra,
  });
  const migrar = (registros: unknown[]) =>
    (migrarBackup({ schemaVersion: 3, datos: { registrosEjercicio: registros } }) as {
      datos: { registrosEjercicio: Record<string, unknown>[] };
    }).datos.registrosEjercicio;

  it('fuerza: series×repeticiones×peso se expande en N sets idénticos', () => {
    const [r] = migrar([registroViejo({ tipo: 'fuerza', nombreEjercicio: 'Banca', series: 4, repeticiones: 5, pesoKg: 100 })]);
    expect(r.seriesRealizadas).toEqual(Array(4).fill({ repeticiones: 5, pesoKg: 100 }));
    expect(r).not.toHaveProperty('series');
    expect(r).not.toHaveProperty('repeticiones');
    expect(r).not.toHaveProperty('pesoKg');
    expect(r.icono).toBeNull();
  });

  it('fuerza con 0 series (dato roto): igual deja al menos 1 set, sin perder el registro', () => {
    const [r] = migrar([registroViejo({ tipo: 'fuerza', series: 0, repeticiones: 8, pesoKg: 20 })]);
    expect(r.seriesRealizadas).toEqual([{ repeticiones: 8, pesoKg: 20 }]);
  });

  it('fuerza con campos faltantes o no numéricos: no explota, usa ceros', () => {
    const [r] = migrar([registroViejo({ tipo: 'fuerza', series: '3' })]);
    expect(r.seriesRealizadas).toEqual([{ repeticiones: 0, pesoKg: 0 }]);
  });

  it('cardio y triserie: seriesRealizadas queda en null', () => {
    const rs = migrar([registroViejo({ tipo: 'cardio', series: 0, repeticiones: 0, pesoKg: 0 }), registroViejo({ tipo: 'triserie_core' })]);
    expect(rs.map((r) => r.seriesRealizadas)).toEqual([null, null]);
  });

  it('un icono que ya existiera se conserva', () => {
    const [r] = migrar([registroViejo({ tipo: 'cardio', icono: 'Bike' })]);
    expect(r.icono).toBe('Bike');
  });
});

describe('importarBackupDesdeTexto', () => {
  it('rechaza texto que no es JSON', async () => {
    await expect(importarBackupDesdeTexto('{no es json')).rejects.toThrow('no es un JSON válido');
  });

  it('el demo del repo (schemaVersion 2) migra, valida e importa completo', async () => {
    expect(demo.schemaVersion).toBe(2); // si algún día se regenera el demo, este test pierde su gracia: avisar
    const backup = await importarBackupDesdeTexto(demoRaw);
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION_ACTUAL);
    expect(await db.materias.count()).toBe(demo.datos.materias.length);
    expect(await db.movimientos.count()).toBe(demo.datos.movimientos.length);
    expect(await db.eventosCompartidos.count()).toBe(demo.datos.eventosCompartidos.length);
    expect(await db.rutinas.count()).toBe(0); // no existían en v2 → colección vacía, no error
  });

  it('importar REEMPLAZA lo que había (no duplica ni mergea)', async () => {
    await importarBackupDesdeTexto(demoRaw);
    await importarBackupDesdeTexto(demoRaw);
    expect(await db.materias.count()).toBe(demo.datos.materias.length);
  });

  it('todo o nada: un archivo con UNA fila inválida no toca la base', async () => {
    await importarBackupDesdeTexto(demoRaw);
    const antes = await db.materias.count();
    const roto = structuredClone(demo);
    roto.datos.materias[roto.datos.materias.length - 1].estado = 'Inexistente'; // la última fila, la peor posición
    roto.datos.materias.push({ ...roto.datos.materias[0], id: 'otra' });

    await expect(importarBackupDesdeTexto(JSON.stringify(roto))).rejects.toThrow('formato esperado');

    expect(await db.materias.count()).toBe(antes);
    expect(await db.materias.get('materia-analisis-1')).toBeDefined();
  });

  it('un backup de versión futura se rechaza sin tocar la base', async () => {
    await importarBackupDesdeTexto(demoRaw);
    const futuro = { ...demo, schemaVersion: SCHEMA_VERSION_ACTUAL + 5 };
    await expect(importarBackupDesdeTexto(JSON.stringify(futuro))).rejects.toThrow('versión más nueva');
    expect(await db.materias.count()).toBe(demo.datos.materias.length);
  });

  it('rechaza un peso de parcial fuera de rango (validación de dominio, no solo de tipos)', async () => {
    const roto = structuredClone(demo);
    roto.datos.materias[0].pesoFinal = 1.5;
    await expect(importarBackupDesdeTexto(JSON.stringify(roto))).rejects.toThrow('formato esperado');
  });
});

describe('generarBackup', () => {
  it('con la base vacía: estructura completa, colecciones vacías y config por defecto', async () => {
    const b = await generarBackup();
    expect(b.app).toBe('organizador-local-first');
    expect(b.schemaVersion).toBe(SCHEMA_VERSION_ACTUAL);
    expect(Object.values(b.datos).every((v) => Array.isArray(v) && v.length === 0)).toBe(true);
    expect(b.config.tema).toBe('auto');
  });

  it('incluye una colección por cada tabla de datos (nadie se olvida de una tabla nueva)', async () => {
    const b = await generarBackup();
    const tablasDeDatos = db.tables.map((t) => t.name).filter((n) => n !== 'config');
    expect(Object.keys(b.datos).sort()).toEqual(tablasDeDatos.sort());
  });

  it('ida y vuelta: exportar → borrar todo → importar reproduce exactamente los mismos datos', async () => {
    await importarBackupDesdeTexto(demoRaw);
    await actualizarConfig({ tema: 'oscuro', paleta: 'oceano', escalaNotas: '0-100' });
    // Sumamos datos de las tablas que el demo v2 no trae.
    await db.fechasImportantes.add({
      id: 'f1', nombre: 'Parcial', icono: 'GraduationCap', tipoRecurrencia: 'unica', fechaUnica: '2026-11-15',
      diaAnual: null, mesAnual: null, diaMensual: null, diaMesesEspecificos: null, mesesEspecificos: null, notas: null,
    });
    await db.registrosEjercicio.add({
      id: 'e1', fecha: '2026-09-17', tipo: 'fuerza', icono: 'Dumbbell', nombreEjercicio: 'Banca',
      seriesRealizadas: [{ repeticiones: 10, pesoKg: 60 }, { repeticiones: 8, pesoKg: 65 }],
      ejerciciosTriserie: null, duracionMin: null, distanciaKm: null, notas: null,
    });

    const primero = await generarBackup();
    await reiniciarTodosLosDatos();
    await importarBackupDesdeTexto(JSON.stringify(primero));
    const segundo = await generarBackup();

    expect(segundo.datos).toEqual(primero.datos);
    expect(segundo.config).toEqual(primero.config);
    expect(segundo.config).toMatchObject({ tema: 'oscuro', paleta: 'oceano', escalaNotas: '0-100' });
  });
});
