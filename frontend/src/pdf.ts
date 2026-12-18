import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { parse, parseRotation, type Cell, type Stop } from './schedule'
GlobalWorkerOptions.workerSrc = worker
export async function readSchedule(file: File) {
  const task = getDocument({
    data: await file.arrayBuffer(),
    useSystemFonts: true,
  })
  try {
    const doc = await task.promise
    if (doc.numPages > 10) throw Error()
    const rows: Stop[] = []
    let skipped = 0
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const viewport = page.getViewport({ scale: 1 })
      const cells: Cell[] = []
      for (const item of (await page.getTextContent()).items) {
        if (!('str' in item) || !item.str.trim()) continue
        const [x, y] = viewport.convertToViewportPoint(
          item.transform[4],
          item.transform[5],
        )
        cells.push({ x, y, text: item.str.trim() })
      }
      const result = parseRotation(cells) ?? parse(cells)
      rows.push(...result.rows)
      skipped += result.skipped
    }
    if (!rows.length) throw Error()
    return { rows, skipped }
  } finally {
    await task.destroy()
  }
}
