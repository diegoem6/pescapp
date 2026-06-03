-- =============================================
-- SCHEMA: Aplicación Concurso de Pesca
-- =============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- USUARIOS
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(100) NOT NULL,
  apellido VARCHAR(100) NOT NULL,
  celular VARCHAR(20),
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'fiscalizador', 'pescador')),
  embarcacion VARCHAR(150),
  tripulantes INT DEFAULT 1,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CONCURSOS
CREATE TABLE IF NOT EXISTS concursos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(200) NOT NULL,
  descripcion TEXT,
  fecha_inicio TIMESTAMPTZ,
  fecha_fin TIMESTAMPTZ,
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- FISCALIZADORES ASIGNADOS A CONCURSO
CREATE TABLE IF NOT EXISTS concurso_fiscalizadores (
  concurso_id UUID REFERENCES concursos(id) ON DELETE CASCADE,
  fiscalizador_id UUID REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (concurso_id, fiscalizador_id)
);

-- INSCRIPCIONES PESCADORES EN CONCURSO
CREATE TABLE IF NOT EXISTS inscripciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concurso_id UUID REFERENCES concursos(id) ON DELETE CASCADE,
  pescador_id UUID REFERENCES users(id) ON DELETE CASCADE,
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'admitido', 'rechazado')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(concurso_id, pescador_id)
);

-- PIEZAS
CREATE TABLE IF NOT EXISTS piezas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concurso_id UUID REFERENCES concursos(id) ON DELETE CASCADE,
  pescador_id UUID REFERENCES users(id) ON DELETE CASCADE,
  fiscalizador_id UUID REFERENCES users(id),
  especie VARCHAR(100) NOT NULL DEFAULT 'boga',
  tamanio NUMERIC(5,1) NOT NULL,
  observaciones TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- LLAMADAS DE FISCALIZACIÓN
CREATE TABLE IF NOT EXISTS llamadas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concurso_id UUID REFERENCES concursos(id) ON DELETE CASCADE,
  pescador_id UUID REFERENCES users(id) ON DELETE CASCADE,
  fiscalizador_id UUID REFERENCES users(id),
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'tomada', 'cancelada', 'finalizada')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  tomada_at TIMESTAMPTZ
);

-- Actualizar constraint si ya existe con los estados viejos
ALTER TABLE llamadas DROP CONSTRAINT IF EXISTS llamadas_estado_check;
ALTER TABLE llamadas ADD CONSTRAINT llamadas_estado_check
  CHECK (estado IN ('pendiente', 'tomada', 'cancelada', 'finalizada'));

-- Ubicación del pescador al momento de llamar
ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS lon DOUBLE PRECISION;

-- ADMIN POR DEFECTO
INSERT INTO users (nombre, apellido, email, password_hash, rol, activo)
VALUES (
  'Admin',
  'Sistema',
  'admin@pesca.uy',
  '$2a$10$U.k.i.dVE2Pk7IJbVKZnCu4sFKMP.E4OHBX4hhgh6zLvX.Dp/IIUe', -- password: admin123
  'admin',
  true
) ON CONFLICT (email) DO NOTHING;
