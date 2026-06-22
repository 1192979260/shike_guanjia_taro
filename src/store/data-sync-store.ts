import { create } from 'zustand'

interface DataSyncState {
  refreshVersion: number
  markDataDirty: () => void
}

export const useDataSyncStore = create<DataSyncState>((set) => ({
  refreshVersion: 0,
  markDataDirty() {
    set((state) => ({ refreshVersion: state.refreshVersion + 1 }))
  }
}))
