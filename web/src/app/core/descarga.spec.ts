import { guardar_archivo, nombre_descarga } from './descarga';

describe('nombre_descarga', () => {
  it('arma el nombre con los filtros', () => {
    expect(nombre_descarga('csv', { anio: 2025, tipo_sujeto: 'GAD' })).toBe(
      'cumplimiento_2025_gad.csv',
    );
    expect(nombre_descarga('xlsx', { anio: null, tipo_sujeto: null })).toBe(
      'cumplimiento_todos-los-anios_todos-los-tipos.xlsx',
    );
  });
});

describe('guardar_archivo', () => {
  const crear_original = URL.createObjectURL;
  const revocar_original = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = crear_original;
    URL.revokeObjectURL = revocar_original;
    vi.restoreAllMocks();
  });

  it('descarga el archivo con su nombre y libera la URL', () => {
    URL.createObjectURL = vi.fn(() => 'blob:prueba');
    URL.revokeObjectURL = vi.fn();
    let enlace: HTMLAnchorElement | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      enlace = this;
    });

    guardar_archivo(new Blob(['x']), 'cumplimiento.csv');

    expect(enlace?.download).toBe('cumplimiento.csv');
    expect(enlace?.href).toBe('blob:prueba');
    expect(enlace?.isConnected).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prueba');
  });
});
