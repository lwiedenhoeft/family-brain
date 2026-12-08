import type { FamilyBrainApi } from '../shared/ipc'

declare global {
  interface Window {
    api: FamilyBrainApi
  }
}
