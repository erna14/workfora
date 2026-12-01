import { useCallback, useState } from 'react'

export type EditorMode = 'create' | 'edit' | 'view' | null

export function useEditorDrawer<T>() {
  const [mode, setMode] = useState<EditorMode>(null)
  const [selected, setSelected] = useState<T | null>(null)

  const open = useCallback((next: EditorMode, entity: T | null = null) => {
    setSelected(entity)
    setMode(next)
  }, [])

  const close = useCallback(() => {
    setMode(null)
    setSelected(null)
  }, [])

  return {
    mode,
    selected,
    opened: mode != null,
    open,
    close,
    isCreate: mode === 'create',
    isEdit: mode === 'edit',
    isView: mode === 'view',
  }
}
