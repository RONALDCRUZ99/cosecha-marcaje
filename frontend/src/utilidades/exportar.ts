/**
 * Exportación de tablas a CSV, Excel y PDF. Excel (SheetJS) y PDF (jsPDF) se cargan solo cuando
 * se piden, para no pesar en el arranque de la app.
 */

export interface Columna<T> {
  titulo: string
  valor: (fila: T) => string | number
  /** Alinear a la derecha en el PDF (números). */
  numero?: boolean
}

export interface Exportable<T> {
  nombre: string
  titulo: string
  subtitulo?: string
  columnas: Columna<T>[]
  filas: T[]
  /** Fila final de totales, ya formateada. */
  totales?: (string | number)[]
}

function descargar(contenido: BlobPart, tipo: string, archivo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = archivo
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function matriz<T>(e: Exportable<T>): (string | number)[][] {
  return [
    e.columnas.map((c) => c.titulo),
    ...e.filas.map((f) => e.columnas.map((c) => c.valor(f))),
    ...(e.totales ? [e.totales] : []),
  ]
}

/** CSV con separador «;» y BOM, para que Excel en español lo abra bien. */
export function aCsv<T>(e: Exportable<T>): string {
  const celda = (v: string | number) => {
    const texto = String(v)
    return /[;"\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
  }
  return matriz(e)
    .map((fila) => fila.map(celda).join(';'))
    .join('\r\n')
}

export function exportarCsv<T>(e: Exportable<T>) {
  descargar(`﻿${aCsv(e)}`, 'text/csv;charset=utf-8', `${e.nombre}.csv`)
}

export async function exportarExcel<T>(e: Exportable<T>) {
  const XLSX = await import('xlsx')
  const hoja = XLSX.utils.aoa_to_sheet(matriz(e))
  hoja['!cols'] = e.columnas.map((c) => ({ wch: Math.max(c.titulo.length + 2, 12) }))
  const libro = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(libro, hoja, e.titulo.slice(0, 31))
  const datos = XLSX.write(libro, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
  descargar(
    datos,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `${e.nombre}.xlsx`,
  )
}

export async function exportarPdf<T>(e: Exportable<T>) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(e.titulo, 40, 40)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  if (e.subtitulo) doc.text(e.subtitulo, 40, 56)
  const [cabecera, ...cuerpo] = matriz(e)
  const pie = e.totales ? [cuerpo.pop() ?? []] : undefined
  autoTable(doc, {
    startY: 70,
    head: [cabecera ?? []],
    body: cuerpo,
    ...(pie ? { foot: pie } : {}),
    styles: { fontSize: 8, cellPadding: 4, textColor: [35, 31, 26], lineColor: [221, 207, 188] },
    headStyles: { fillColor: [232, 220, 203], textColor: [35, 31, 26], fontStyle: 'bold' },
    footStyles: { fillColor: [242, 232, 220], textColor: [35, 31, 26], fontStyle: 'bold' },
    columnStyles: Object.fromEntries(
      e.columnas.map((c, i) => [i, { halign: c.numero ? 'right' : 'left' }]),
    ),
    theme: 'grid',
  })
  doc.save(`${e.nombre}.pdf`)
}
