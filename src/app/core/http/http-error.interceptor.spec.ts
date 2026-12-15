import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  REDIRECT_ON_FORBIDDEN,
  REDIRECT_ON_SERVER_ERROR,
  httpErrorInterceptor,
} from './http-error.interceptor';

class RouterStub {
  readonly navigations: unknown[][] = [];

  navigate(commands: unknown[]): Promise<boolean> {
    this.navigations.push(commands);
    return Promise.resolve(true);
  }
}

describe('httpErrorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: RouterStub;

  beforeEach(() => {
    router = new RouterStub();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        provideHttpClient(withInterceptors([httpErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('does not redirect on 403 or 500 by default so inline handlers remain intact', () => {
    http.get('/api/test').subscribe({ error: () => undefined });
    httpMock.expectOne('/api/test').flush({}, { status: 500, statusText: 'Server Error' });
    expect(router.navigations).toEqual([]);
  });

  it('navigates to /403 when REDIRECT_ON_FORBIDDEN is enabled', () => {
    const context = new HttpContext().set(REDIRECT_ON_FORBIDDEN, true);
    http.get('/api/admin', { context }).subscribe({ error: () => undefined });
    httpMock.expectOne('/api/admin').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(router.navigations).toEqual([['/403']]);
  });

  it('navigates to /500 when REDIRECT_ON_SERVER_ERROR is enabled', () => {
    const context = new HttpContext().set(REDIRECT_ON_SERVER_ERROR, true);
    http.get('/api/dashboard', { context }).subscribe({ error: () => undefined });
    httpMock.expectOne('/api/dashboard').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(router.navigations).toEqual([['/500']]);
  });
});
