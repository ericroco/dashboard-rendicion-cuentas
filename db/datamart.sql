-- Data Mart de rendición de cuentas (Fase 1)
-- Lo que viene del origen se guarda tal cual (sufijo _origen).
-- Lo derivado queda en NULL hasta que el CPCCS confirme la regla (ref.*).

create schema if not exists stg;
create schema if not exists ref;
create schema if not exists dm;
create schema if not exists auditoria;
create schema if not exists administracion;

----- auditoría de cargas

create table auditoria.etl_carga (
    carga_id        serial primary key,
    ambiente        varchar(10) not null default 'local',
    inicio          timestamptz not null default now(),
    fin             timestamptz,
    estado          varchar(10) not null default 'EN_CURSO'
                    check (estado in ('EN_CURSO', 'OK', 'ERROR')),
    version_etl     varchar(20),
    es_simulado     boolean not null default false,
    mensaje_error   text
);

create table auditoria.etl_carga_detalle (
    carga_id         int not null references auditoria.etl_carga,
    tabla            varchar(60) not null,
    filas_leidas     int not null default 0,
    filas_cargadas   int not null default 0,
    filas_rechazadas int not null default 0,
    primary key (carga_id, tabla)
);

-- sin el contenido de la fila, para no copiar datos personales
create table auditoria.etl_rechazo (
    id            bigserial primary key,
    carga_id      int not null references auditoria.etl_carga,
    tabla_origen  varchar(60) not null,
    clave_origen  varchar(60),
    motivo        text not null
);

----- reglas y mapeos pendientes de confirmar (ref)

create table ref.regla_cumplimiento (
    regla_id         serial primary key,
    version          int not null,
    descripcion      text not null,
    fuente_documento text,
    confirmado       boolean not null default false,
    vigente_desde    date
);
-- la regla la confirmó el CPCCS; falta saber qué columna del origen marca el informe finalizado
insert into ref.regla_cumplimiento (version, descripcion, fuente_documento, confirmado) values
    (1, 'Criterio A: cumple quien finalizó y cargó el informe en el sistema dentro del período '
        'y obtuvo el código QR; incumple quien no lo presentó a tiempo.',
     'Reunión con el CPCCS', true);

create table ref.mapa_estado_cumplimiento (
    id                  serial primary key,
    regla_id            int not null references ref.regla_cumplimiento,
    origen_tabla        varchar(30) not null
                        check (origen_tabla in ('tbl_informe', 'tbl_informe_autoridad')),
    estado_origen       varchar(15),
    verificador_origen  varchar(50),
    tiene_informe       boolean,
    estado_cumplimiento varchar(10) not null
                        check (estado_cumplimiento in ('CUMPLIDO', 'INCUMPLIDO')),
    confirmado          boolean not null default false,
    confirmado_por      text,
    fecha_confirmacion  date
);
create unique index uq_mapa_estado on ref.mapa_estado_cumplimiento
    (regla_id, origen_tabla, coalesce(estado_origen, ''),
     coalesce(verificador_origen, ''), coalesce(tiene_informe::text, ''));

create table ref.tipo_sujeto (
    tipo_sujeto_cod varchar(20) primary key,
    nombre          varchar(60) not null
);
insert into ref.tipo_sujeto values
    ('GAD', 'Gobierno Autónomo Descentralizado'),
    ('FUNCION_ESTADO', 'Función del Estado'),
    ('EDUCACION_SUPERIOR', 'Educación Superior'),
    ('SIN_CLASIFICAR', 'Sin clasificar');

