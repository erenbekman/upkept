import { DATA_VERSION } from '~/db/schema'

const TABLES = ['app_meta', 'habits', 'reason_tags', 'entries'] as const

// Column names get interpolated into INSERT SQL, and import data can come from
// the network (sync). Whitelist identifiers per table so a crafted key can't
// inject SQL; unknown keys are dropped. Values are always parameterized.
const COLUMNS: Record<string, Set<string>> = {
  app_meta: new Set(['key', 'value']),
  habits: new Set(['id', 'user_id', 'name', 'target_desc', 'color', 'icon', 'days', 'goal', 'unit', 'kind', 'group_name', 'health_metric', 'sort_order', 'active', 'created_at']),
  reason_tags: new Set(['id', 'user_id', 'name', 'sort_order']),
  entries: new Set(['id', 'user_id', 'habit_id', 'date', 'status', 'reason_tag_id', 'amount', 'note', 'created_at']),
}

export interface Backup {
  schema_version: number
  exported_at: string
  tables: Record<string, Record<string, any>[]>
}

function compact(row: Record<string, any>) {
  return Object.fromEntries(Object.entries(row).filter(([k, v]) => v !== null && !(k === 'user_id' && v === 1)))
}

export function useBackup() {
  const db = useDb()

  async function exportAll(): Promise<Backup> {
    const tables: Record<string, Record<string, any>[]> = {}
    for (const t of TABLES) tables[t] = await db.query(`SELECT * FROM ${t}`)
    tables.entries = tables.entries.map(compact)
    return { schema_version: DATA_VERSION, exported_at: new Date().toISOString(), tables }
  }

  // Overwrites everything. Preserves ids so FK links stay intact.
  async function importAll(data: Backup, keepHealthLinks = false) {
    if (!data?.tables) throw new Error(t('settings.invalidBackup'))
    if ((Number(data.schema_version) || 1) > DATA_VERSION) throw new Error(t('settings.newerBackup'))
    const linked = keepHealthLinks
      ? await db.query<{ id: number; health_metric: string }>('SELECT id, health_metric FROM habits WHERE health_metric IS NOT NULL')
      : []
    const links = new Map(linked.map(h => [h.id, h.health_metric]))
    const set = ['entries', 'habits', 'reason_tags', 'app_meta'].map(t => ({ statement: `DELETE FROM ${t}`, values: [] as any[] }))
    for (const t of TABLES) {
      for (const source of data.tables[t] ?? []) {
        const row = t === 'habits' && !('health_metric' in source) && links.has(source.id)
          ? { ...source, health_metric: links.get(source.id) }
          : source
        const cols = Object.keys(row).filter(c => COLUMNS[t].has(c))
        if (!cols.length) continue
        set.push({
          statement: `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          values: cols.map(c => row[c]),
        })
      }
    }
    await db.replaceAll(set)
  }

  return { exportAll, importAll }
}
