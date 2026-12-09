import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { permisoGuard } from './core/auth/permiso.guard';
import { ESTATUS_INICIAL, TITULO_ESTATUS } from './core/empleados/estatus-ui';
import { AppShell } from './layout/app-shell/app-shell.component';

/** Visual token & UI kit routes exposed strictly in non-production builds. */
const devRoutes: Routes = !environment.produccion
  ? [
      {
        path: 'tokens',
        data: { breadcrumb: 'Tokens' },
        loadComponent: () =>
          import('./features/dev/token-preview/token-preview.component').then(
            (m) => m.TokenPreview,
          ),
      },
      {
        path: 'ui',
        data: { breadcrumb: 'UI kit' },
        loadComponent: () => import('./features/dev/ui-kit/ui-kit.component').then((m) => m.UiKit),
      },
    ]
  : [];

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login-page/login-page.component').then((m) => m.LoginPage),
  },
  {
    path: 'verificar/:token',
    data: { breadcrumb: 'Validación y Formato Único' },
    loadComponent: () =>
      import('./features/verificar-qr/verificar-qr-page.component').then(
        (m) => m.VerificarQrPage,
      ),
  },
  {
    path: '',
    component: AppShell,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Panel general',
          permisos: ['dashboard.ver'],
          permisoRedirect: '/bienvenida',
        },
        loadComponent: () =>
          import('./features/dashboard/dashboard-page.component').then((m) => m.DashboardPage),
      },
      {
        path: 'bienvenida',
        data: { breadcrumb: 'Bienvenida' },
        loadComponent: () =>
          import('./features/bienvenida/bienvenida-page.component').then(
            (m) => m.BienvenidaPage,
          ),
      },
      {
        path: 'manual',
        data: { breadcrumb: 'Manual del sistema' },
        loadComponent: () =>
          import('./features/manual/manual-page.component').then((m) => m.ManualPage),
      },
      // Legacy post-login landing routes returned by older backend module maps.
      { path: 'admin', pathMatch: 'full', redirectTo: '' },
      { path: 'solicitudes', pathMatch: 'full', redirectTo: '' },
      { path: 'circulares', pathMatch: 'full', redirectTo: '' },
      {
        path: 'empleados',
        canActivate: [permisoGuard],
        // The listing is the whole branch: every status lives in one screen with
        // its tabs, so there is no index above it and no `/baja` beside it. The
        // last step of the trail follows the pressed tab.
        data: {
          breadcrumb: TITULO_ESTATUS[ESTATUS_INICIAL],
          breadcrumbByEstatus: TITULO_ESTATUS,
          permisos: ['empleados.ver'],
        },
        loadComponent: () =>
          import('./features/empleados/empleados-page.component').then((m) => m.EmpleadosPage),
      },
      // Old addresses of the branch. The index, the roster and the baja listing
      // were three screens; now they are one, and a bookmark or a link from a
      // document lands on it instead of a 404. `redirectTo` keeps the query, so
      // `?estatus=licencia` still opens that tab.
      { path: 'empleados/activos', pathMatch: 'full', redirectTo: 'empleados' },
      { path: 'empleados/baja', pathMatch: 'full', redirectTo: 'empleados' },
      { path: 'empleados/alta', pathMatch: 'full', redirectTo: 'empleados' },
      { path: 'empleados/:id/editar', pathMatch: 'full', redirectTo: 'empleados' },
      {
        path: 'semaforo-documentos',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Semáforo de Completitud',
          permisos: ['empleados.ver_semaforo'],
        },
        loadComponent: () =>
          import('./features/semaforo/semaforo-page.component').then((m) => m.SemaforoPage),
      },
      {
        path: 'mensajeria',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Correos masivos',
          permisos: ['comunicados.crear', 'comunicados.ver'],
        },
        loadComponent: () =>
          import('./features/mensajeria/mensajeria-page.component').then(
            (m) => m.MensajeriaPage,
          ),
      },
      {
        path: 'mensajeria/autorizaciones',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Autorizaciones',
          permisos: ['comunicados.autorizar', 'comunicados.enviar'],
        },
        loadComponent: () =>
          import('./features/mensajeria/autorizaciones-page/autorizaciones-page.component').then(
            (m) => m.AutorizacionesPage,
          ),
      },
      {
        path: 'mensajeria/borradores',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Borradores',
          permisos: ['comunicados.crear', 'comunicados.ver'],
        },
        loadComponent: () =>
          import('./features/mensajeria/borradores-page/borradores-page.component').then(
            (m) => m.BorradoresPage,
          ),
      },
      {
        path: 'mensajeria/historial',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Historial de envíos',
          permisos: ['comunicados.ver'],
        },
        loadComponent: () =>
          import('./features/mensajeria/historial-page/historial-page.component').then(
            (m) => m.HistorialEnviosPage,
          ),
      },
      {
        path: 'admin/catalogos',
        canActivate: [permisoGuard],
        // One flat route instead of an `admin` branch with its own breadcrumb:
        // the trail the product asked for is a single step, `Catálogos`.
        data: {
          breadcrumb: 'Catálogos',
          permisos: ['catalogos.ver'],
        },
        loadComponent: () =>
          import('./features/admin/catalogos/catalogos-page.component').then(
            (m) => m.CatalogosPage,
          ),
      },
      { path: 'admin/reglas', pathMatch: 'full', redirectTo: 'admin/reglas-rit' },
      {
        path: 'admin/reglas-rit',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Reglas RIT',
          permisos: ['reglas.ver'],
        },
        loadComponent: () =>
          import('./features/reglas-config/reglas-rit-page.component').then(
            (m) => m.ReglasRitPage,
          ),
      },
      {
        path: 'admin/reglas-dias-economicos',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Parámetros Días Económicos',
          permisos: ['reglas.ver'],
        },
        loadComponent: () =>
          import('./features/reglas-config/reglas-dias-page.component').then(
            (m) => m.ReglasDiasPage,
          ),
      },
      {
        path: 'operacion/justificaciones',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Bandeja de Justificaciones',
          permisos: ['justificaciones.ver'],
        },
        loadComponent: () =>
          import('./features/operacion/justificaciones/rh-justificaciones-page.component').then(
            (m) => m.RhJustificacionesPage,
          ),
      },
      {
        path: 'operacion/dias-economicos',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Días Económicos',
          permisos: ['dias_economicos.ver'],
        },
        loadComponent: () =>
          import('./features/operacion/dias-economicos/rh-dias-economicos-page.component').then(
            (m) => m.RhDiasEconomicosPage,
          ),
      },
      {
        path: 'admin/usuarios',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Usuarios y roles',
          permisos: ['usuarios.ver', 'roles.gestionar'],
          rolesFallback: ['SUPER_ADMIN', 'SISTEMAS'],
        },
        loadComponent: () =>
          import('./features/admin/usuarios/usuarios-page.component').then(
            (m) => m.UsuariosPage,
          ),
      },
      {
        path: 'bitacora',
        canActivate: [permisoGuard],
        data: {
          breadcrumb: 'Bitácora',
          permisos: ['bitacora.consultar'],
          rolesFallback: ['SUPER_ADMIN', 'SISTEMAS'],
        },
        loadComponent: () =>
          import('./features/bitacora/bitacora-page.component').then((m) => m.BitacoraPage),
      },
      {
        path: 'ajustes',
        data: { breadcrumb: 'Ajustes' },
        loadComponent: () =>
          import('./features/ajustes/ajustes-page.component').then((m) => m.AjustesPage),
      },
      ...devRoutes,
    ],
  },
  {
    path: '403',
    data: { code: '403', breadcrumb: 'Acceso restringido' },
    loadComponent: () =>
      import('./features/errors/error-page.component').then((m) => m.ErrorPage),
  },
  {
    path: '404',
    data: { code: '404', breadcrumb: 'Página no encontrada' },
    loadComponent: () =>
      import('./features/errors/error-page.component').then((m) => m.ErrorPage),
  },
  {
    path: '500',
    data: { code: '500', breadcrumb: 'Error interno' },
    loadComponent: () =>
      import('./features/errors/error-page.component').then((m) => m.ErrorPage),
  },
  {
    path: '**',
    data: { code: '404', breadcrumb: 'Página no encontrada' },
    loadComponent: () =>
      import('./features/errors/error-page.component').then((m) => m.ErrorPage),
  },
];
