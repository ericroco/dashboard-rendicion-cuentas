-- DATOS SIMULADOS, solo para desarrollar el dashboard en local.
-- No son datos del CPCCS. Todo queda marcado:
--   es_simulado = true en la carga, instituciones, autoridades y hechos
--   nombres "simulado/a", territorios con código SIM-*, períodos "(simulado)"
-- Contexto: 2022-2025, 6 provincias, 450 instituciones y 60 autoridades.
-- Se quitan con: python -m db.ejecutar_sql db/borrar_datos_simulados.sql

begin;

do $$
declare
    v_carga    int;
    v_cantones int[];
begin
    if exists (select 1 from auditoria.etl_carga where es_simulado) then
        raise exception 'Ya hay datos simulados. Corre antes db/borrar_datos_simulados.sql';
    end if;

    -- misma secuencia de azar en cada carga
    perform setseed(0.2026);

    insert into auditoria.etl_carga (ambiente, estado, version_etl, es_simulado, fin)
    values ('local', 'OK', 'simulado-1', true, now())
    returning carga_id into v_carga;

    ----- períodos

    insert into dm.dim_periodo (periodo_key, anio, etiqueta, publicado)
    select anio, anio, anio || ' (simulado)', true
    from generate_series(2022, 2025) as anio
    on conflict do nothing;

    ----- territorios: 6 provincias con 3 a 5 cantones cada una

    -- codigo_cartografia ubica cada territorio simulado en una provincia o cantón real
    -- (códigos INEC 01 a 06) solo para poder dibujarlo; los valores siguen siendo simulados
    insert into dm.dim_territorio
        (codigo_origen, nivel, nombre, provincia_nombre, codigo_cartografia)
    select 'SIM-P' || lpad(p::text, 2, '0'),
           'PROVINCIA',
           'Provincia simulada ' || lpad(p::text, 2, '0'),
           'Provincia simulada ' || lpad(p::text, 2, '0'),
           lpad(p::text, 2, '0')
    from generate_series(1, 6) as p;

    update dm.dim_territorio set provincia_key = territorio_key
    where codigo_origen like 'SIM-P%' and nivel = 'PROVINCIA';

    insert into dm.dim_territorio
        (codigo_origen, nivel, nombre, provincia_key, provincia_nombre, canton_nombre,
         codigo_cartografia)
    select prov.codigo_origen || '-C' || c,
           'CANTON',
           'Cantón simulado ' || right(prov.codigo_origen, 2) || '-' || c,
           prov.territorio_key,
           prov.nombre,
           'Cantón simulado ' || right(prov.codigo_origen, 2) || '-' || c,
           prov.codigo_cartografia || lpad(c::text, 2, '0')
    from dm.dim_territorio prov
    cross join lateral generate_series(1, 3 + right(prov.codigo_origen, 2)::int % 3) as c
    where prov.codigo_origen like 'SIM-P%' and prov.nivel = 'PROVINCIA';

    update dm.dim_territorio set canton_key = territorio_key
    where codigo_origen like 'SIM-P%' and nivel = 'CANTON';

    select array_agg(territorio_key order by territorio_key) into v_cantones
    from dm.dim_territorio
    where codigo_origen like 'SIM-P%' and nivel = 'CANTON';

    ----- instituciones por tipo de sujeto
    -- base: probabilidad de cumplir en 2022; mejora: cuánto sube cada año

    create temp table sim_tipo (
        tipo_sujeto_cod varchar(20),
        cantidad        int,
        prefijo         text,
        base            numeric,
        mejora          numeric
    ) on commit drop;

    insert into sim_tipo values
        ('GAD',                240, 'GAD simulado',         0.70, 0.05),
        ('FUNCION_ESTADO',     150, 'Entidad simulada',     0.84, 0.03),
        ('EDUCACION_SUPERIOR',  40, 'Universidad simulada', 0.88, 0.02),
        ('SIN_CLASIFICAR',      20, 'Sujeto simulado',      0.60, 0.04);

    insert into dm.dim_institucion
        (inst_cod, inst_nom, territorio_key, tipo_sujeto_key, carga_id, es_simulado)
    select 9000000 + row_number() over (order by t.tipo_sujeto_cod, n),
           t.prefijo || ' ' || lpad(n::text, 3, '0'),
           v_cantones[1 + floor(random() * cardinality(v_cantones))::int],
           d.tipo_sujeto_key,
           v_carga,
           true
    from sim_tipo t
    join dm.dim_tipo_sujeto d on d.tipo_sujeto_cod = t.tipo_sujeto_cod
    cross join lateral generate_series(1, t.cantidad) as n;

    insert into dm.dim_sujeto_obligado
        (clase_sujeto, institucion_key, nombre_mostrar, tipo_sujeto_key, territorio_key)
    select 'INSTITUCION', institucion_key, inst_nom, tipo_sujeto_key, territorio_key
    from dm.dim_institucion
    where es_simulado;

    ----- autoridades de GAD

    insert into dm.dim_autoridad
        (aut_codigo, nombre_publico, dignidad, territorio_key, tipo_sujeto_key, carga_id, es_simulado)
    select 9000000 + n,
           'Autoridad simulada ' || lpad(n::text, 3, '0'),
           'Dignidad simulada',
           v_cantones[1 + floor(random() * cardinality(v_cantones))::int],
           (select tipo_sujeto_key from dm.dim_tipo_sujeto where tipo_sujeto_cod = 'GAD'),
           v_carga,
           true
    from generate_series(1, 60) as n;

    insert into dm.dim_sujeto_obligado
        (clase_sujeto, autoridad_key, nombre_mostrar, tipo_sujeto_key, territorio_key)
    select 'AUTORIDAD', autoridad_key, nombre_publico, tipo_sujeto_key, territorio_key
    from dm.dim_autoridad
    where es_simulado;

    ----- cumplimiento por sujeto y año
    -- las autoridades cumplen algo menos; parte de 2025 sigue sin determinar

    with azar as materialized (
        select s.sujeto_key,
               p.periodo_key,
               p.anio,
               s.tipo_sujeto_key,
               s.territorio_key,
               t.base + t.mejora * (p.anio - 2022)
                   - case when s.clase_sujeto = 'AUTORIDAD' then 0.08 else 0 end as prob,
               random() as azar_informe,
               random() as azar_estado
        from dm.dim_sujeto_obligado s
        join dm.dim_tipo_sujeto d on d.tipo_sujeto_key = s.tipo_sujeto_key
        join sim_tipo t on t.tipo_sujeto_cod = d.tipo_sujeto_cod
        join dm.dim_periodo p on p.anio between 2022 and 2025
        left join dm.dim_institucion i on i.institucion_key = s.institucion_key
        left join dm.dim_autoridad a on a.autoridad_key = s.autoridad_key
        where coalesce(i.es_simulado, a.es_simulado)
    )
    insert into dm.fact_cumplimiento
        (sujeto_key, periodo_key, tipo_sujeto_key, territorio_key, origen_tabla,
         tiene_informe, estado_cumplimiento, carga_id, es_simulado)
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
           v_carga,
           true
    from azar;
end;
$$;

refresh materialized view dm.agg_cumplimiento_periodo;

commit;
