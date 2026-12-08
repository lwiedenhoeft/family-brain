const SYNC_FOLDER = /^(dropbox.*|onedrive.*|google drive|my drive|googledrive|icloud ?drive|icloud~.*|mobile documents|synologydrive|synology drive|nextcloud|owncloud)$/i

/** Name of the sync service folder `path` lives in, if any. Heuristic by folder name. */
export function findSyncFolder(path: string): string | undefined {
  return path.split(/[\\/]+/).find((segment) => SYNC_FOLDER.test(segment))
}
