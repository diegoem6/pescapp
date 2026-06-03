# PescaApp 🎣

Aplicación web mobile-first para gestión de concursos de pesca deportiva.

## Stack

- **Frontend:** React + Vite (mobile-first)
- **Backend:** Node.js + Express + Socket.io
- **Base de datos:** PostgreSQL
- **Tiempo real:** Socket.io (alertas de llamadas a fiscalizadores)

---

## Arranque rápido con Docker

```bash
docker-compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001/api
- PostgreSQL: localhost:5432

**Usuario admin por defecto:**
- Email: `admin@pesca.uy`
- Password: `admin123`

---

## Arranque manual (sin Docker)

### 1. PostgreSQL

Crear base de datos `pesca_db` y usuario `pesca`.

### 2. Backend

```bash
cd backend
cp .env.example .env
# Editar .env con tu DATABASE_URL y JWT_SECRET
npm install
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Roles y funcionalidades

### Administrador
- **Dashboard** con estadísticas del sistema
- **Gestión de usuarios**: crear/editar/eliminar fiscalizadores y admins; activar/desactivar pescadores
- **Gestión de concursos**: crear/editar/eliminar concursos
- **Detalle de concurso**: asignar fiscalizadores, admitir/rechazar/eliminar inscripciones

### Fiscalizador
- **Llamadas en tiempo real**: recibe alertas sonoras/visuales cuando un pescador llama; puede "tomar" una llamada para ir a la lancha
- **Registro de piezas**: agregar/editar/eliminar piezas de un pescador con especie, tamaño (cm) y observaciones
- **Historial**: ver todas las llamadas tomadas

### Pescador
- **Registro propio**: se da de alta con nombre, apellido, celular, email, embarcación y tripulantes
- **Inscripción**: solicitar inscripción en concursos activos; espera aprobación del admin
- **Llamar a fiscalizador**: botón de emergencia que alerta a todos los fiscalizadores del concurso
- **Tabla de posiciones**: ranking en tiempo real ordenado por piezas válidas (≥40cm) → total cm → pieza más grande
- **Mis piezas**: ver todas las piezas registradas por fiscalizadores

---

## Reglas del concurso

- **Pieza válida**: ≥ 40 cm (punta a punta)
- **Ranking**: 1° número de piezas válidas → 2° total de cm → 3° pieza más grande (desempate)
- **Fiscalización**: el pez debe estar vivo al momento de la fiscalización

---

## Estructura del proyecto

```
pesca-app/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── pool.js          # Conexión PostgreSQL
│   │   │   └── schema.sql       # Schema y datos iniciales
│   │   ├── middleware/
│   │   │   └── auth.js          # JWT + roles
│   │   ├── routes/
│   │   │   ├── auth.js          # Login, registro
│   │   │   ├── users.js         # CRUD usuarios (admin)
│   │   │   ├── concursos.js     # CRUD concursos + inscripciones + posiciones
│   │   │   ├── piezas.js        # CRUD piezas
│   │   │   └── llamadas.js      # Llamadas + tiempo real
│   │   ├── socket/
│   │   │   └── index.js         # Configuración Socket.io
│   │   └── server.js            # Entry point
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── context/
    │   │   ├── AuthContext.jsx  # Auth + JWT storage
    │   │   └── SocketContext.jsx # Socket.io connection
    │   ├── components/
    │   │   ├── Layout.jsx       # Shell + bottom nav
    │   │   └── Toast.jsx        # Notificaciones
    │   ├── hooks/
    │   │   └── useToast.js
    │   ├── pages/
    │   │   ├── Auth.jsx         # Login, Registro
    │   │   ├── admin/
    │   │   │   ├── AdminUsuarios.jsx
    │   │   │   ├── AdminConcursos.jsx
    │   │   │   └── AdminConcursoDetalle.jsx
    │   │   ├── fiscalizador/
    │   │   │   └── FiscalPages.jsx  # Llamadas, Piezas, Historial
    │   │   └── pescador/
    │   │       └── PescadorPages.jsx # Concursos, Llamar, Posiciones, Piezas
    │   ├── api.js               # Axios client
    │   ├── App.jsx              # Router + providers
    │   ├── main.jsx
    │   └── index.css            # Design system (dark náutico)
    ├── Dockerfile
    ├── vite.config.js
    └── package.json
```

---

## API Endpoints

### Auth
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/registro` | Registro pescador |

### Usuarios (admin)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/users?rol=fiscalizador` | Listar usuarios |
| POST | `/api/users` | Crear usuario |
| PUT | `/api/users/:id` | Editar usuario |
| DELETE | `/api/users/:id` | Eliminar usuario |

### Concursos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/concursos` | Listar concursos |
| POST | `/api/concursos` | Crear concurso (admin) |
| PUT | `/api/concursos/:id` | Editar concurso (admin) |
| DELETE | `/api/concursos/:id` | Eliminar concurso (admin) |
| GET | `/api/concursos/:id/inscripciones` | Inscripciones |
| POST | `/api/concursos/:id/inscripciones` | Inscribirse (pescador) |
| PATCH | `/api/concursos/:id/inscripciones/:iid` | Admitir/rechazar (admin) |
| GET | `/api/concursos/:id/posiciones` | Ranking |
| GET | `/api/concursos/mis/inscripciones` | Mis inscripciones (pescador) |
| GET/POST/DELETE | `/api/concursos/:id/fiscalizadores` | Gestionar fiscalizadores |

### Piezas
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/piezas?concurso_id=&pescador_id=` | Piezas de un pescador |
| GET | `/api/piezas/mis?concurso_id=` | Mis piezas (pescador) |
| POST | `/api/piezas` | Crear pieza (fiscalizador) |
| PUT | `/api/piezas/:id` | Editar pieza |
| DELETE | `/api/piezas/:id` | Eliminar pieza |

### Llamadas
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/llamadas?concurso_id=` | Llamadas pendientes |
| POST | `/api/llamadas` | Llamar a fiscalizador (pescador) |
| PATCH | `/api/llamadas/:id/tomar` | Tomar llamada (fiscalizador) |
| PATCH | `/api/llamadas/:id/cancelar` | Cancelar llamada (pescador) |
| GET | `/api/llamadas/historial` | Historial del fiscalizador |
| GET | `/api/llamadas/mi-llamada?concurso_id=` | Mi llamada activa (pescador) |

## Eventos Socket.io

| Evento | Dirección | Descripción |
|--------|-----------|-------------|
| `join_concurso` | cliente → servidor | Unirse a sala de concurso |
| `nueva_llamada` | servidor → clientes | Nueva llamada pendiente |
| `llamada_tomada` | servidor → clientes | Llamada tomada por fiscalizador |
| `llamada_cancelada` | servidor → clientes | Pescador canceló su llamada |


usuarios: 
diegoem6@gmail.com - 123456 - Diego Fiscalizador
memo@pesca.uy - 123456 - Memo Pescador
admin@pesca.uy - admin123 - Administrator Administrador
