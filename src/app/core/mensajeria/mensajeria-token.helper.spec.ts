import { reemplazarVariablesHtmlPreview, sanitizarHtmlPreview } from './mensajeria-token.helper';

describe('sanitizarHtmlPreview', () => {
  it('preserves safe TipTap formatting, inline colors, alignment and blob images', () => {
    const html =
      '<p style="text-align: center; color: rgb(90, 14, 36);">Hola <strong>{{nombre_empleado}}</strong></p>' +
      '<img src="blob:http://localhost:4200/img-1" data-align="center" width="320">' +
      '<a href="https://utn.edu.mx" target="_blank">Sitio</a>';

    const out = reemplazarVariablesHtmlPreview(html, { nombre_empleado: 'Ana' } as never);

    expect(out).toContain('text-align: center');
    expect(out).toContain('color: rgb(90, 14, 36)');
    expect(out).toContain('src="blob:http://localhost:4200/img-1"');
    expect(out).toContain('data-align="center"');
    expect(out).toContain('rel="noopener noreferrer"');
  });

  it('strips scripts, event handlers, dangerous tags and javascript URLs', () => {
    const dirty =
      '<p onclick="alert(1)">Texto</p>' +
      '<script>alert(1)</script>' +
      '<iframe src="https://evil.test"></iframe>' +
      '<img src="javascript:alert(1)" onerror="alert(2)">' +
      '<a href="javascript:void(0)" style="background-color: url(javascript:alert(1)); color: red;">Link</a>';

    const clean = sanitizarHtmlPreview(dirty);

    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>Texto</p>');
    expect(clean).toContain('color: red');
  });
});
