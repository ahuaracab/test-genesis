# 🚀 NOTION SETUP — MAÑANA (Follow this exactly)

**Este es tu GUÍA PASO A PASO. No requires conocer el framework. Solo sigue los pasos.**

---

## PASO 1: OBTENER CREDENCIALES NOTION (5 min)

### 1A: Obtener Database ID

1. Abre tu Notion workspace: https://notion.so
2. Encuentra tu base de datos (cualquier nombre está bien)
3. Abre la BD en tu navegador
4. La URL se ve así: `https://notion.so/abc123def456?v=xyz789`
5. Copia el ID (sin el `?v=...`): `abc123def456` → Esto es tu **NOTION_DATABASE_ID**

### 1B: Crear API Token

1. Ve a: https://www.notion.com/my-integrations
2. Click "New integration"
3. Nombre: cualquiera (ej: "test-genesis")
4. Workspace: selecciona tu workspace
5. Click "Create integration"
6. Copia el "Internal Integration Token" → Esto es tu **NOTION_API_TOKEN**
7. **IMPORTANTE**: En "Capabilities", marcar:
   - [x] Read content
   - [x] Update content
   - [x] Create pages
   - [x] Delete pages

### 1C: Compartir BD con la Integration

1. Abre tu BD en Notion
2. Click ⋯ (arriba derecha) → "Add connections"
3. Busca tu integration (por nombre)
4. Click y agrega

✅ **Paso 1 completo**

---

## PASO 2: VALIDAR ESTRUCTURA DE BD (2 min)

El framework es **agnóstico** — funciona con CUALQUIER estructura de BD. Pero necesita MÍNIMO:

### Propiedades REQUERIDAS (crea estas en Notion):

1. **Title** (ya existe por defecto) — nombre del issue
2. **Type** (nuevo) — SELECT property
   - Valores: Story, Test Plan, Test Set, Test Execution, Test
3. **Status** (nuevo) — SELECT property
   - Valores: Open, In Progress, Done, Deferred

### Propiedades RECOMENDADAS (para ISTQB):

4. **Description** — Rich text (para notas)
5. **Severity** — SELECT (blocker, critical, normal, minor, trivial)
6. **Parent Issue** — Relation (link a Story/ATP padre)
7. **Tests** — Relation (link a test cases)

**¿Cómo crear properties en Notion?**

1. Abre tu BD
2. Click `+` en la columna derecha
3. Name: exacto (ej: "Type")
4. Type: Select
5. Add options: Story, Test Plan, Test Set, Test Execution, Test
6. Done

Repite para Status, Description, Severity, etc.

✅ **Paso 2 completo**

---

## PASO 3: CONFIGURAR FRAMEWORK (3 min)

### 3A: Set environment variables

Crea `.env` en la raíz del proyecto (al lado de `package.json`):

```bash
# TMS Configuration
TMS_PROVIDER=notion
NOTION_API_TOKEN=secret_abc123...
NOTION_DATABASE_ID=abc123def456

# Test Environment
TEST_ENV=local
LOCAL_USER_EMAIL=tu-email@example.com
LOCAL_USER_PASSWORD=tu-password
```

### 3B: Verificar conexión

```bash
bun run notion:validate
```

**Output esperado:**

```
✅ DATABASE STRUCTURE VALID
   All required properties exist
   ✅ Title
   ✅ Type
   ✅ Status
   ⚠️  3 optional properties missing (ISTQB hierarchy may be limited)
```

Si dice ❌ en alguna propiedad REQUIRED, vuelta a PASO 2 y crea esa property.

✅ **Paso 3 completo**

---

## PASO 4: EJECUTAR FRAMEWORK (5 min por skill)

**Orden OBLIGATORIO:**

### 4A: Project Discovery

```bash
claude /project-discovery
```

Selecciona tu repo. El framework:
- ✅ Lee tu BD de Notion
- ✅ Clasifica issues por Type
- ✅ Genera contexto en `.context/repos/`

### 4B: Shift-Left Testing

```bash
claude /shift-left-testing
```

Framework:
- ✅ Lee las requirements descubiertas
- ✅ Genera test outlines

### 4C: Sprint Testing

```bash
claude /sprint-testing
```

Framework:
- ✅ Lee test outlines
- ✅ Enriquece con Steps + Expected Results
- ✅ Crea relaciones en Notion