-- subtipos que nombró el CPCCS en la reunión; se confirman con su documento de definiciones
create table ref.subtipo_sujeto (
    subtipo_cod     varchar(30) primary key,
    tipo_sujeto_cod varchar(20) not null references ref.tipo_sujeto,
    clase_sujeto    varchar(11) not null check (clase_sujeto in ('INSTITUCION', 'AUTORIDAD')),
    nombre          varchar(80) not null,
    orden           smallint not null,
    confirmado      boolean not null default false
);
insert into ref.subtipo_sujeto (subtipo_cod, tipo_sujeto_cod, clase_sujeto, nombre, orden) values
    ('FUNCION_EJECUTIVA',        'FUNCION_ESTADO',     'INSTITUCION', 'Función Ejecutiva', 10),
    ('FUNCION_LEGISLATIVA',      'FUNCION_ESTADO',     'INSTITUCION', 'Función Legislativa', 11),
    ('FUNCION_JUDICIAL',         'FUNCION_ESTADO',     'INSTITUCION', 'Función Judicial', 12),
    ('FUNCION_ELECTORAL',        'FUNCION_ESTADO',     'INSTITUCION', 'Función Electoral', 13),
    ('FUNCION_TRANSPARENCIA',    'FUNCION_ESTADO',     'INSTITUCION', 'Función de Transparencia y Control Social', 14),
    ('GAD_PROVINCIAL',           'GAD',                'INSTITUCION', 'GAD provincial', 20),
    ('GAD_MUNICIPAL',            'GAD',                'INSTITUCION', 'GAD municipal', 21),
    ('GAD_PARROQUIAL',           'GAD',                'INSTITUCION', 'GAD parroquial rural', 22),
    ('MANCOMUNIDAD',             'GAD',                'INSTITUCION', 'Mancomunidad', 23),
    ('EMPRESA_PUBLICA',          'GAD',                'INSTITUCION', 'Empresa pública', 24),
    ('UNIVERSIDAD_PUBLICA',      'EDUCACION_SUPERIOR', 'INSTITUCION', 'Universidad pública', 30),
    ('UNIVERSIDAD_COFINANCIADA', 'EDUCACION_SUPERIOR', 'INSTITUCION', 'Universidad cofinanciada', 31),
    ('MEDIO_COMUNICACION',       'SIN_CLASIFICAR',     'INSTITUCION', 'Medio de comunicación', 40),
    ('PREFECTO',                 'GAD',                'AUTORIDAD',   'Prefecto o prefecta', 50),
    ('ALCALDE',                  'GAD',                'AUTORIDAD',   'Alcalde o alcaldesa', 51),
    ('CONCEJAL',                 'GAD',                'AUTORIDAD',   'Concejal o concejala', 52),
    ('VOCAL_PARROQUIAL',         'GAD',                'AUTORIDAD',   'Vocal de junta parroquial', 53),
    ('ASAMBLEISTA',              'FUNCION_ESTADO',     'AUTORIDAD',   'Asambleísta', 54),
    ('CONSEJERO_CPCCS',          'FUNCION_ESTADO',     'AUTORIDAD',   'Consejero o consejera del CPCCS', 55);

-- División Político Administrativa del INEC; se carga con db/dpa_2026.sql
create table ref.dpa (
    codigo       varchar(6) primary key,
    nivel        varchar(10) not null check (nivel in ('PROVINCIA', 'CANTON', 'PARROQUIA')),
    nombre       varchar(120) not null,
    codigo_padre varchar(6) references ref.dpa,
    version      varchar(10) not null
);

create table ref.mapa_tipo_sujeto (
    id              serial primary key,
    fun_cod         int,
    inst_tip_des    varchar(500),
    inst_des_udaf   varchar(500),
    tipo_sujeto_cod varchar(20) not null references ref.tipo_sujeto,
    prioridad       smallint not null default 100,
    es_hipotesis    boolean not null default true,
    confirmado      boolean not null default false,
    nota            text
);

create table ref.mapa_territorio (
    id              serial primary key,
    sistema_codigo  varchar(30) not null,
    codigo_origen   varchar(32) not null,
    id_localizacion int,
    confirmado      boolean not null default false,
    unique (sistema_codigo, codigo_origen)
);

----- dimensiones

create table dm.dim_periodo (
    periodo_key smallint primary key,
    anio        smallint not null unique,
    etiqueta    varchar(20),
    publicado   boolean not null default false
);

create table dm.dim_tipo_sujeto (
    tipo_sujeto_key smallserial primary key,
    tipo_sujeto_cod varchar(20) not null unique references ref.tipo_sujeto,
    nombre          varchar(60) not null,
    clasificacion_confirmada boolean not null default false
);
insert into dm.dim_tipo_sujeto (tipo_sujeto_cod, nombre)
    select tipo_sujeto_cod, nombre from ref.tipo_sujeto;

