import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { reiniciarTodosLosDatos } from '../../db/reiniciar';
import { ENCABEZADOS_CSV, exportarMateriasComoCsv, importarMateriasDesdeCsv } from './csv';

beforeEach(async () => {
  await reiniciarTodosLosDatos();
});

const ENC = ENCABEZADOS_CSV.join(';');
const csv = (...filas: string[]) => [ENC, ...filas].join('\n');

describe('importarMateriasDesdeCsv', () => {
  it('importa filas válidas con formato argentino (coma decimal, ; como separador)', async () => {
    const n = await importarMateriasDesdeCsv(csv('Álgebra;1;6;96;8,5;Aprobado;0,4', 'Física;1;4,5;72;;Cursando;'), '1-10');
    expect(n).toBe(2);
    const [algebra, fisica] = (await db.materias.toArray()).sort((a, b) => a.nombre.localeCompare(b.nombre));
    expect(algebra).toMatchObject({ nombre: 'Álgebra', nota: 8.5, pesoFinal: 0.4, estado: 'Aprobado' });
    expect(algebra.cargaHoraria).toEqual({ semanal: 6, total: 96 });
    expect(fisica).toMatchObject({ nota: null, pesoFinal: 1 }); // nota vacía → null, peso vacío → 1
    expect(fisica.cargaHoraria.semanal).toBe(4.5);
  });

  it('acepta saltos de línea de Windows (CRLF) y líneas vacías al final', async () => {
    const n = await importarMateriasDesdeCsv(`${ENC}\r\nÁlgebra;1;6;96;7;Cursando;0,5\r\n\r\n`, '1-10');
    expect(n).toBe(1);
  });

  it('todo o nada: una fila inválida al final rechaza el archivo y no escribe ninguna', async () => {
    await expect(
      importarMateriasDesdeCsv(csv('Ok 1;1;6;96;7;Cursando;1', 'Ok 2;1;6;96;7;Cursando;1', 'Mala;1;6;96;7;Estado raro;1'), '1-10'),
    ).rejects.toThrow('Fila 4');
    expect(await db.materias.count()).toBe(0);
  });

  it('informa el número de fila contando el encabezado como fila 1', async () => {
    await expect(importarMateriasDesdeCsv(csv('Mala;1;6;96;7;Nada;1'), '1-10')).rejects.toThrow('Fila 2');
  });

  it('valida la nota contra la escala configurada', async () => {
    const fila = csv('X;1;6;96;85;Aprobado;1');
    await expect(importarMateriasDesdeCsv(fila, '1-10')).rejects.toThrow('entre 0 y 10');
    await expect(importarMateriasDesdeCsv(fila, '0-100')).resolves.toBe(1);
  });

  it('rechaza peso final fuera de 0..1', async () => {
    await expect(importarMateriasDesdeCsv(csv('X;1;6;96;7;Cursando;1,5'), '1-10')).rejects.toThrow('entre 0 y 1');
  });

  it('rechaza números ilegibles diciendo cuál', async () => {
    await expect(importarMateriasDesdeCsv(csv('X;uno;6;96;7;Cursando;1'), '1-10')).rejects.toThrow('"uno" no es un número válido');
  });

  it('rechaza un nombre de materia vacío', async () => {
    await expect(importarMateriasDesdeCsv(csv('   ;1;6;96;7;Cursando;1'), '1-10')).rejects.toThrow('Materia');
  });

  it('rechaza un CSV al que le faltan columnas', async () => {
    await expect(importarMateriasDesdeCsv('Materia;Año\nX;1', '1-10')).rejects.toThrow();
    expect(await db.materias.count()).toBe(0);
  });

  it('un archivo con solo encabezado importa 0 materias (no es un error)', async () => {
    await expect(importarMateriasDesdeCsv(ENC, '1-10')).resolves.toBe(0);
  });
});

describe('exportarMateriasComoCsv', () => {
  it('usa ; y coma decimal, con el encabezado esperado', async () => {
    await importarMateriasDesdeCsv(csv('Álgebra;1;6,5;96;8,5;Aprobado;0,4'), '1-10');
    const salida = exportarMateriasComoCsv(await db.materias.toArray());
    expect(salida.split(/\r?\n/)[0]).toBe(ENC);
    expect(salida).toContain('Álgebra;1;6,5;96;8,5;Aprobado;0,4');
  });

  it('ida y vuelta: exportar e importar de nuevo da las mismas materias', async () => {
    await importarMateriasDesdeCsv(
      csv('A;1;6;96;8,5;Aprobado;0,4', 'B;2;4,5;72;;Cursando;1', '"Con; punto y coma";3;3;48;5;Regular;0,3'),
      '1-10',
    );
    const originales = await db.materias.toArray();
    const texto = exportarMateriasComoCsv(originales);

    await reiniciarTodosLosDatos();
    await importarMateriasDesdeCsv(texto, '1-10');
    const vueltas = await db.materias.toArray();

    const sinMeta = (ms: typeof originales) =>
      ms.map(({ id: _id, creadoEn: _c, actualizadoEn: _a, ...resto }) => resto).sort((a, b) => a.nombre.localeCompare(b.nombre));
    expect(sinMeta(vueltas)).toEqual(sinMeta(originales));
  });
});
