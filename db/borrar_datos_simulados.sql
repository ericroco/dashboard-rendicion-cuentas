-- Quita los DATOS SIMULADOS de db/datos_simulados.sql.
-- No toca filas reales: todo se filtra por es_simulado o por los códigos SIM-*.

begin;

delete from dm.fact_variable_periodo where es_simulado;
delete from dm.fact_cumplimiento where es_simulado;

delete from dm.dim_sujeto_obligado s
using dm.dim_institucion i
where s.institucion_key = i.institucion_key and i.es_simulado;

delete from dm.dim_sujeto_obligado s
using dm.dim_autoridad a
where s.autoridad_key = a.autoridad_key and a.es_simulado;

delete from dm.dim_institucion where es_simulado;
delete from dm.dim_autoridad where es_simulado;

-- primero parroquias y cantones, que apuntan a su cantón o provincia
delete from dm.dim_territorio where codigo_origen like 'SIM-%' and nivel = 'PARROQUIA';
delete from dm.dim_territorio where codigo_origen like 'SIM-%' and nivel = 'CANTON';
delete from dm.dim_territorio where codigo_origen like 'SIM-%';

-- períodos creados por la simulación que ya no tienen hechos
delete from dm.dim_periodo p
where p.etiqueta like '%(simulado)'
  and not exists (select 1 from dm.fact_cumplimiento f where f.periodo_key = p.periodo_key)
  and not exists (select 1 from dm.fact_variable_periodo v where v.periodo_key = p.periodo_key);

delete from auditoria.etl_carga where es_simulado;

refresh materialized view dm.agg_cumplimiento_periodo;

commit;
