import { SHEET_NAMES, type SheetName } from '@/Config/schema'
import type { SheetMatrix } from '@/Repository/WorkbookRepositoryInterface'
import type { TabAccess } from '@/Store/TabAccess'
import type { WorkbookTabs } from '@/Store/workbookStore'

/** A private workbook snapshot used by a single CLI invocation. */
export class SnapshotTabAccess implements TabAccess {
  private readonly tabs: WorkbookTabs
  private readonly changed = new Set<SheetName>()

  constructor(loaded: WorkbookTabs) {
    this.tabs = Object.fromEntries(
      SHEET_NAMES.map((sheet) => [sheet, loaded[sheet].map((row) => [...row])]),
    ) as WorkbookTabs
  }

  getTab(sheet: SheetName): SheetMatrix {
    return this.tabs[sheet]
  }

  mutateTab(sheet: SheetName, mutate: (matrix: SheetMatrix) => SheetMatrix): void {
    this.tabs[sheet] = mutate(this.tabs[sheet])
    this.changed.add(sheet)
  }

  changedSheets(): SheetName[] {
    return [...this.changed]
  }
}
