# Manufacturing Efficiency Tracking System

Aplicación web full-stack para control y análisis de producción en manufactura.

## Características

✅ **Sistema de autenticación** con roles (Administrador, Supervisor, Viewer)  
✅ **Gestión de Business Units (BU)** y productos  
✅ **Reportes diarios** de producción  
✅ **Cálculos automáticos** de eficiencia, absorción y requisitos  
✅ **Dashboard profesional** con gráficos e indicadores  
✅ **Análisis MTD** (Month-to-Date)  
✅ **Recomendaciones automáticas** para mejorar eficiencia  
✅ **Calendario laboral** configurable  
✅ **Base de datos SQLite** con histórico completo  
✅ **Interfaz responsiva** para desktop y tablet  

## Instalación en Replit

### 1. Crear nuevo proyecto en Replit
- Ir a [Replit.com](https://replit.com)
- Hacer click en "Create" → "Import from GitHub"
- O crear un proyecto Node.js nuevo

### 2. Estructura de carpetas
Crear la siguiente estructura (ya incluida en los archivos):

```
.
├── server.js
├── database.js
├── package.json
├── routes/
│   ├── index.js
│   ├── auth.js
│   ├── bu.js
│   ├── products.js
│   ├── reports.js
│   ├── dashboard.js
│   ├── admin.js
│   └── calendar.js
├── public/
│   ├── login.html
│   ├── dashboard.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
└── manufacturing.db (creada automáticamente)
```

### 3. Instalar dependencias
```bash
npm install
```

### 4. Ejecutar la aplicación
```bash
npm start
```

La aplicación estará disponible en: `https://tu-proyecto.replit.dev`

## Credenciales Demo

Usuarios pre-configurados:

| Rol | Usuario | Contraseña |
|-----|---------|-----------|
| Administrador | `admin` | `Admin123!` |
| Supervisor | `supervisor` | `Supervisor123!` |
| Viewer | `viewer` | `Viewer123!` |

## Datos Demo Iniciales

Se incluyen automáticamente:

**Business Units:**
- Sport Medicine (Meta: 95%)
- Endoscopy (Meta: 95%)
- Packaging (Meta: 92%)

**Productos:**
- Iconix (0.45 std hrs)
- Pearl (0.38 std hrs)
- Desert (0.52 std hrs)
- Product A (0.41 std hrs)
- Product B (0.33 std hrs)

**Calendario:**
- 12 meses del año actual con días laborables configurados

## Funcionalidades Principales

### 📊 Dashboard
- KPI Cards con eficiencia diaria y MTD
- Gráficos de tendencias
- Resumen por BU y producto
- Filtros por fecha, mes, BU y producto

### 📝 Reportar
- Formulario para registro diario de producción
- Cálculo automático de:
  - Horas estándar ganadas
  - Eficiencia %
  - Absorción
  - Gaps vs meta
- Preview en tiempo real

### 📋 Historial
- Tabla completa de todos los reportes
- Filtros y búsqueda
- Opción de editar y eliminar

### ⚙️ Configuración (Admin)
- Crear/editar BU
- Crear/editar productos
- Configurar calendario laboral
- Gestión de usuarios

### 👥 Usuarios (Admin)
- Crear usuarios con diferentes roles
- Resetear contraseñas
- Desactivar usuarios
- Ver audit log

## Fórmulas Implementadas

### Eficiencia
```
Eficiencia % = (Horas Estándar Ganadas / Horas Trabajadas) × 100
```

### Horas Estándar Ganadas
```
Horas Estándar = Unidades Producidas × Standard Hours por unidad
```

### Absorción
```
Absorción = Unidades Producidas × Absorción por unidad
```

### Requisito Mensual
```
Requisito Mensual = Requisito Diario × Días Laborables del Mes
```

### Recomendaciones
```
Horas a Reducir = Horas Trabajadas - (Horas Estándar / Meta)
Unidades Adicionales = (Horas Trabajadas × Meta - Horas Estándar) / Std Hrs
```

## Estructura de Base de Datos

### Tablas Principales
- `users` - Usuarios del sistema
- `roles` - Roles de acceso
- `business_units` - Unidades de negocio
- `products` - Catálogo de productos
- `production_reports` - Reportes diarios
- `calendar_months` - Configuración de calendario
- `audit_log` - Log de cambios

## API Endpoints

### Autenticación
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/logout` - Cerrar sesión
- `GET /api/auth/me` - Obtener usuario actual
- `POST /api/auth/change-password` - Cambiar contraseña

### Business Units
- `GET /api/bu` - Listar BUs
- `POST /api/bu` - Crear BU
- `PUT /api/bu/:id` - Editar BU
- `DELETE /api/bu/:id` - Eliminar BU

### Productos
- `GET /api/products` - Listar productos
- `POST /api/products` - Crear producto
- `PUT /api/products/:id` - Editar producto
- `DELETE /api/products/:id` - Eliminar producto

### Reportes
- `GET /api/reports` - Listar reportes con filtros
- `POST /api/reports` - Crear reporte
- `PUT /api/reports/:id` - Editar reporte
- `DELETE /api/reports/:id` - Eliminar reporte

### Dashboard
- `GET /api/dashboard/summary` - Resumen MTD
- `GET /api/dashboard/daily` - Resumen diario

### Admin
- `GET /api/admin/users` - Listar usuarios
- `POST /api/admin/users` - Crear usuario
- `PUT /api/admin/users/:id` - Editar usuario
- `POST /api/admin/users/:id/reset-password` - Resetear contraseña
- `GET /api/admin/stats` - Estadísticas del sistema
- `POST /api/admin/clear-demo-data` - Limpiar datos demo

### Calendario
- `GET /api/calendar/months` - Listar meses
- `PUT /api/calendar/months/:id` - Editar mes
- `GET /api/calendar/active` - Obtener mes activo

## Validaciones

La aplicación valida:
- ✓ Usuario y contraseña requeridos
- ✓ Contraseña segura (mín 8 caracteres)
- ✓ Standard hours > 0
- ✓ Unidades no negativas
- ✓ Horas trabajadas requeridas si hay producción
- ✓ Metas de eficiencia entre 0-150%
- ✓ Ningún campo requerido en blanco

## Mejoras Futuras

1. **Exportar reportes** a Excel/PDF
2. **Alertas automáticas** por email
3. **Integración API** con sistemas ERPy
4. **Análisis predictivo** de eficiencia
5. **Dashboard móvil** optimizado
6. **Sincronización** en tiempo real
7. **Backup automático** de datos
8. **Soporte multi-idioma**

## Soporte

Para problemas o preguntas:
1. Revisar el navegador console (F12)
2. Verificar logs del servidor
3. Confirmar credenciales
4. Reiniciar la aplicación (npm start)

## Licencia

MIT

---

**Versión:** 1.0.0  
**Última actualización:** 2024