create table dm.dim_territorio (
    territorio_key          serial primary key,
    id_localizacion_origen  int unique,
    codigo_origen           varchar(16),
    nivel                   varchar(15) not null default 'NO_DETERMINADO'
                            check (nivel in ('PROVINCIA', 'CANTON', 'PARROQUIA', 'NO_DETERMINADO')),
    nombre                  varchar(64) not null,
    provincia_key           int references dm.dim_territorio,
    canton_key              int references dm.dim_territorio,
    provincia_nombre        varchar(64),
    canton_nombre           varchar(64),
    latitud                 numeric(10, 6),
    longitud                numeric(10, 6),
    codigo_cartografia      varchar(16)
);
insert into dm.dim_territorio (nombre) values ('Sin territorio asignado');

create table dm.dim_institucion (
    institucion_key         serial primary key,
    inst_cod                int not null unique,
    inst_periodo            int,
    inst_ruc                varchar(14),
    inst_nom                varchar(500),
    fun_cod                 int,
    fun_des                 varchar(60),
    sec_des                 varchar(50),
    tf_nom                  varchar(150),
    tme_o_ties_des          varchar(100),
    inst_tip_des_origen     varchar(500),
    inst_des_udaf_origen    varchar(500),
    inst_estado_origen      varchar(15),
    inst_verificador_origen varchar(50),
    prov_cod_origen         int,
    cant_cod_origen         int,
    parro_cod_origen        int,
    territorio_key          int references dm.dim_territorio,
    tipo_sujeto_key         smallint references dm.dim_tipo_sujeto,
    carga_id                int references auditoria.etl_carga,
    es_simulado             boolean not null default false
);

-- identificador solo como hash, sirve para cruzar tablas
create table dm.dim_autoridad (
    autoridad_key           serial primary key,
    aut_codigo              int not null unique,
    identificador_hash      char(64),
    nombre_publico          varchar(300),
    dignidad                varchar(100),
    tipo_autoridad          varchar(50),
    nivel_gobierno          varchar(50),
    desagregacion_gobierno  varchar(60),
    institucion_dignidad    varchar(100),
    ambito                  varchar(100),
    periodo_origen          int,
    periodogestion_desde    timestamp,
    periodogestion_hasta    timestamp,
    aut_verificador_origen  varchar(15),
    estado_origen           varchar(15),
    territorio_key          int references dm.dim_territorio,
    tipo_sujeto_key         smallint references dm.dim_tipo_sujeto,
    carga_id                int references auditoria.etl_carga,
    es_simulado             boolean not null default false
);

create table dm.dim_sujeto_obligado (
    sujeto_key      serial primary key,
    clase_sujeto    varchar(11) not null check (clase_sujeto in ('INSTITUCION', 'AUTORIDAD')),
    institucion_key int references dm.dim_institucion,
    autoridad_key   int references dm.dim_autoridad,
    nombre_mostrar  varchar(500),
    tipo_sujeto_key smallint references dm.dim_tipo_sujeto,
    subtipo_cod     varchar(30) references ref.subtipo_sujeto,
    territorio_key  int references dm.dim_territorio,
    check (num_nonnulls(institucion_key, autoridad_key) = 1)
);

create table dm.dim_variable (
    variable_key           serial primary key,
    codigo                 varchar(50) not null unique,
    nombre                 varchar(150) not null,
    unidad                 varchar(30),
    fuente_columna         varchar(100),
    definicion_confirmada  boolean not null default false
);

----- hechos

create table dm.fact_cumplimiento (
    cumplimiento_id     bigserial primary key,
    sujeto_key          int not null references dm.dim_sujeto_obligado,
    periodo_key         smallint not null references dm.dim_periodo,
    tipo_sujeto_key     smallint references dm.dim_tipo_sujeto,
    territorio_key      int references dm.dim_territorio,
    origen_tabla        varchar(30) not null,
    origen_cod          int,
    tiene_informe       boolean not null,
    estado_origen       varchar(15),
    verificador_origen  varchar(50),
    contador_apertura_origen int,
    estado_cumplimiento varchar(10) check (estado_cumplimiento in ('CUMPLIDO', 'INCUMPLIDO')),
    regla_id            int references ref.regla_cumplimiento,
    carga_id            int references auditoria.etl_carga,
    es_simulado         boolean not null default false
);
create unique index uq_fact_origen on dm.fact_cumplimiento (origen_tabla, origen_cod)
    where origen_cod is not null;