### 4D: Test Documentation

```bash
claude /test-documentation
```

Framework:
- ✅ Lee outlines enriquecidas
- ✅ Genera Test Cases (1:N explosion)
- ✅ **CREA NUEVAS PÁGINAS EN NOTION** (Type: Test)
- ✅ Crea relaciones: Test → Test Set → Test Plan

### 4E: Test Automation

```bash
claude /test-automation
```

Framework:
- ✅ Lee Tests creados
- ✅ Genera @testCase decorators
- ✅ Wiring de tests

### 4F: Regression Testing

```bash
bun test
```

Ejecuta suite y actualiza Notion Status.

✅ **Paso 4 completo**

---

## PROBLEMAS MAÑANA (y soluciones)

### Problema: `[NotionAdapter] Database validation failed (401)`

**Solución:**
1. Verifica NOTION_API_TOKEN — copy/paste exacto
2. Verifica que la integration está compartida con la BD
3. Regenera token si es necesario

### Problema: `Type siempre es "Task"` o `Status siempre es "Open"`

**Solución:**
1. Verifica que "Type" property existe en BD (SELECT type, exacto nombre)
2. Corre `bun run notion:validate` nuevamente
3. Si sigue fallando, verifica que SELECT tiene los valores correctos

### Problema: Tests no se crean en Notion

**Solución:**
1. Verifica que integration tiene permiso "Create pages"
2. Verifica que NOTION_DATABASE_ID es correcto
3. Corre `bun run notion:validate`

### Problema: Relaciones no se crean (error about "relation property not found")

**Solución:**
El framework es **agnóstico** — si la relation property no existe, continúa sin crear la relación. NO es bloqueante.
- Opcional: crea relation properties manualmente en Notion (Name: `is_tested_by`, `belongs_to_test_plan`, etc.)

### Problema: Performance lento (Notion retorna demasiados issues)

**Normal** — Notion API es más lento que Jira. Para optimizar:
1. En `test-documentation`, filtra por Type en skill input: `/test-documentation --filter type:Story`
2. O crea una segunda BD solo para Tests (avanzado)

---

## COMANDOS RÁPIDOS MAÑANA

```bash
# Validar que BD está lista
bun run notion:validate

# Descubrir contexto
bun run context:hydrate

# Ejecutar un skill
claude /sprint-testing

# Ver issues en Notion en consola
bun run tms:sync-issues

# Ver tests que creó framework
bun run jira:sync-issues  # (mismo comando, adapter lo traduce)
```

---

## ESTRUCTURA NOTION ESPERADA (después de correr framework)

Tu BD va a verse así:

| Title | Type | Status | Parent Issue | Tests |
|-------|------|--------|--------------|-------|
| US-001: Login | Story | Open | - | TC-001, TC-002, TC-003 |
| TP-001: Auth Tests | Test Plan | Open | - | TS-001 |
| TS-001: Login Flow | Test Set | Open | TP-001 | TC-001, TC-002, TC-003 |
| TC-001: Valid email | Test | Open | TS-001 | - |
| TC-002: Invalid email | Test | Open | TS-001 | - |
| TC-003: Empty password | Test | Open | TS-001 | - |

Framework CREA las páginas (TC-* y TS-*). TÚ creas las Stories (US-*).

---

## LIMITACIONES CONOCIDAS (vs Jira)

- ⚠️ Sin filtros avanzados tipo JQL (framework retorna TODO)
- ⚠️ Rich text properties no se sincronizan perfectly (se pierden estilos)
- ✅ Relaciones agnósticas (framework no asume estructura)
- ✅ Type detection automática (Script de validación verifica)

---

## SIGUIENTE PASO DESPUÉS DE MAÑANA

Si todo funciona:
1. Usa `/regression-testing` para ejecutar suite completa
2. Framework actualiza Notion Status automáticamente
3. Corre `/test-documentation` para generar más tests

Si hay bugs:
1. Check `.context/business/NOTION_OPERATION_GUIDE.md` (troubleshooting)
2. Verifica logs: `bun run tms:check`
3. Valida BD: `bun run notion:validate`

---

**¡LISTO! Mañana por la mañana, sigue este documento. No necesitas entender el framework, solo ejecuta los pasos.**

