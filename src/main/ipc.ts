import { ipcMain } from 'electron'
import type { IpcChannel, IpcContract } from '../shared/ipc'
import { log } from './log'
import { isTrustedSender } from './security'

type Handler<C extends IpcChannel> = (
  ...args: IpcContract[C]['args']
) => IpcContract[C]['result'] | Promise<IpcContract[C]['result']>

export function createHandle(getMainWebContentsId: () => number | undefined, appUrl: string) {
  return function handle<C extends IpcChannel>(channel: C, fn: Handler<C>): void {
    ipcMain.handle(channel, (event, ...args) => {
      const frame = event.senderFrame
      const sender = {
        webContentsId: event.sender.id,
        isMainFrame: frame !== null && frame === event.sender.mainFrame,
        frameUrl: frame?.url ?? ''
      }
      if (!isTrustedSender(sender, getMainWebContentsId(), appUrl)) {
        log.warn(`IPC rejected: ${channel} from ${sender.frameUrl || 'unknown frame'}`)
        throw new Error('Unauthorized IPC sender')
      }
      return fn(...(args as IpcContract[C]['args']))
    })
  }
}
