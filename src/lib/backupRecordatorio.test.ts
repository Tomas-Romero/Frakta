import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { necesitaRecordatorioBackup, registrarBackupExportado } from './backupRecordatorio';

// Node no tiene localStorage: un Map alcanza para probar la lógica de fechas.
function stubLocalStorage(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  });
  return datos;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-09-30T12:00:00-03:00'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('recordatorio de backup', () => {
  it('nunca exportó nada: hay que recordarlo', () => {
    stubLocalStorage();
    expect(necesitaRecordatorioBackup()).toBe(true);
  });

  it('recién exportado: no molesta', () => {
    stubLocalStorage();
    registrarBackupExportado();
    expect(necesitaRecordatorioBackup()).toBe(false);
  });

  it('13 días atrás: todavía no; 14 días atrás: sí (límite inclusivo)', () => {
    stubLocalStorage({ 'frakta-ultimo-backup': '2026-09-17T12:00:00-03:00' });
    expect(necesitaRecordatorioBackup()).toBe(false);
    vi.setSystemTime(new Date('2026-10-01T12:00:00-03:00'));
    expect(necesitaRecordatorioBackup()).toBe(true);
  });

  it('si localStorage tira error (navegación privada), no rompe y no molesta', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    });
    expect(necesitaRecordatorioBackup()).toBe(false);
    expect(() => registrarBackupExportado()).not.toThrow();
  });
});
