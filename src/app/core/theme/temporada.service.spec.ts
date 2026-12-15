import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TemporadaService, temporadaParaFecha } from './temporada.service';

describe('TemporadaService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-season');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-season');
  });

  it('detecta las temporadas por rango de fechas', () => {
    expect(temporadaParaFecha(new Date(2026, 8, 12))).toBe('sep');
    expect(temporadaParaFecha(new Date(2026, 8, 20))).toBe('none');
    expect(temporadaParaFecha(new Date(2026, 9, 29))).toBe('nov');
    expect(temporadaParaFecha(new Date(2026, 10, 2))).toBe('nov');
    expect(temporadaParaFecha(new Date(2026, 11, 9))).toBe('dic');
  });

  it('sincroniza data-season y permite apagar la decoración', () => {
    const service = TestBed.inject(TemporadaService);
    service.setFechaActualParaPruebas(new Date(2026, 11, 9));
    TestBed.flushEffects();

    expect(service.temporadaEfectiva()).toBe('dic');
    expect(document.documentElement.getAttribute('data-season')).toBe('dic');
    expect(service.diasRestantes()).toBe(15);

    service.setDecoracionActiva(false);
    TestBed.flushEffects();
    expect(service.temporadaEfectiva()).toBe('none');
    expect(document.documentElement.getAttribute('data-season')).toBe('none');
    expect(localStorage.getItem('utn-rh.season-deco')).toBe('0');
  });

  it('prioriza cumpleaños sobre la temporada cuando está activa la decoración', () => {
    const service = TestBed.inject(TemporadaService);
    service.setPreviewTemporada('sep');
    service.setCumpleanosPreview(true);
    TestBed.flushEffects();

    expect(service.temporadaEfectiva()).toBe('bday');
    expect(document.documentElement.getAttribute('data-season')).toBe('bday');
    expect(service.selloActivo().matasellos).toBe('FELIZ CUMPLEAÑOS');
  });

  it('oculta toda decoración si el interruptor global está desactivado', () => {
    const service = TestBed.inject(TemporadaService);
    service.setPreviewTemporada('dic');
    service.setCumpleanosPreview(true);
    service.setDecoracionGlobalParaPruebas(false);
    TestBed.flushEffects();

    expect(service.temporadaEfectiva()).toBe('none');
    expect(service.decoracionVisible()).toBe(false);
    expect(document.documentElement.getAttribute('data-season')).toBe('none');
  });

  it('mantiene el sello normal en diciembre antes del 24 y activa el sello navideño en Nochebuena/Navidad', () => {
    const service = TestBed.inject(TemporadaService);
    service.setFechaActualParaPruebas(new Date(2026, 11, 9));
    expect(service.selloEspecialActivo()).toBe(false);
    expect(service.selloActivo().matasellos).toBe('ENVIADO');

    service.setFechaActualParaPruebas(new Date(2026, 11, 24));
    expect(service.selloEspecialActivo()).toBe(true);
    expect(service.selloActivo().matasellos).toBe('FELIZ NAVIDAD');
  });
});
