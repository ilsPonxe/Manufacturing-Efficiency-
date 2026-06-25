# Guía Rápida: Manufacturing Efficiency en Replit

## ⚡ Inicio Rápido (3 minutos)

### 1️⃣ Crear proyecto en Replit

- Ir a https://replit.com
- Click en **"Create"** (botón azul)
- Seleccionar **"Node.js"**
- Click en **"Create Repl"**

### 2️⃣ Copiar archivos

En la terminal de Replit:

```bash
# Los archivos ya deben estar en su lugar
# Solo ejecutar:
npm install
```

Si necesitas copiar manualmente:

1. Crear carpeta `routes`:
   - Click en "+" junto a "Files"
   - New folder → `routes`

2. Crear carpeta `public`:
   - Click en "+" → New folder → `public`

3. Crear carpetas dentro de `public`:
   - `css` (dentro de public)
   - `js` (dentro de public)

4. Copiar cada archivo en su carpeta correspondiente

### 3️⃣ Instalar dependencias

En la terminal:

```bash
npm install
```

### 4️⃣ Ejecutar aplicación

En la terminal:

```bash
npm start
```

La app estará disponible en: `https://tu-username--manufacturing.replit.dev`

## 🔑 Login Inmediato

Usa estas credenciales:

```
Usuario: admin
Contraseña: Admin123!
```

## 📁 Estructura de Archivos Requerida

```
replit-project/
├── server.js                 ← Archivo principal
├── database.js               ← Base de datos SQLite
├── package.json              ← Dependencias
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
└── manufacturing.db          ← Se crea automáticamente
```

## ✅ Verificar que funcione

Después de ejecutar `npm start`:

1. Verás en la terminal: `Manufacturing Efficiency App running on http://localhost:3000`
2. Haz click en el URL que aparece
3. Deberías ver la página de login
4. Ingresa: `admin` / `Admin123!`
5. Deberías ver el dashboard

## 🐛 Si algo no funciona

### Error: "Cannot find module..."
```bash
npm install
npm start
```

### Error: "EADDRINUSE" (Puerto ocupado)
- Presiona Ctrl+C en la terminal
- Espera 5 segundos
- Ejecuta `npm start` de nuevo

### Error de base de datos
- Elimina `manufacturing.db`
- Reinicia: `npm start`

### Página en blanco
- Abre la consola (F12)
- Verifica si hay errores
- Asegúrate de que las rutas `/api/...` funcionan

## 📝 Estructura Básica del Código

### server.js (servidor principal)
```javascript
import express from 'express';
import { initializeDatabase } from './database.js';
// ... rutas y middlewares
```

### database.js (SQLite)
```javascript
import sqlite3 from 'sqlite3';
// ... tablas y datos demo
```

### routes/*.js (API endpoints)
```javascript
router.get('/path', async (req, res) => {
  // ... lógica
});
```

## 🎯 Funcionalidades Principales

| Función | Ruta | Rol |
|---------|------|-----|
| Login | `/` | Todos |
| Dashboard | `#dashboard` | Todos |
| Reportar | `#report` | Supervisor+ |
| Historial | `#historial` | Todos |
| Config | `#config` | Admin |
| Usuarios | `#usuarios` | Admin |

## 💡 Ejemplos de Uso

### Crear reporte
1. Click en "Reportar"
2. Llenar formulario:
   - Fecha
   - BU
   - Producto
   - Unidades producidas
   - Horas trabajadas
3. Click "Guardar"
4. Los cálculos se hacen automáticamente

### Ver análisis
1. Click en "Dashboard"
2. Los KPIs y gráficos se cargan automáticamente
3. Filtrar por fecha, mes, BU si necesitas

### Crear usuario (Admin)
1. Click en "Usuarios"
2. Llenar forma:
   - Username
   - Contraseña
   - Email
   - Rol
3. Click "Crear Usuario"

## 🔐 Seguridad

- ✓ Las contraseñas se hashean con bcrypt
- ✓ Sesiones HTTP-only
- ✓ Validación en servidor
- ✓ CORS habilitado para Replit

## 📊 Datos Demo

Se cargan automáticamente:
- 3 BUs (Sport Medicine, Endoscopy, Packaging)
- 5 Productos
- 3 Usuarios (admin, supervisor, viewer)
- 12 Meses del año

## 🚀 Próximos Pasos

Después de que funcione:

1. **Personalizar datos:**
   - Crear tus BUs en "Configuración"
   - Agregar tus productos
   - Crear usuarios reales

2. **Empezar a reportar:**
   - Click en "Reportar"
   - Ingresa datos diarios
   - Ve los cálculos automáticos

3. **Monitorear eficiencia:**
   - Dashboard se actualiza automáticamente
   - Recibe recomendaciones
   - Analiza tendencias

## 📞 Troubleshooting Rápido

| Problema | Solución |
|----------|----------|
| Servidor no inicia | `npm install` → `npm start` |
| Página en blanco | Abre Console (F12), verifica errores |
| No puedo login | Usa `admin` / `Admin123!` |
| Datos no se guardan | Verifica que SQLite esté activo |
| Gráficos no se ven | Recarga la página (F5) |

## 📈 Capacidad

La aplicación puede manejar:
- ✓ Miles de reportes diarios
- ✓ Cientos de usuarios
- ✓ Análisis en tiempo real
- ✓ Múltiples BUs y productos

## 🎓 Aprendizaje

Código bien documentado para entender:
- Express.js y rutas API
- SQLite y queries
- Autenticación con bcrypt
- Frontend vanilla JS
- Gráficos con Chart.js

---

**¿Preguntas?** Verifica README.md para más detalles
