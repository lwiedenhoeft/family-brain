import { expect, test } from 'vitest'
import { findSyncFolder } from './sync-folder'

test.each([
  ['C:\\Users\\Anna\\Dropbox\\family-brain', 'Dropbox'],
  ['C:\\Users\\Anna\\OneDrive - Firma\\data', 'OneDrive - Firma'],
  ['/home/anna/Google Drive/fb', 'Google Drive'],
  ['G:\\My Drive\\fb', 'My Drive'],
  ['C:\\Users\\Anna\\iCloudDrive\\fb', 'iCloudDrive'],
  ['/home/lars/SynologyDrive/Workspace', 'SynologyDrive'],
  ['/home/anna/Nextcloud/fb', 'Nextcloud'],
  ['/home/anna/ownCloud/fb', 'ownCloud']
])('%s → %s', (path, expected) => {
  expect(findSyncFolder(path)).toBe(expected)
})

test.each(['C:\\Users\\Anna\\AppData\\Roaming\\Family Brain', '/home/anna/.config/Family Brain'])('%s → none', (path) => {
  expect(findSyncFolder(path)).toBeUndefined()
})
