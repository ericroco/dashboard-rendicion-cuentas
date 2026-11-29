-- DATOS SIMULADOS, solo para desarrollar el dashboard en local.
-- No son datos del CPCCS. Todo queda marcado:
--   es_simulado = true en la carga, instituciones, autoridades y hechos
--   nombres "simulado/a", territorios con código SIM-*, períodos "(simulado)"
-- Los territorios son los reales del INEC (ref.dpa); lo simulado son los sujetos
-- obligados y su cumplimiento. Los subtipos son los que nombró el CPCCS (ref.subtipo_sujeto).
-- Contexto: 2022-2025, 24 provincias, sus cantones y sus parroquias rurales.
-- Requiere db/dpa_2026.sql. Se quitan con: python -m db.ejecutar_sql db/borrar_datos_simulados.sql

begin;

do $$
declare
    v_carga      int;
    v_regla      int;
    v_codigo     int := 9000000;
    v_provincias int[];
    v_cantones   int[];
    v_capitales  int[];
    v_parroquias int[];
    v_lugares    int[];
    r            record;
begin
    if exists (select 1 from auditoria.etl_carga where es_simulado) then
        raise exception 'Ya hay datos simulados. Corre antes db/borrar_datos_simulados.sql';
    end if;
    if not exists (select 1 from ref.dpa) then
        raise exception 'Falta el catálogo del INEC. Corre antes db/dpa_2026.sql';
    end if;

    -- misma secuencia de azar en cada carga
    perform setseed(0.2026);

    insert into auditoria.etl_carga (ambiente, estado, version_etl, es_simulado, fin)
    values ('local', 'OK', 'simulado-2', true, now())
    returning carga_id into v_carga;

    select regla_id into v_regla from ref.regla_cumplimiento where version = 1;

    ----- períodos

    insert into dm.dim_periodo (periodo_key, anio, etiqueta, publicado)
    select anio, anio, anio || ' (simulado)', true
    from generate_series(2022, 2025) as anio
    on conflict do nothing;

    ----- territorios del INEC, sin las zonas en estudio (código 90 o cantón xx90)

    insert into dm.dim_territorio (codigo_origen, nivel, nombre, provincia_nombre, codigo_cartografia)
    select 'SIM-' || d.codigo, 'PROVINCIA', d.nombre, d.nombre, d.codigo
    from ref.dpa d
    where d.nivel = 'PROVINCIA' and d.codigo <> '90';

    update dm.dim_territorio set provincia_key = territorio_key
    where codigo_origen like 'SIM-%' and nivel = 'PROVINCIA';

    insert into dm.dim_territorio
        (codigo_origen, nivel, nombre, provincia_key, provincia_nombre, canton_nombre, codigo_cartografia)
    select 'SIM-' || d.codigo, 'CANTON', d.nombre, p.territorio_key, p.nombre, d.nombre, d.codigo
    from ref.dpa d
    join dm.dim_territorio p on p.codigo_origen = 'SIM-' || d.codigo_padre
    where d.nivel = 'CANTON' and right(d.codigo, 2) <> '90';

    update dm.dim_territorio set canton_key = territorio_key
    where codigo_origen like 'SIM-%' and nivel = 'CANTON';

    insert into dm.dim_territorio
        (codigo_origen, nivel, nombre, provincia_key, canton_key, provincia_nombre, canton_nombre,
         codigo_cartografia)
    select 'SIM-' || d.codigo, 'PARROQUIA', d.nombre, c.provincia_key, c.territorio_key,
           c.provincia_nombre, c.nombre, d.codigo
    from ref.dpa d
    join dm.dim_territorio c on c.codigo_origen = 'SIM-' || d.codigo_padre
    where d.nivel = 'PARROQUIA';

    select array_agg(territorio_key order by territorio_key) into v_provincias
    from dm.dim_territorio where codigo_origen like 'SIM-%' and nivel = 'PROVINCIA';
    select array_agg(territorio_key order by territorio_key) into v_cantones
    from dm.dim_territorio where codigo_origen like 'SIM-%' and nivel = 'CANTON';
    -- en la DPA el cantón xx01 es la capital de la provincia
    select array_agg(territorio_key order by territorio_key) into v_capitales
    from dm.dim_territorio
    where codigo_origen like 'SIM-%' and nivel = 'CANTON' and right(codigo_cartografia, 2) = '01';
    -- las parroquias xxxx50 son las cabeceras urbanas; el resto, rurales
    select array_agg(territorio_key order by territorio_key) into v_parroquias
    from dm.dim_territorio
    where codigo_origen like 'SIM-%' and nivel = 'PARROQUIA' and right(codigo_cartografia, 2) <> '50';

    ----- sujetos por subtipo
    -- ubicacion: CADA_* = uno por territorio; si no, "cantidad" sujetos en territorios al azar
    -- base: probabilidad de cumplir en 2022; mejora: cuánto sube cada año

    create temp table sim_subtipo (
        subtipo_cod varchar(30),
        ubicacion   text,
        cantidad    int,
        prefijo     text,
        base        numeric,
        mejora      numeric
    ) on commit drop;

    insert into sim_subtipo values
        ('FUNCION_EJECUTIVA',        'CAPITAL',              140, 'Entidad del Ejecutivo simulada',    0.84, 0.03),
        ('FUNCION_LEGISLATIVA',      'QUITO',                  4, 'Entidad legislativa simulada',      0.90, 0.02),
        ('FUNCION_JUDICIAL',         'CAPITAL',               30, 'Entidad judicial simulada',         0.86, 0.02),
        ('FUNCION_ELECTORAL',        'CAPITAL',               26, 'Entidad electoral simulada',        0.88, 0.02),
        ('FUNCION_TRANSPARENCIA',    'QUITO',                 12, 'Entidad de control simulada',       0.92, 0.01),
        ('GAD_PROVINCIAL',           'CADA_PROVINCIA',      null, 'GAD provincial simulado',           0.82, 0.03),
        ('GAD_MUNICIPAL',            'CADA_CANTON',         null, 'GAD municipal simulado',            0.74, 0.04),
        ('GAD_PARROQUIAL',           'CADA_PARROQUIA',      null, 'GAD parroquial simulado',           0.62, 0.05),
        ('MANCOMUNIDAD',             'CANTON',                20, 'Mancomunidad simulada',             0.55, 0.05),
        ('EMPRESA_PUBLICA',          'CANTON',                90, 'Empresa pública simulada',          0.68, 0.04),
        ('UNIVERSIDAD_PUBLICA',      'CAPITAL',               33, 'Universidad pública simulada',      0.88, 0.02),
        ('UNIVERSIDAD_COFINANCIADA', 'CAPITAL',               25, 'Universidad cofinanciada simulada', 0.85, 0.03),
        ('MEDIO_COMUNICACION',       'CANTON',                80, 'Medio de comunicación simulado',    0.50, 0.04),
        ('PREFECTO',                 'CADA_PROVINCIA',      null, 'Prefecto simulado',                 0.78, 0.03),
        ('ALCALDE',                  'CADA_CANTON',         null, 'Alcalde simulado',                  0.72, 0.04),
        ('CONCEJAL',                 'CANTON',               400, 'Concejal simulado',                 0.64, 0.04),
        ('VOCAL_PARROQUIAL',         'PARROQUIA',            300, 'Vocal parroquial simulado',         0.56, 0.05),
        ('ASAMBLEISTA',              'PROVINCIA',            137, 'Asambleísta simulado',              0.70, 0.03),
        ('CONSEJERO_CPCCS',          'QUITO',                  7, 'Consejero simulado del CPCCS',      0.90, 0.02);

    for r in
        select s.*, ss.clase_sujeto, ss.tipo_sujeto_cod, ss.nombre as subtipo_nombre
        from sim_subtipo s
        join ref.subtipo_sujeto ss using (subtipo_cod)
        order by ss.orden
    loop
        v_lugares := case r.ubicacion
            when 'CADA_PROVINCIA' then v_provincias
            when 'CADA_CANTON' then v_cantones
            when 'CADA_PARROQUIA' then v_parroquias
            when 'PROVINCIA' then (select array_agg(v_provincias[1 + floor(random() * cardinality(v_provincias))::int])
                                   from generate_series(1, r.cantidad))
            when 'CANTON' then (select array_agg(v_cantones[1 + floor(random() * cardinality(v_cantones))::int])
                                from generate_series(1, r.cantidad))
            when 'CAPITAL' then (select array_agg(v_capitales[1 + floor(random() * cardinality(v_capitales))::int])
                                 from generate_series(1, r.cantidad))
            when 'PARROQUIA' then (select array_agg(v_parroquias[1 + floor(random() * cardinality(v_parroquias))::int])
                                   from generate_series(1, r.cantidad))
            when 'QUITO' then (select array_agg(t.territorio_key)
                               from generate_series(1, r.cantidad), dm.dim_territorio t
                               where t.codigo_origen = 'SIM-1701')
        end;

        if r.clase_sujeto = 'INSTITUCION' then
            insert into dm.dim_institucion
                (inst_cod, inst_nom, territorio_key, tipo_sujeto_key, carga_id, es_simulado)
            select v_codigo + l.n, r.prefijo || ' ' || lpad(l.n::text, 3, '0'), l.lugar,
                   d.tipo_sujeto_key, v_carga, true
            from unnest(v_lugares) with ordinality as l(lugar, n)
            join dm.dim_tipo_sujeto d on d.tipo_sujeto_cod = r.tipo_sujeto_cod;

            insert into dm.dim_sujeto_obligado
                (clase_sujeto, institucion_key, nombre_mostrar, tipo_sujeto_key, subtipo_cod, territorio_key)
            select 'INSTITUCION', i.institucion_key, i.inst_nom, i.tipo_sujeto_key, r.subtipo_cod,
                   i.territorio_key
            from dm.dim_institucion i
            where i.es_simulado and i.inst_cod > v_codigo and i.inst_cod <= v_codigo + cardinality(v_lugares);
        else
            insert into dm.dim_autoridad
                (aut_codigo, nombre_publico, dignidad, territorio_key, tipo_sujeto_key, carga_id, es_simulado)
            select v_codigo + l.n, r.prefijo || ' ' || lpad(l.n::text, 3, '0'), r.subtipo_nombre,
                   l.lugar, d.tipo_sujeto_key, v_carga, true
            from unnest(v_lugares) with ordinality as l(lugar, n)
            join dm.dim_tipo_sujeto d on d.tipo_sujeto_cod = r.tipo_sujeto_cod;

            insert into dm.dim_sujeto_obligado
                (clase_sujeto, autoridad_key, nombre_mostrar, tipo_sujeto_key, subtipo_cod, territorio_key)
            select 'AUTORIDAD', a.autoridad_key, a.nombre_publico, a.tipo_sujeto_key, r.subtipo_cod,
                   a.territorio_key
            from dm.dim_autoridad a
            where a.es_simulado and a.aut_codigo > v_codigo and a.aut_codigo <= v_codigo + cardinality(v_lugares);
        end if;

        v_codigo := v_codigo + cardinality(v_lugares);
    end loop;

    ----- cumplimiento por sujeto y año
    -- cada provincia sube o baja un poco para que el mapa muestre diferencias;
    -- parte de 2025 sigue sin determinar

    create temp table sim_efecto on commit drop as
    select territorio_key as provincia_key, (random() - 0.5) * 0.24 as efecto
    from dm.dim_territorio
    where codigo_origen like 'SIM-%' and nivel = 'PROVINCIA';

    with azar as materialized (
        select s.sujeto_key,
               p.periodo_key,
               p.anio,
               s.tipo_sujeto_key,
               s.territorio_key,
               least(0.98, greatest(0.05,
                   ss.base + ss.mejora * (p.anio - 2022) + coalesce(e.efecto, 0))) as prob,
               random() as azar_informe,
               random() as azar_estado
        from dm.dim_sujeto_obligado s
        join sim_subtipo ss on ss.subtipo_cod = s.subtipo_cod
        join dm.dim_territorio t on t.territorio_key = s.territorio_key
        left join sim_efecto e on e.provincia_key = t.provincia_key
        join dm.dim_periodo p on p.anio between 2022 and 2025
        left join dm.dim_institucion i on i.institucion_key = s.institucion_key
        left join dm.dim_autoridad a on a.autoridad_key = s.autoridad_key
        where coalesce(i.es_simulado, a.es_simulado)
    )
    insert into dm.fact_cumplimiento
        (sujeto_key, periodo_key, tipo_sujeto_key, territorio_key, origen_tabla,
         tiene_informe, estado_cumplimiento, regla_id, carga_id, es_simulado)
    select sujeto_key,
           periodo_key,
           tipo_sujeto_key,
           territorio_key,
           'simulado',
           azar_informe < prob,
           case
               when anio = 2025 and azar_estado < 0.06 then null
               when azar_informe < prob and azar_estado < 0.96 then 'CUMPLIDO'
               else 'INCUMPLIDO'
           end,
           v_regla,
           v_carga,
           true
    from azar;
end;
$$;

refresh materialized view dm.agg_cumplimiento_periodo;

commit;
