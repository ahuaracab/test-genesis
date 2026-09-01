# Notion Operation Guide para test-genesis Framework

**Esto es la GUÍA para mañana cuando conectes tu BD de Notion.**

---

## Cómo Notion Mapea a ISTQB (ATP/ATS/ATR/TC)

Notion NO tiene "work types" como Jira. TODO es **páginas con relaciones**:

| ISTQB | Jira | Notion |
|-------|------|--------|
| **Story** | Issue type: Story | Página + Type: Story |
| **ATP** (Test Plan) | Issue type: Test Plan | Página + Type: Test Plan |
| **ATS** (Test Set) | Issue type: Test Set | Página + Type: Test Set |
| **ATR** (Test Execution) | Issue type: Test Execution | Página + Type: Test Execution |
| **TC** (Test Case) | Issue type: Test | Página + Type: Test |

**Relaciones en Notion:**
- Story → ATP (relation: "Test Plans")
- ATP → ATS (relation: "Test Sets")
- ATS → TC (relation: "Tests")
- TC → ATR (relation: "Execution")

---

## Estructura BD Mínima para Mañana

Si tu BD NO tiene esto, **agrégalo ahora**:

### Propiedades REQUERIDAS:

1. **Title** (ya existe) — identificador único
2. **Type** (Select property) — valores: Story, Test Plan, Test Set, Test Execution, Test
3. **Status** (Select property) — valores: Open, In Progress, Done, Deferred

### Propiedades RECOMENDADAS:

4. **Description** (Rich Text) — detalles
5. **Severity** (Select) — blocker, critical, normal, minor, trivial
6. **Parent Issue** (Relation) — link a Story/ATP padre
7. **Test Cases** (Relation) — relación 1:N a Tests

---

## Flujo de Uso (Phase por Phase)

### **Phase 1: project-discovery**
- Importa tu BD de Notion con `NOTION_DATABASE_ID=abc123xyz`
- Framework lee todas las páginas
- Detecta Type property y clasifica por tipo
- Salida: Stories + existing Tests mapeados en contexto

### **Phase 2: shift-left-testing**
- Lee Stories descubiertas en Phase 1
- Crea Test Outlines (páginas con Type: Test, Status: Open)
- NO crea ATS/ATP en Notion en este phase (outline-only)

### **Phase 3: sprint-testing**
- Lee Test Outlines
- Enriquece con Steps, Expected Result, Precondition
- Crea Notion Relation: Outline → Story (is-tested-by)

### **Phase 4: test-documentation**
- Lee Outlines enriquecidas de Phase 3
- Genera TC explosion (1:N tests from outlines)
- **Notion-specific**: Crea páginas Type: Test para cada TC
- Crea relaciones: TC → ATS (relation: Tests)
- Crea ATS (Test Set) si no existe

### **Phase 5: test-automation**
- Lee Tests creados en Phase 4
- Asocia @testCase decorators a tests
- (No cambia Notion, solo código)

### **Phase 6: regression-testing**
- Lee Tests con @testCase
- Ejecuta suite
- Actualiza Status en Notion: Open → Done / Failed

---

## Troubleshooting Mañana

| Problema | Solución |
|----------|----------|
| `[NotionAdapter] Database validation failed` | Verifica NOTION_DATABASE_ID y que token tiene acceso |
| `[NotionAdapter] Relation property "is_tested_by" not found` | Crea una relation property en tu BD con ese nombre |
| Type siempre es "Task" | Crea SELECT property llamada "Type" con valores: Story, Test, Test Plan, Test Set, Test Execution |
| Status siempre es "Open" | Crea SELECT property llamada "Status" |
| Tests no se crean | Verifica que adapter tenga permiso para CREATE pages (token needs "update" scope) |

---

## Comandos Mañana

```bash
# Validar conexión Notion
export NOTION_DATABASE_ID="abc123..."
export NOTION_API_TOKEN="secret_..."
bun run tms:check

# Descubrir contexto desde Notion
bun run context:hydrate

# Ver tests existentes en Notion
bun run jira:sync-issues  # (mismo comando, el adapter lo traduce a Notion query)
```

---

## Limitaciones Conocidas (Comparado a Jira)

- ❌ No hay filtros avanzados (tipo JQL) — `fetchIssues()` retorna TODO
- ⚠️ Relaciones son 1:N only (no backwards links automáticas)
- ⚠️ Rich text properties requieren conversión manual (Notion rich_text → texto plano)
- ✅ Todo lo demás: create/update/link/query funciona agnósticamente

---

## Next Steps Mañana

1. **Obtén tu NOTION_DATABASE_ID**
   - Abre tu workspace en notion.so
   - URL = `notion.so/abc123-xyz456-...?v=...`
   - El `abc123-xyz456` es el DATABASE_ID

2. **Crea API token**
   - notion.so/my-integrations
   - New integration → Notion API token
   - Guarda como `NOTION_API_TOKEN`

3. **Verifica estructura BD**
   - ¿Existe "Type" property (Select)?
   - ¿Existe "Status" property (Select)?
   - Si no, agrégalas

4. **Configura framework**
   ```bash
   export NOTION_API_TOKEN="secret_..."
   export NOTION_DATABASE_ID="abc123..."
   bun run tms:check
   ```

5. **Corre proyecto-discovery**
   - `bun run proyecto:discovery` (cuando esté orquestado)
   - O ejecuta `sprint-testing` skill manualmente

6. **Reporta problemas**
   - Si algo falla, revisa `.agents/adapters/notion/NotionAdapter.ts` logs
   - Verifica que relaciones property names sean snake_case: `is_tested_by`, not `is-tested-by`

