import { IpcMain, BrowserWindow } from 'electron'
import { spawn } from 'child_process'
import { getBinPath } from './bin-path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs'
import { join, parse } from 'path'

export function registerDocConvertHandlers(ipcMain: IpcMain) {
  ipcMain.handle('doc:img-to-pdf', async (event, imagePaths: string[], outputPath: string, options: { pageSize: string }) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    try {
      const sharp = require('sharp')
      const PDFDocument = require('pdfkit')
      const fs = require('fs')

      const doc = new PDFDocument({ autoFirstPage: false })
      const stream = fs.createWriteStream(outputPath)
      doc.pipe(stream)

      const total = imagePaths.length
      for (let i = 0; i < total; i++) {
        sender.webContents.send('doc:progress', ((i + 1) / total) * 100, `处理第 ${i + 1}/${total} 张图片`)

        const metadata = await sharp(imagePaths[i]).metadata()
        const imgWidth = metadata.width || 595
        const imgHeight = metadata.height || 842

        let pageWidth: number, pageHeight: number
        if (options.pageSize === 'a4') {
          pageWidth = 595.28
          pageHeight = 841.89
        } else if (options.pageSize === 'a3') {
          pageWidth = 841.89
          pageHeight = 1190.55
        } else if (options.pageSize === 'letter') {
          pageWidth = 612
          pageHeight = 792
        } else {
          pageWidth = imgWidth * 0.75
          pageHeight = imgHeight * 0.75
        }

        doc.addPage({ size: [pageWidth, pageHeight] })

        if (options.pageSize === 'auto') {
          doc.image(imagePaths[i], 0, 0, { width: pageWidth, height: pageHeight })
        } else {
          const scale = Math.min(pageWidth / imgWidth, pageHeight / imgHeight)
          const w = imgWidth * scale
          const h = imgHeight * scale
          const x = (pageWidth - w) / 2
          const y = (pageHeight - h) / 2
          doc.image(imagePaths[i], x, y, { width: w, height: h })
        }
      }

      doc.end()

      await new Promise<void>((resolve) => stream.on('finish', resolve))
      return { success: true, outputPath }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('doc:pdf-to-img', async (event, pdfPath: string, outputDir: string, options: { format: string; dpi: number }) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    try {
      if (!existsSync(outputDir)) {
        mkdirSync(outputDir, { recursive: true })
      }

      const ffmpegPath = getBinPath('ffmpeg')
      const parsed = parse(pdfPath)
      const ext = options.format || 'png'
      const dpi = options.dpi || 150
      const scale = dpi / 72

      // 使用 sharp + pdf 渲染（通过 poppler/mutool 或 ffmpeg）
      // 备用方案：用 sharp 直接读取 PDF 页面（sharp 支持 PDF 输入）
      const sharp = require('sharp')

      // sharp 支持读取 PDF，但需要设置密度
      const pdfBuffer = readFileSync(pdfPath)
      const pdfInfo = await sharp(pdfBuffer, { density: dpi }).metadata()
      const pageCount = pdfInfo.pages || 1

      for (let page = 0; page < pageCount; page++) {
        sender.webContents.send('doc:progress', ((page + 1) / pageCount) * 100, `导出第 ${page + 1}/${pageCount} 页`)

        const outputFile = join(outputDir, `${parsed.name}_第${page + 1}页.${ext}`)

        await sharp(pdfBuffer, { density: dpi, page })
          .toFormat(ext as any, { quality: 95 })
          .toFile(outputFile)
      }

      return { success: true, pageCount }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('doc:pdf-to-word', async (event, pdfPath: string, outputPath: string) => {
    const sender = BrowserWindow.fromWebContents(event.sender)
    if (!sender) return { success: false, error: '窗口已关闭' }

    try {
      const sharp = require('sharp')
      const { createWorker } = require('tesseract.js')

      sender.webContents.send('doc:progress', 10, '读取PDF...')

      const pdfBuffer = readFileSync(pdfPath)
      const pdfInfo = await sharp(pdfBuffer, { density: 150 }).metadata()
      const pageCount = pdfInfo.pages || 1

      let fullText = ''

      for (let page = 0; page < pageCount; page++) {
        sender.webContents.send('doc:progress', 10 + ((page + 1) / pageCount) * 80, `识别第 ${page + 1}/${pageCount} 页文字`)

        // 将每页渲染为图片后OCR
        const pageBuffer = await sharp(pdfBuffer, { density: 150, page })
          .png()
          .toBuffer()

        const worker = await createWorker('chi_sim+eng')
        const { data: { text } } = await worker.recognize(pageBuffer)
        await worker.terminate()

        fullText += text + '\n\n--- 第 ' + (page + 1) + ' 页 ---\n\n'
      }

      sender.webContents.send('doc:progress', 95, '生成Word文档...')

      // 生成简单的 docx（使用 XML 方式）
      const docxContent = generateDocx(fullText)
      writeFileSync(outputPath, docxContent)

      return { success: true, outputPath }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  })
}

function generateDocx(text: string): Buffer {
  // 生成最简单的 docx（本质上是 zip 包含 XML）
  // 使用纯文本导出为替代方案（.docx 需要 archiver 库）
  // 这里先输出为带格式的纯文本，后续可集成 docx 库
  const AdmZip = require('adm-zip')
  const zip = new AdmZip()

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

  const paragraphs = text.split('\n').map(line => {
    const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    return `<w:p><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`
  }).join('')

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${paragraphs}</w:body>
</w:document>`

  const wordRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>`

  zip.addFile('[Content_Types].xml', Buffer.from(contentTypes, 'utf-8'))
  zip.addFile('_rels/.rels', Buffer.from(rels, 'utf-8'))
  zip.addFile('word/document.xml', Buffer.from(document, 'utf-8'))
  zip.addFile('word/_rels/document.xml.rels', Buffer.from(wordRels, 'utf-8'))

  return zip.toBuffer()
}
