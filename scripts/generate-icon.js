// 从 build/icon.png 生成 Windows 安装器需要的 build/icon.ico
// electron-builder 的 nsis installerIcon/uninstallerIcon 需要 .ico 格式
const fs = require('fs')
const path = require('path')
const pngToIco = require('png-to-ico').default
const sharp = require('sharp')

const BUILD_DIR = path.join(__dirname, '..', 'build')
const PNG_PATH = path.join(BUILD_DIR, 'icon.png')
const ICO_PATH = path.join(BUILD_DIR, 'icon.ico')

async function main() {
  if (!fs.existsSync(PNG_PATH)) {
    console.error('未找到 build/icon.png，跳过 .ico 生成')
    return
  }

  // 先生成多个尺寸的 PNG buffer，再合成多分辨率 .ico
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const buffers = await Promise.all(
    sizes.map(size => sharp(PNG_PATH).resize(size, size).png().toBuffer())
  )

  const ico = await pngToIco(buffers)
  fs.writeFileSync(ICO_PATH, ico)
  console.log(`已生成 ${ICO_PATH}（含尺寸：${sizes.join(', ')}）`)
}

main().catch(err => {
  console.error('生成 .ico 失败：', err.message)
  process.exit(1)
})
