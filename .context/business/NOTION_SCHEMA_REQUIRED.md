# Notion Schema Requerido para test-genesis Framework

**Mañana cuando digas tu NOTION_DATABASE_ID, la BD DEBE tener esta estructura mínima.**

---

## Propiedades MÍNIMAS Requeridas

Tu BD de Notion necesita ESTAS propiedades (en cualquier idioma, pero con estos TIPOS):

| Propiedad | Tipo Notion | Propósito | Ejemplo |
|-----------|-----------|---------|---------|
| **Title** (o tu nombre) | Title | Identificador único de issue | "USER-123: Login flow" |
| **Status** | Select | Estado del issue | Open, In Progress, Done, Deferred |
| **Type** | Select | Tipo de issue | Epic, Story, Bug, Test, Task |
| **Description** | Rich Text | Descripción detallada | (Acepta markdown) |
| **Severity** | Select | Severidad (para tests) | blocker, critical, normal, minor, trivial |
| **Created At** | Created time | Fecha creación | (Auto) |
| **Updated At** | Last edited time | Última actualización | (Auto) |

---

## Propiedades OPCIONALES (para ISTQB Hierarchy)

Si usas ATP/ATS/ATR/TC (jerarquía ISTQB):

| Propiedad | Tipo Notion | Propósito |
|-----------|-----------|---------|
| **Parent Issue** | Relation | Link a Epic/Story padre (ATP→Story, TC→ATS) |
| **Test Plan** | Relation | Link a Test Plan (ATS belongs-to ATP) |
| **Test Set** | Relation | Link a Test Set (TC belongs-to ATS) |
| **Linked Issues** | Relation | Links bidireccionales (relates-to, blocks, is-tested-by) |
| **Precondition** | Rich Text | Precondición test |
| **Steps** | Rich Text | Pasos ejecutar |
| **Expected Result** | Rich Text | Resultado esperado |

---

## Estructura RECOMENDADA para ISTQB

Si quieres ATP/ATS/ATR/TC completo en Notion:

**OPCIÓN A: Una sola BD (recomendada)**
- ALL issues en la MISMA BD
- Type property distingue: Epic, Story, Test Plan (ATP), Test Set (ATS), Test Execution (ATR), Test (TC)
- Relations usan "Parent Issue", "Test Plan", "Test Set" para conectar

**OPCIÓN B: Múltiples BDs (avanzado)**
- BD 1: Stories + Epics
- BD 2: Test Plans (ATP)
- BD 3: Test Sets (ATS)
- BD 4: Test Executions (ATR)
- BD 5: Tests (TC)
- Relations cruzan BDs

**OPCIÓN A es más simple** — framework asume esto por defecto.

---

## Validación: ¿Mi BD funciona?

Antes de mañana, verifica:

```bash
# Configurar env vars
export NOTION_API_TOKEN="secret_..."
export NOTION_DATABASE_ID="a1b2c3d4e5f6..."

# Correr validation
bun run tms:check
```

Si pasa, tu BD está lista.

---

## Nota: Framework es AGNÓSTICO a Propiedades

El adapter notionAdapter.ts:
- Lee el schema de tu BD automáticamente (GET /databases/{id})
- Detecta propiedades por TYPE, no por nombre
- Si no tiene "Status", crea issues con status="Open" (fallback)
- Si no tiene relaciones, usa links básicos

**=** Mañana puedes tener una BD MÍNIMA (solo Title + Status) y funciona. Pero si quieres ISTQB hierarchy, necesitas las opcionales.

