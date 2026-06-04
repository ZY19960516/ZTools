import { join } from 'path'
import { app } from 'electron'

export function getBinPath(name: string): string {
  const isDev = !app.isPackaged
  const basePath = isDev
    ? join(app.getAppPath(), 'resources', 'bin')
    : join(process.resourcesPath, 'bin')

  const ext = process.platform === 'win32' ? '.exe' : ''
  return join(basePath, `${name}${ext}`)
}

export function getModelPath(modelName: string): string {
  const isDev = !app.isPackaged
  const basePath = isDev
    ? join(app.getAppPath(), 'resources', 'models')
    : join(process.resourcesPath, 'models')

  return join(basePath, modelName)
}
