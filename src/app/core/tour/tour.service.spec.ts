import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TourService } from './tour.service';

describe('TourService', () => {
  let service: TourService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    service = TestBed.inject(TourService);
  });

  afterEach(() => {
    service.detener();
    document.body.innerHTML = '';
  });

  it('navega a la ruta con el query param tour', () => {
    const router = TestBed.inject(Router);
    const spy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    service.navegarEIniciar('/', 'dashboard');
    expect(spy).toHaveBeenCalledWith(['/'], { queryParams: { tour: 'dashboard' } });
  });

  it('devuelve false si los elementos del tour no están montados en el DOM', () => {
    expect(service.iniciar('dashboard')).toBe(false);
  });

  it('inicia driver.js cuando los elementos objetivo existen en el DOM', () => {
    const kpis = document.createElement('div');
    kpis.setAttribute('data-tour', 'dashboard-kpis');
    const tabs = document.createElement('div');
    tabs.setAttribute('data-tour', 'dashboard-tabs');
    document.body.append(kpis, tabs);

    expect(service.iniciar('dashboard')).toBe(true);
    expect(document.querySelector('.driver-popover')).not.toBeNull();
  });

  it('inicia el tour de empleados-alta y cambia de pestaña al avanzar pasos', () => {
    vi.useFakeTimers();
    const tabs = document.createElement('div');
    tabs.setAttribute('data-tour', 'alta-tabs');
    const ident = document.createElement('fieldset');
    ident.setAttribute('data-tour', 'alta-identificacion');
    document.body.append(tabs, ident);

    const cambiarTab = vi.fn();
    expect(service.iniciar('empleados-alta', { cambiarTab })).toBe(true);
    vi.advanceTimersByTime(50);

    expect(cambiarTab).toHaveBeenCalledWith('identificacion');
    expect(document.querySelector('.driver-popover')).not.toBeNull();
    vi.useRealTimers();
  });

  it('inicia el tour de empleados-ficha cambiando a la pestaña ficha', () => {
    vi.useFakeTimers();
    const tabs = document.createElement('div');
    tabs.setAttribute('data-tour', 'ficha-tabs');
    const contenido = document.createElement('div');
    contenido.setAttribute('data-tour', 'ficha-contenido');
    document.body.append(tabs, contenido);

    const cambiarTab = vi.fn();
    expect(service.iniciar('empleados-ficha', { cambiarTab })).toBe(true);
    vi.advanceTimersByTime(50);

    expect(cambiarTab).toHaveBeenCalledWith('ficha');
    expect(document.querySelector('.driver-popover')).not.toBeNull();
    vi.useRealTimers();
  });
});