create index ix_fact_periodo_tipo on dm.fact_cumplimiento (periodo_key, tipo_sujeto_key);
create index ix_fact_periodo_terr on dm.fact_cumplimiento (periodo_key, territorio_key);
create index ix_fact_sujeto_periodo on dm.fact_cumplimiento (sujeto_key, periodo_key);
create index ix_fact_sin_clasificar on dm.fact_cumplimiento (periodo_key)
    where estado_cumplimiento is null;

create table dm.fact_variable_periodo (
    sujeto_key   int not null references dm.dim_sujeto_obligado,
    periodo_key  smallint not null references dm.dim_periodo,
    variable_key int not null references dm.dim_variable,
    valor_num    numeric,
    valor_texto  varchar(255),
    carga_id     int references auditoria.etl_carga,
    es_simulado  boolean not null default false,
    primary key (sujeto_key, periodo_key, variable_key)
);

----- agregado para el dashboard

create materialized view dm.agg_cumplimiento_periodo as
select
    f.periodo_key,
    coalesce(f.tipo_sujeto_key, 0)  as tipo_sujeto_key,
    s.clase_sujeto,
    coalesce(s.subtipo_cod, '')     as subtipo_cod,
    coalesce(t.provincia_key, 0)    as provincia_key,
    coalesce(t.canton_key, 0)       as canton_key,
    case when t.nivel = 'PARROQUIA' then t.territorio_key else 0 end as parroquia_key,
    count(*)                                                  as total_sujetos,
    count(*) filter (where f.estado_cumplimiento = 'CUMPLIDO')   as total_cumplido,
    count(*) filter (where f.estado_cumplimiento = 'INCUMPLIDO') as total_incumplido,
    count(*) filter (where f.estado_cumplimiento is null)        as total_sin_determinar,
    round(100.0 * count(*) filter (where f.estado_cumplimiento = 'CUMPLIDO')
          / nullif(count(*) filter (where f.estado_cumplimiento is not null), 0), 2)
                                                              as pct_cumplimiento
from dm.fact_cumplimiento f
join dm.dim_sujeto_obligado s on s.sujeto_key = f.sujeto_key
left join dm.dim_territorio t on t.territorio_key = f.territorio_key
group by 1, 2, 3, 4, 5, 6, 7;
create unique index uq_agg_cumplimiento on dm.agg_cumplimiento_periodo
    (periodo_key, tipo_sujeto_key, clase_sujeto, subtipo_cod, provincia_key, canton_key,
     parroquia_key);

----- logs de acceso a la API (RNF-09), particionados por mes

create table auditoria.log_acceso_api (
    id              bigserial,
    ts              timestamptz not null default now(),
    request_id      uuid,
    usuario_sub     varchar(100),
    rol             varchar(30),
    ip              inet,
    metodo          varchar(10),
    ruta            varchar(300),
    parametros      jsonb,
    status          smallint,
    duracion_ms     int,
    filas           int,
    formato_descarga varchar(5),
    primary key (id, ts)
) partition by range (ts);
create table auditoria.log_acceso_api_default partition of auditoria.log_acceso_api default;
create index ix_log_acceso_ts on auditoria.log_acceso_api using brin (ts);
create index ix_log_acceso_usuario on auditoria.log_acceso_api (usuario_sub, ts);

----- administración (RF-13), independiente de esq_usuarios

create table administracion.rol (
    rol_id  serial primary key,
    nombre  varchar(30) not null unique
);

create table administracion.usuario (
    usuario_id    serial primary key,
    usuario       varchar(60) not null unique,
    password_hash varchar(100) not null,
    activo        boolean not null default true,
    creado        timestamptz not null default now()
);

create table administracion.usuario_rol (
    usuario_id int not null references administracion.usuario,
    rol_id     int not null references administracion.rol,
    primary key (usuario_id, rol_id)
);

create table administracion.log_admin (
    id          bigserial primary key,
    ts          timestamptz not null default now(),
    usuario_id  int references administracion.usuario,
    accion      varchar(60) not null,
    detalle     jsonb
);
