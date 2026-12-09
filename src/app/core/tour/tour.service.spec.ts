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
});
