import { formatDate, formatQtyNumber, formatQtyWithUnit, formatTZS, printHtmlDocument } from './format.js';

// ============================================================================
// PURE-JS BINARY PDF 1.4 GENERATOR (ZERO EXTERNAL DEPENDENCIES, 100% OFFLINE)
// Generates crisp, multi-page A4 Landscape PDF documents with exact byte xrefs
// for Downloading and Sharing Missing Ordered Products reports.
// ============================================================================

const PAGE_W = 842; // A4 Landscape width in pt
const PAGE_H = 595; // A4 Landscape height in pt
const MARGIN_X = 36;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 770pt

function sanitizePdfText(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00D7/g, 'x')
    .replace(/\u2192/g, '->')
    .replace(/\u2022/g, '*')
    .replace(/\u00B7/g, '|')
    .replace(/\u2713|\u2714/g, 'OK')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfStr(value) {
  const clean = sanitizePdfText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  return `(${clean})`;
}

// Approximate character width in Helvetica (average ~0.52 * fontSize)
function approxTextWidth(text, fontSize, bold = false) {
  const clean = sanitizePdfText(text);
  let w = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if ('ilIjtf.,:;!|\' '.includes(ch)) w += 0.28;
    else if ('mwMW@%#'.includes(ch)) w += 0.82;
    else if (ch >= 'A' && ch <= 'Z') w += 0.66;
    else if (ch >= '0' && ch <= '9') w += 0.56;
    else w += 0.52;
  }
  return w * fontSize * (bold ? 1.05 : 1.0);
}

function truncateText(text, maxWidth, fontSize, bold = false) {
  const clean = sanitizePdfText(text);
  if (approxTextWidth(clean, fontSize, bold) <= maxWidth) return clean;
  let out = clean;
  while (out.length > 3 && approxTextWidth(`${out}...`, fontSize, bold) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trim()}...`;
}

function wrapText(text, maxWidth, fontSize, maxLines = 2, bold = false) {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  if (approxTextWidth(clean, fontSize, bold) <= maxWidth) return [clean];

  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (approxTextWidth(candidate, fontSize, bold) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(truncateText(word, maxWidth, fontSize, bold));
        current = '';
      }
      if (lines.length === maxLines - 1) break;
    }
  }

  const usedWordCount = lines.join(' ').split(' ').filter(Boolean).length;
  if (lines.length < maxLines) {
    const remainder = words.slice(usedWordCount).join(' ');
    if (remainder) {
      lines.push(truncateText(remainder, maxWidth, fontSize, bold));
    } else if (current && !lines.includes(current)) {
      lines.push(truncateText(current, maxWidth, fontSize, bold));
    }
  }

  return lines.length ? lines.slice(0, maxLines) : [truncateText(clean, maxWidth, fontSize, bold)];
}

function drawRect(ops, x, yTop, w, h, fillRgb = null, strokeRgb = null, lineWidth = 0.6) {
  const yBottom = PAGE_H - yTop - h;
  ops.push('q');
  if (fillRgb) ops.push(`${fillRgb} rg`);
  if (strokeRgb) {
    ops.push(`${strokeRgb} RG`);
    ops.push(`${lineWidth} w`);
  }
  ops.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
  if (fillRgb && strokeRgb) ops.push('B');
  else if (fillRgb) ops.push('f');
  else if (strokeRgb) ops.push('S');
  ops.push('Q');
}

function drawLine(ops, x1, yTop1, x2, yTop2, strokeRgb = '0.80 0.84 0.88', lineWidth = 0.6) {
  const y1 = PAGE_H - yTop1;
  const y2 = PAGE_H - yTop2;
  ops.push(`q ${strokeRgb} RG ${lineWidth} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`);
}

function drawText(ops, text, x, yTop, fontSize = 9, options = {}) {
  const { bold = false, rgb = '0.06 0.09 0.16', align = 'left', maxWidth = null } = options;
  const font = bold ? '/F2' : '/F1';
  const rendered = maxWidth ? truncateText(text, maxWidth, fontSize, bold) : sanitizePdfText(text);
  let tx = x;
  if (align === 'right') {
    tx = x - approxTextWidth(rendered, fontSize, bold);
  } else if (align === 'center') {
    tx = x - approxTextWidth(rendered, fontSize, bold) / 2;
  }
  const ty = PAGE_H - yTop;
  ops.push(`BT ${font} ${fontSize} Tf ${rgb} rg ${tx.toFixed(2)} ${ty.toFixed(2)} Td ${pdfStr(rendered)} Tj ET`);
}

function assemblePdfDocument(pageStreams) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushStr = (s) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };

  // Object numbering:
  // 1: Catalog, 2: Pages, 3: Font Helvetica (/F1), 4: Font Helvetica-Bold (/F2)
  // For each page i (0..N-1):
  //   pageObjId = 5 + i*2
  //   streamObjId = 6 + i*2
  const totalObjects = 4 + pageStreams.length * 2;
  const xrefOffsets = new Array(totalObjects + 1).fill(0);

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const writeObj = (objNum, bodyStr) => {
    xrefOffsets[objNum] = offset;
    pushStr(`${objNum} 0 obj\n${bodyStr}\nendobj\n`);
  };

  const pageKids = pageStreams.map((_, idx) => `${5 + idx * 2} 0 R`).join(' ');
  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObj(2, `<< /Type /Pages /Kids [${pageKids}] /Count ${pageStreams.length} >>`);
  writeObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  pageStreams.forEach((streamContent, idx) => {
    const pageObjId = 5 + idx * 2;
    const streamObjId = 6 + idx * 2;
    const streamBytes = encoder.encode(streamContent);

    writeObj(
      pageObjId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjId} 0 R >>`
    );

    xrefOffsets[streamObjId] = offset;
    pushStr(`${streamObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    chunks.push(streamBytes);
    offset += streamBytes.length;
    pushStr('\nendstream\nendobj\n');
  });

  const xrefStart = offset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i <= totalObjects; i++) {
    pushStr(`${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  const combined = new Uint8Array(offset);
  let pos = 0;
  for (const chunk of chunks) {
    combined.set(chunk, pos);
    pos += chunk.length;
  }
  return new Blob([combined], { type: 'application/pdf' });
}

export function buildMissingOrderedProductsText({ items = [], shopSettings = {}, filterLabel = '', t = (s) => s }) {
  const shopName = shopSettings?.shop_name || 'KAMPANGO PHONES AND ELECTRONICS';
  const totalUnits = items.reduce((s, it) => s + Number(it.missing_quantity || 0), 0);
  const totalValue = items.reduce((s, it) => s + Number(it.missing_value || 0), 0);

  const lines = [
    `================================`,
    shopName,
    t('MISSING ORDERED PRODUCTS REPORT'),
    `${t('Generated:')} ${formatDate(new Date().toISOString(), true)}`,
    filterLabel ? `${t('Filter:')} ${filterLabel}` : null,
    `--------------------------------`,
    ...items.map((it, idx) => {
      const unit = it.unit_snapshot || it.unit || 'piece';
      return (
        `${idx + 1}. ${it.product_name_snapshot || it.product_name} (${it.sku_snapshot || it.sku || '-'})\n` +
        `   ${t('Order:')} ${it.purchase_reference || '-'} | ${t('Supplier:')} ${it.supplier_name || '-'}\n` +
        `   ${t('Ordered:')} ${formatQtyWithUnit(it.ordered_quantity, unit)} | ` +
        `${t('Arrived:')} ${formatQtyWithUnit(it.received_quantity, unit)} | ` +
        `${t('Missing:')} ${formatQtyWithUnit(it.missing_quantity, unit)} (${formatTZS(it.missing_value)})`
      );
    }),
    `--------------------------------`,
    `${t('Missing Line Items:')} ${items.length}`,
    `${t('Total Missing Units:')} ${formatQtyNumber(totalUnits)}`,
    `${t('Total Missing Value:')} ${formatTZS(totalValue)}`,
    `================================`,
  ];

  return lines.filter(Boolean).join('\n');
}

export function buildMissingProductsPdf({
  items = [],
  shopSettings = {},
  filterLabel = '',
  orderRef = '',
  t = (s) => s,
}) {
  const shopName = shopSettings?.shop_name || 'KAMPANGO PHONES AND ELECTRONICS';
  const shopAddress = shopSettings?.shop_address || 'Dar es Salaam, Tanzania';
  const contactPhone = shopSettings?.contact_phone || '';
  const tinNumber = shopSettings?.tin_number || '';
  const generatedStr = formatDate(new Date().toISOString(), true);

  const totalUnits = items.reduce((s, it) => s + Number(it.missing_quantity || 0), 0);
  const totalValue = items.reduce((s, it) => s + Number(it.missing_value || 0), 0);
  const unresolvedCount = items.filter((it) => it.status !== 'resolved').length;

  // Table column layout summing to CONTENT_W = 770pt
  const cols = [
    { key: 'num', label: '#', w: 26, align: 'left' },
    { key: 'order', label: t('Order / Date'), w: 86, align: 'left' },
    { key: 'supplier', label: t('Supplier'), w: 124, align: 'left' },
    { key: 'product', label: t('Product & SKU'), w: 194, align: 'left' },
    { key: 'ordered', label: t('Ordered'), w: 55, align: 'right' },
    { key: 'arrived', label: t('Arrived'), w: 55, align: 'right' },
    { key: 'missing', label: t('Missing'), w: 60, align: 'right' },
    { key: 'cost', label: t('Unit Cost'), w: 82, align: 'right' },
    { key: 'value', label: t('Missing Value'), w: 88, align: 'right' },
  ];

  const colX = [];
  let cx = MARGIN_X;
  for (const col of cols) {
    colX.push(cx);
    cx += col.w;
  }

  const pageOpsList = [];
  let ops = [];
  let y = 0;

  const drawHeader = (isFirstPage) => {
    // Brand dark header banner
    drawRect(ops, 0, 0, PAGE_W, 66, '0.06 0.09 0.16');
    drawRect(ops, 0, 66, PAGE_W, 4, '0.816 0.455 0.380');

    drawText(ops, shopName, MARGIN_X, 26, 14, { bold: true, rgb: '1 1 1' });
    const subParts = [shopAddress, contactPhone ? `${t('Tel:')} ${contactPhone}` : '', tinNumber ? `TIN: ${tinNumber}` : ''].filter(Boolean);
    drawText(ops, subParts.join('  |  '), MARGIN_X, 42, 8.5, { rgb: '0.80 0.84 0.88' });
    drawText(ops, t('Digital Store Management Portal'), MARGIN_X, 55, 8, { rgb: '0.58 0.64 0.72' });

    const docTitle = orderRef
      ? t('MISSING ORDERED PRODUCTS ({ref})', { ref: orderRef })
      : t('MISSING ORDERED PRODUCTS REPORT');
    drawText(ops, docTitle, PAGE_W - MARGIN_X, 28, 12, { bold: true, rgb: '1 1 1', align: 'right' });
    drawText(ops, `${t('Generated:')} ${generatedStr}`, PAGE_W - MARGIN_X, 44, 8.5, { rgb: '0.80 0.84 0.88', align: 'right' });
    if (filterLabel) {
      drawText(ops, filterLabel, PAGE_W - MARGIN_X, 56, 8, { rgb: '0.95 0.75 0.68', align: 'right' });
    }

    y = 84;

    if (isFirstPage) {
      // 3 KPI summary cards
      const cardGap = 12;
      const cardW = (CONTENT_W - cardGap * 2) / 3;
      const cardH = 44;

      // Card 1: Missing Items
      drawRect(ops, MARGIN_X, y, cardW, cardH, '0.97 0.98 0.99', '0.84 0.87 0.91', 0.8);
      drawText(ops, t('Missing Product Lines'), MARGIN_X + 12, y + 15, 8, { bold: true, rgb: '0.39 0.45 0.55' });
      drawText(
        ops,
        `${items.length} (${unresolvedCount} ${t('Unresolved')})`,
        MARGIN_X + 12,
        y + 34,
        12,
        { bold: true, rgb: '0.06 0.09 0.16' }
      );

      // Card 2: Total Missing Units
      const c2x = MARGIN_X + cardW + cardGap;
      drawRect(ops, c2x, y, cardW, cardH, '0.99 0.97 0.94', '0.95 0.78 0.52', 0.8);
      drawText(ops, t('Total Missing Units'), c2x + 12, y + 15, 8, { bold: true, rgb: '0.68 0.35 0.05' });
      drawText(ops, formatQtyNumber(totalUnits), c2x + 12, y + 34, 13, { bold: true, rgb: '0.72 0.25 0.05' });

      // Card 3: Total Missing Value
      const c3x = c2x + cardW + cardGap;
      drawRect(ops, c3x, y, cardW, cardH, '0.99 0.95 0.95', '0.94 0.68 0.68', 0.8);
      drawText(ops, t('Total Missing Value (TZS)'), c3x + 12, y + 15, 8, { bold: true, rgb: '0.72 0.11 0.11' });
      drawText(ops, formatTZS(totalValue), c3x + 12, y + 34, 13, { bold: true, rgb: '0.72 0.11 0.11' });

      y += cardH + 14;
    }

    // Table Header Bar
    drawRect(ops, MARGIN_X, y, CONTENT_W, 24, '0.12 0.16 0.23');
    cols.forEach((col, i) => {
      const tx = col.align === 'right' ? colX[i] + col.w - 6 : colX[i] + 6;
      drawText(ops, col.label, tx, y + 15, 8.2, {
        bold: true,
        rgb: '1 1 1',
        align: col.align,
        maxWidth: col.w - 10,
      });
    });
    y += 24;
  };

  const startNewPage = (isFirstPage) => {
    if (!isFirstPage) {
      pageOpsList.push(ops);
      ops = [];
    }
    drawHeader(isFirstPage);
  };

  startNewPage(true);

  if (items.length === 0) {
    drawRect(ops, MARGIN_X, y, CONTENT_W, 38, '0.98 0.99 1.0', '0.85 0.88 0.92');
    drawText(ops, t('No missing ordered products recorded for this filter.'), PAGE_W / 2, y + 23, 10, {
      rgb: '0.39 0.45 0.55',
      align: 'center',
    });
    y += 46;
  } else {
    items.forEach((item, idx) => {
      const prodName = item.product_name_snapshot || item.product_name || '-';
      const sku = item.sku_snapshot || item.sku || '';
      const unit = item.unit_snapshot || item.unit || 'piece';
      const statusTag = item.status === 'resolved' ? `[${t('RESOLVED')}]` : `[${t('MISSING')}]`;
      const prodLines = wrapText(prodName, cols[3].w - 12, 8.4, 2, true);
      const supLines = wrapText(item.supplier_name || '-', cols[2].w - 12, 8.2, 2, false);
      const subDetail = [sku ? `SKU: ${sku}` : '', statusTag, item.notes ? item.notes : ''].filter(Boolean).join(' | ');
      const rowHeight = Math.max(30, Math.max(prodLines.length, supLines.length) * 11 + 14);

      if (y + rowHeight > PAGE_H - 70) {
        startNewPage(false);
      }

      const bgRgb = idx % 2 === 1 ? '0.97 0.98 0.99' : '1 1 1';
      drawRect(ops, MARGIN_X, y, CONTENT_W, rowHeight, bgRgb, '0.88 0.90 0.93', 0.4);

      // Col 0: #
      drawText(ops, String(idx + 1), colX[0] + 6, y + 14, 8.2, { rgb: '0.39 0.45 0.55' });

      // Col 1: Order Ref & Date
      drawText(ops, item.purchase_reference || '-', colX[1] + 6, y + 13, 8.4, {
        bold: true,
        rgb: '0.11 0.30 0.65',
        maxWidth: cols[1].w - 10,
      });
      drawText(ops, formatDate(item.purchase_date || item.created_at), colX[1] + 6, y + 24, 7.5, {
        rgb: '0.45 0.51 0.59',
        maxWidth: cols[1].w - 10,
      });

      // Col 2: Supplier & Phone
      supLines.forEach((line, li) => {
        drawText(ops, line, colX[2] + 6, y + 13 + li * 10.5, 8.2, {
          bold: li === 0,
          rgb: '0.06 0.09 0.16',
          maxWidth: cols[2].w - 10,
        });
      });
      if (item.supplier_phone && supLines.length === 1) {
        drawText(ops, item.supplier_phone, colX[2] + 6, y + 24, 7.4, {
          rgb: '0.45 0.51 0.59',
          maxWidth: cols[2].w - 10,
        });
      }

      // Col 3: Product & SKU
      prodLines.forEach((line, li) => {
        drawText(ops, line, colX[3] + 6, y + 13 + li * 10.5, 8.4, {
          bold: true,
          rgb: '0.06 0.09 0.16',
          maxWidth: cols[3].w - 10,
        });
      });
      drawText(ops, subDetail, colX[3] + 6, y + 13 + prodLines.length * 10.5, 7.2, {
        rgb: item.status === 'resolved' ? '0.05 0.50 0.30' : '0.45 0.51 0.59',
        maxWidth: cols[3].w - 10,
      });

      // Col 4: Ordered
      drawText(ops, formatQtyWithUnit(item.ordered_quantity, unit), colX[4] + cols[4].w - 6, y + 15, 8.2, {
        align: 'right',
        rgb: '0.15 0.20 0.28',
      });

      // Col 5: Arrived
      drawText(ops, formatQtyWithUnit(item.received_quantity, unit), colX[5] + cols[5].w - 6, y + 15, 8.2, {
        align: 'right',
        rgb: '0.05 0.48 0.30',
      });

      // Col 6: Missing
      drawText(ops, formatQtyWithUnit(item.missing_quantity, unit), colX[6] + cols[6].w - 6, y + 15, 8.6, {
        bold: true,
        align: 'right',
        rgb: item.status === 'resolved' ? '0.05 0.48 0.30' : '0.75 0.10 0.10',
      });

      // Col 7: Unit Cost
      drawText(ops, formatTZS(item.unit_purchase_price), colX[7] + cols[7].w - 6, y + 15, 8.1, {
        align: 'right',
        rgb: '0.28 0.34 0.42',
      });

      // Col 8: Missing Value
      drawText(ops, formatTZS(item.missing_value), colX[8] + cols[8].w - 6, y + 15, 8.5, {
        bold: true,
        align: 'right',
        rgb: item.status === 'resolved' ? '0.28 0.34 0.42' : '0.75 0.10 0.10',
      });

      y += rowHeight;
    });

    // Grand Total Row
    if (y + 30 > PAGE_H - 72) {
      startNewPage(false);
    }
    drawRect(ops, MARGIN_X, y, CONTENT_W, 26, '0.95 0.96 0.98', '0.58 0.64 0.72', 0.8);
    drawText(ops, t('GRAND TOTAL (MISSING ORDERED PRODUCTS)'), MARGIN_X + 10, y + 16, 8.8, {
      bold: true,
      rgb: '0.06 0.09 0.16',
    });
    drawText(ops, formatQtyNumber(totalUnits), colX[6] + cols[6].w - 6, y + 16, 9.2, {
      bold: true,
      align: 'right',
      rgb: '0.75 0.10 0.10',
    });
    drawText(ops, formatTZS(totalValue), colX[8] + cols[8].w - 6, y + 16, 9.2, {
      bold: true,
      align: 'right',
      rgb: '0.75 0.10 0.10',
    });
    y += 38;
  }

  // Signature block on last page
  if (y + 44 > PAGE_H - 42) {
    startNewPage(false);
  }
  const sigW = 220;
  drawLine(ops, MARGIN_X, y + 22, MARGIN_X + sigW, y + 22, '0.58 0.64 0.72', 0.7);
  drawText(ops, t('Prepared / Verified By (Shop Admin)'), MARGIN_X, y + 34, 8, { rgb: '0.39 0.45 0.55' });

  const sig2X = PAGE_W - MARGIN_X - sigW;
  drawLine(ops, sig2X, y + 22, sig2X + sigW, y + 22, '0.58 0.64 0.72', 0.7);
  drawText(ops, t('Supplier Acknowledgement & Signature'), sig2X, y + 34, 8, { rgb: '0.39 0.45 0.55' });

  pageOpsList.push(ops);

  // Add page footer + Page X of N to every page
  const totalPages = pageOpsList.length;
  const finalizedStreams = pageOpsList.map((pOps, idx) => {
    const fOps = [...pOps];
    drawLine(fOps, MARGIN_X, PAGE_H - 34, PAGE_W - MARGIN_X, PAGE_H - 34, '0.85 0.88 0.92', 0.6);
    drawText(
      fOps,
      `${shopName} - ${t('Missing Ordered Products Report')} - Developed by SOFT-LINK Africa Team`,
      MARGIN_X,
      PAGE_H - 20,
      7.5,
      { rgb: '0.45 0.51 0.59' }
    );
    drawText(
      fOps,
      `${t('Page')} ${idx + 1} / ${totalPages}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 20,
      7.8,
      { bold: true, rgb: '0.30 0.36 0.44', align: 'right' }
    );
    return fOps.join('\n');
  });

  const blob = assemblePdfDocument(finalizedStreams);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeRef = orderRef ? `_${String(orderRef).replace(/[^A-Za-z0-9_-]/g, '')}` : '';
  const filename = `KAMPANGO_Missing_Ordered_Products${safeRef}_${dateStamp}.pdf`;
  const file =
    typeof File !== 'undefined'
      ? new File([blob], filename, { type: 'application/pdf' })
      : null;
  const summaryText = buildMissingOrderedProductsText({ items, shopSettings, filterLabel, t });

  return { blob, file, filename, summaryText };
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadMissingProductsPdf(options) {
  const result = buildMissingProductsPdf(options);
  triggerBlobDownload(result.blob, result.filename);
  return result;
}

export async function shareMissingProductsPdf(options) {
  const { t = (s) => s, orderRef = '' } = options;
  const { blob, file, filename, summaryText } = buildMissingProductsPdf(options);
  const shareTitle = orderRef
    ? t('Missing Ordered Products ({ref})', { ref: orderRef })
    : t('Missing Ordered Products Report');

  // Native Web Share API with real .pdf File attachment (Android, iOS, macOS, Windows Edge/Chrome)
  if (
    typeof navigator !== 'undefined' &&
    file &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        files: [file],
        title: shareTitle,
        text: summaryText,
      });
      return { status: 'shared', filename, summaryText };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled', filename, summaryText };
      }
      // Fall through to download + clipboard fallback
    }
  }

  // Fallback for browsers without native PDF file sharing: download the PDF and copy summary
  triggerBlobDownload(blob, filename);
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // Ignore clipboard denial
    }
  }
  return { status: 'downloaded_fallback', filename, summaryText };
}

export function printMissingProductsPdfReport({
  items = [],
  shopSettings = {},
  filterLabel = '',
  orderRef = '',
  t = (s) => s,
}) {
  const shopName = shopSettings?.shop_name || 'KAMPANGO PHONES AND ELECTRONICS';
  const totalUnits = items.reduce((s, it) => s + Number(it.missing_quantity || 0), 0);
  const totalValue = items.reduce((s, it) => s + Number(it.missing_value || 0), 0);

  const rowsHtml = items
    .map((it, idx) => {
      const unit = it.unit_snapshot || it.unit || 'piece';
      return `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${it.purchase_reference || '—'}</strong><br/><small style="color:#64748b;">${formatDate(it.purchase_date || it.created_at)}</small></td>
        <td><strong>${it.supplier_name || '—'}</strong>${it.supplier_phone ? `<br/><small style="color:#64748b;">${it.supplier_phone}</small>` : ''}</td>
        <td><strong>${it.product_name_snapshot || it.product_name || '—'}</strong><br/><small style="color:#64748b;">SKU: ${it.sku_snapshot || it.sku || '—'}${it.notes ? ` · ${it.notes}` : ''}</small></td>
        <td class="text-right">${formatQtyWithUnit(it.ordered_quantity, unit)}</td>
        <td class="text-right" style="color:#047857;">${formatQtyWithUnit(it.received_quantity, unit)}</td>
        <td class="text-right" style="color:#b91c1c; font-weight:700;">${formatQtyWithUnit(it.missing_quantity, unit)}</td>
        <td class="text-right">${formatTZS(it.unit_purchase_price)}</td>
        <td class="text-right" style="color:#b91c1c; font-weight:700;">${formatTZS(it.missing_value)}</td>
      </tr>`;
    })
    .join('');

  const title = orderRef
    ? t('Missing Ordered Products ({ref})', { ref: orderRef })
    : t('Missing Ordered Products Report');

  printHtmlDocument(
    title,
    `
    <div class="header">
      <h2>${shopName}</h2>
      <p>${shopSettings?.shop_address || 'Dar es Salaam, Tanzania'}${shopSettings?.contact_phone ? ` | ${t('Tel:')} ${shopSettings.contact_phone}` : ''}${shopSettings?.tin_number ? ` | TIN: ${shopSettings.tin_number}` : ''}</p>
      <p><strong>${title}</strong>${filterLabel ? ` · ${filterLabel}` : ''} · ${t('Generated:')} ${formatDate(new Date().toISOString(), true)}</p>
    </div>

    <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:14px;">
      <div style="padding:10px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;">
        <div style="font-size:11px; color:#64748b;">${t('Missing Product Lines')}</div>
        <div style="font-size:16px; font-weight:800; color:#0f172a;">${items.length}</div>
      </div>
      <div style="padding:10px; border:1px solid #fdba74; border-radius:8px; background:#fff7ed;">
        <div style="font-size:11px; color:#9a3412;">${t('Total Missing Units')}</div>
        <div style="font-size:16px; font-weight:800; color:#c2410c;">${formatQtyNumber(totalUnits)}</div>
      </div>
      <div style="padding:10px; border:1px solid #fca5a5; border-radius:8px; background:#fef2f2;">
        <div style="font-size:11px; color:#991b1b;">${t('Total Missing Value (TZS)')}</div>
        <div style="font-size:16px; font-weight:800; color:#b91c1c;">${formatTZS(totalValue)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>${t('Order / Date')}</th>
          <th>${t('Supplier')}</th>
          <th>${t('Product & SKU')}</th>
          <th class="text-right">${t('Ordered')}</th>
          <th class="text-right">${t('Arrived')}</th>
          <th class="text-right">${t('Missing')}</th>
          <th class="text-right">${t('Unit Cost')}</th>
          <th class="text-right">${t('Missing Value')}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="9" style="text-align:center; padding:16px; color:#64748b;">${t('No missing ordered products recorded for this filter.')}</td></tr>`}
      </tbody>
    </table>

    <div style="margin-top:26px; display:flex; justify-content:space-between; gap:24px; font-size:11px; color:#475569;">
      <div style="flex:1; border-top:1px solid #94a3b8; padding-top:6px;">${t('Prepared / Verified By (Shop Admin)')}</div>
      <div style="flex:1; border-top:1px solid #94a3b8; padding-top:6px;">${t('Supplier Acknowledgement & Signature')}</div>
    </div>

    <div class="footer">
      <p>${shopName} — ${t('Digital Store Management Portal')}</p>
    </div>
    `
  );
}

// ============================================================================
// BUSINESS & OPERATIONAL REPORTS MULTI-SECTION BINARY PDF GENERATOR
// Supports both Full Report (all permitted sections once, zero duplication)
// and Single-Tab Report PDF generation for Sharing, Downloading & Previewing.
// ============================================================================

function createReportPdfBuilder({
  shopName,
  shopAddress,
  contactPhone,
  tinNumber,
  docTitle,
  periodLabel,
  generatedStr,
  footerTitle,
  t = (s) => s,
}) {
  const pageOpsList = [];
  let ops = [];
  let y = 0;

  const drawPageHeader = () => {
    drawRect(ops, 0, 0, PAGE_W, 62, '0.06 0.09 0.16');
    drawRect(ops, 0, 62, PAGE_W, 4, '0.816 0.455 0.380');

    drawText(ops, shopName, MARGIN_X, 24, 13.5, { bold: true, rgb: '1 1 1' });
    const subParts = [
      shopAddress,
      contactPhone ? `${t('Tel:')} ${contactPhone}` : '',
      tinNumber ? `TIN: ${tinNumber}` : '',
    ].filter(Boolean);
    drawText(ops, subParts.join('  |  '), MARGIN_X, 39, 8, { rgb: '0.80 0.84 0.88' });
    drawText(ops, t('Digital Store Management Portal'), MARGIN_X, 52, 7.6, { rgb: '0.58 0.64 0.72' });

    drawText(ops, docTitle, PAGE_W - MARGIN_X, 25, 11.5, { bold: true, rgb: '1 1 1', align: 'right' });
    drawText(ops, periodLabel, PAGE_W - MARGIN_X, 40, 8.3, { bold: true, rgb: '0.96 0.78 0.70', align: 'right' });
    drawText(ops, `${t('Generated:')} ${generatedStr}`, PAGE_W - MARGIN_X, 52, 7.6, {
      rgb: '0.80 0.84 0.88',
      align: 'right',
    });

    y = 78;
  };

  const startNewPage = (isFirst = false) => {
    if (!isFirst) {
      pageOpsList.push(ops);
      ops = [];
    }
    drawPageHeader();
  };

  const ensureSpace = (neededHeight) => {
    if (y + neededHeight > PAGE_H - 46) {
      startNewPage(false);
      return true;
    }
    return false;
  };

  const drawSectionBanner = (title, subtitle = '') => {
    ensureSpace(88);
    const h = subtitle ? 30 : 22;
    drawRect(ops, MARGIN_X, y, CONTENT_W, h, '0.94 0.96 0.99', '0.80 0.85 0.92', 0.7);
    drawRect(ops, MARGIN_X, y, 4.5, h, '0.11 0.30 0.65');
    drawText(ops, title, MARGIN_X + 12, y + 14.5, 10.2, { bold: true, rgb: '0.06 0.09 0.16' });
    if (subtitle) {
      drawText(ops, subtitle, MARGIN_X + 12, y + 25, 7.6, { rgb: '0.39 0.45 0.55' });
    }
    y += h + 8;
  };

  const drawKpiStrip = (cards) => {
    if (!cards || cards.length === 0) return;
    ensureSpace(50);
    const gap = 10;
    const cardW = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
    const cardH = 40;
    cards.forEach((card, idx) => {
      const cx = MARGIN_X + idx * (cardW + gap);
      drawRect(
        ops,
        cx,
        y,
        cardW,
        cardH,
        card.bgRgb || '0.97 0.98 0.99',
        card.borderRgb || '0.84 0.87 0.91',
        0.7
      );
      drawText(ops, card.label, cx + 10, y + 14, 7.6, {
        bold: true,
        rgb: card.labelRgb || '0.39 0.45 0.55',
        maxWidth: cardW - 18,
      });
      drawText(ops, card.value, cx + 10, y + 31, 11.2, {
        bold: true,
        rgb: card.valueRgb || '0.06 0.09 0.16',
        maxWidth: cardW - 18,
      });
    });
    y += cardH + 12;
  };

  const drawTable = ({ heading, columns, rows, totalRow = null, emptyMessage = '' }) => {
    const colX = [];
    let cx = MARGIN_X;
    for (const col of columns) {
      colX.push(cx);
      cx += col.w;
    }

    const drawHeaderRow = (continued = false) => {
      if (heading) {
        drawText(
          ops,
          continued ? `${heading} (${t('Continued')})` : heading,
          MARGIN_X,
          y + 10,
          8.8,
          { bold: true, rgb: '0.12 0.22 0.42' }
        );
        y += 15;
      }
      drawRect(ops, MARGIN_X, y, CONTENT_W, 21, '0.12 0.16 0.23');
      columns.forEach((col, i) => {
        const align = col.align || 'left';
        const tx = align === 'right' ? colX[i] + col.w - 5 : align === 'center' ? colX[i] + col.w / 2 : colX[i] + 5;
        drawText(ops, col.label, tx, y + 13.5, 7.7, {
          bold: true,
          rgb: '1 1 1',
          align,
          maxWidth: col.w - 8,
        });
      });
      y += 21;
    };

    ensureSpace(heading ? 64 : 48);
    drawHeaderRow(false);

    if (!rows || rows.length === 0) {
      drawRect(ops, MARGIN_X, y, CONTENT_W, 26, '0.98 0.99 1.0', '0.86 0.89 0.93', 0.5);
      drawText(ops, emptyMessage || t('No records found for the selected period.'), PAGE_W / 2, y + 16, 8.2, {
        rgb: '0.45 0.51 0.59',
        align: 'center',
      });
      y += 34;
      return;
    }

    rows.forEach((row, idx) => {
      const preparedCells = columns.map((col) => {
        const raw = typeof col.value === 'function' ? col.value(row) : row[col.key];
        const text = raw === null || raw === undefined ? '-' : String(raw);
        const fontSize = col.fontSize || 7.8;
        const isBold = typeof col.bold === 'function' ? col.bold(row) : Boolean(col.bold);
        const lines = col.wrap ? wrapText(text, col.w - 10, fontSize, 2, isBold) : [truncateText(text, col.w - 10, fontSize, isBold)];
        const rgb = typeof col.rgb === 'function' ? col.rgb(row) : col.rgb || '0.08 0.12 0.20';
        return { lines, fontSize, isBold, rgb, align: col.align || 'left' };
      });

      const maxLines = Math.max(1, ...preparedCells.map((c) => c.lines.length));
      const rowH = Math.max(19, maxLines * 9.5 + 8);

      if (y + rowH > PAGE_H - 46) {
        startNewPage(false);
        drawHeaderRow(true);
      }

      const bgRgb = idx % 2 === 1 ? '0.97 0.98 0.99' : '1 1 1';
      drawRect(ops, MARGIN_X, y, CONTENT_W, rowH, bgRgb, '0.88 0.90 0.93', 0.35);

      preparedCells.forEach((cell, i) => {
        const col = columns[i];
        const tx =
          cell.align === 'right'
            ? colX[i] + col.w - 5
            : cell.align === 'center'
            ? colX[i] + col.w / 2
            : colX[i] + 5;
        cell.lines.forEach((line, li) => {
          drawText(ops, line, tx, y + 11.8 + li * 9.5, cell.fontSize, {
            bold: cell.isBold,
            rgb: cell.rgb,
            align: cell.align,
          });
        });
      });

      y += rowH;
    });

    if (totalRow) {
      if (y + 24 > PAGE_H - 46) {
        startNewPage(false);
        drawHeaderRow(true);
      }
      drawRect(ops, MARGIN_X, y, CONTENT_W, 23, '0.92 0.95 0.98', '0.55 0.62 0.72', 0.75);
      columns.forEach((col, i) => {
        const val = totalRow[col.key];
        if (val === undefined || val === null || val === '') return;
        const align = col.align || 'left';
        const tx = align === 'right' ? colX[i] + col.w - 5 : align === 'center' ? colX[i] + col.w / 2 : colX[i] + 5;
        const rgb =
          (totalRow._colors && totalRow._colors[col.key]) ||
          '0.06 0.09 0.16';
        drawText(ops, String(val), tx, y + 14.8, 8.1, {
          bold: true,
          rgb,
          align,
          maxWidth: col.w - 8,
        });
      });
      y += 23;
    }

    y += 12;
  };

  const finalize = () => {
    pageOpsList.push(ops);
    const totalPages = pageOpsList.length;
    const finalizedStreams = pageOpsList.map((pOps, idx) => {
      const fOps = [...pOps];
      drawLine(fOps, MARGIN_X, PAGE_H - 32, PAGE_W - MARGIN_X, PAGE_H - 32, '0.85 0.88 0.92', 0.6);
      drawText(
        fOps,
        `${shopName} - ${footerTitle} - Developed by SOFT-LINK Africa Team`,
        MARGIN_X,
        PAGE_H - 18,
        7.4,
        { rgb: '0.45 0.51 0.59' }
      );
      drawText(
        fOps,
        `${t('Page')} ${idx + 1} / ${totalPages}`,
        PAGE_W - MARGIN_X,
        PAGE_H - 18,
        7.8,
        { bold: true, rgb: '0.28 0.34 0.42', align: 'right' }
      );
      return fOps.join('\n');
    });
    return {
      blob: assemblePdfDocument(finalizedStreams),
      pageCount: totalPages,
    };
  };

  startNewPage(true);
  return { drawSectionBanner, drawKpiStrip, drawTable, ensureSpace, finalize };
}

export function buildBusinessReportPdf({
  reportData,
  scope = 'full',
  activeTab = 'sales',
  startDate = '',
  endDate = '',
  settings = {},
  isAdmin = false,
  t = (s) => s,
}) {
  const shopName = settings?.shop_name || 'KAMPANGO PHONES AND ELECTRONICS';
  const shopAddress = settings?.shop_address || 'Dar es Salaam, Tanzania';
  const contactPhone = settings?.contact_phone || '';
  const tinNumber = settings?.tin_number || '';
  const generatedStr = formatDate(new Date().toISOString(), true);
  const periodLabel = t('Period: {start} to {end}', { start: startDate, end: endDate });

  const canSeeInventory = Boolean(isAdmin && reportData?.inventory_report);
  const canSeeProfitLoss = Boolean(isAdmin && reportData?.financials_permitted && reportData?.profit_loss_report);

  const tabTitles = {
    sales: t('Sales & Products Report'),
    employees: t('Sales by Employee Report'),
    expenses: t('Expenses Report'),
    inventory: t('Inventory & Valuation Report'),
    finance: t('Profit & Loss Report'),
  };

  const docTitle =
    scope === 'full'
      ? t('COMPLETE BUSINESS & FINANCIAL REPORT')
      : (tabTitles[activeTab] || t('BUSINESS REPORT')).toUpperCase();

  const footerTitle =
    scope === 'full' ? t('Complete Business Report') : tabTitles[activeTab] || t('Business Report');

  const pdf = createReportPdfBuilder({
    shopName,
    shopAddress,
    contactPhone,
    tinNumber,
    docTitle,
    periodLabel,
    generatedStr,
    footerTitle,
    t,
  });

  const sectionsIncluded = [];
  let sectionNum = 0;

  const shouldInclude = (sectionKey) => {
    if (sectionKey === 'inventory' && !canSeeInventory) return false;
    if (sectionKey === 'finance' && !canSeeProfitLoss) return false;
    if (scope === 'full') return true;
    return activeTab === sectionKey;
  };

  // --------------------------------------------------------------------------
  // SECTION 1: SALES & PRODUCTS (ONLY SOLD & CREDITED ITEMS — NO UNSOLD ITEMS)
  // --------------------------------------------------------------------------
  if (shouldInclude('sales')) {
    sectionNum += 1;
    sectionsIncluded.push('sales');
    const daily = reportData?.sales_report?.daily_sales || [];
    const cashItems = reportData?.sales_report?.cash_products_daily || [];
    const creditItems = reportData?.sales_report?.credit_products_daily || [];

    const sumCash = daily.reduce((s, r) => s + Number(r.cash_sales_total || 0), 0);
    const sumCredit = daily.reduce((s, r) => s + Number(r.credit_sales_total || 0), 0);
    const sumCreditPaid = daily.reduce((s, r) => s + Number(r.credit_paid_total || 0), 0);
    const sumCreditRem = daily.reduce((s, r) => s + Number(r.credit_remaining_total || 0), 0);
    const sumDayTotal = daily.reduce((s, r) => s + Number(r.day_total || 0), 0);

    pdf.drawSectionBanner(
      `${sectionNum}. ${t('Sales & Products')}`,
      t('Daily sales totals, cash-only sold products, and credit sales with paid & remaining balances')
    );

    pdf.drawKpiStrip([
      { label: t('Total Period Sales'), value: formatTZS(sumDayTotal), valueRgb: '0.11 0.30 0.65' },
      { label: t('Cash-Only Sales'), value: formatTZS(sumCash), bgRgb: '0.94 0.99 0.96', borderRgb: '0.68 0.89 0.78', valueRgb: '0.04 0.48 0.30' },
      { label: t('Credit Sales (Paid)'), value: `${formatTZS(sumCredit)} (${formatTZS(sumCreditPaid)})`, valueRgb: '0.68 0.35 0.05' },
      { label: t('Credit Remaining'), value: formatTZS(sumCreditRem), bgRgb: '0.99 0.95 0.95', borderRgb: '0.94 0.72 0.72', valueRgb: '0.75 0.10 0.10' },
    ]);

    pdf.drawTable({
      heading: t('Daily Sales Totals by Day'),
      columns: [
        { key: 'sale_day', label: t('Date'), w: 86, value: (r) => formatDate(r.sale_day), bold: true },
        { key: 'transactions_count', label: t('Sales Count'), w: 64, align: 'center', value: (r) => r.transactions_count },
        { key: 'cash_sales_total', label: t('Cash Sales'), w: 124, align: 'right', value: (r) => formatTZS(r.cash_sales_total), rgb: '0.04 0.48 0.30' },
        { key: 'credit_sales_total', label: t('Credit Sales'), w: 124, align: 'right', value: (r) => formatTZS(r.credit_sales_total) },
        { key: 'credit_paid_total', label: t('Credit Paid'), w: 124, align: 'right', value: (r) => formatTZS(r.credit_paid_total), rgb: '0.04 0.48 0.30' },
        { key: 'credit_remaining_total', label: t('Credit Remaining'), w: 124, align: 'right', value: (r) => formatTZS(r.credit_remaining_total), rgb: '0.75 0.10 0.10' },
        { key: 'day_total', label: t('Daily Total'), w: 124, align: 'right', bold: true, value: (r) => formatTZS(r.day_total) },
      ],
      rows: daily,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        transactions_count: daily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
        cash_sales_total: formatTZS(sumCash),
        credit_sales_total: formatTZS(sumCredit),
        credit_paid_total: formatTZS(sumCreditPaid),
        credit_remaining_total: formatTZS(sumCreditRem),
        day_total: formatTZS(sumDayTotal),
        _colors: {
          cash_sales_total: '0.04 0.48 0.30',
          credit_remaining_total: '0.75 0.10 0.10',
          day_total: '0.11 0.30 0.65',
        },
      },
      emptyMessage: t('No sales recorded in this period.'),
    });

    pdf.drawTable({
      heading: t('Products Sold by Cash Only (By Day)'),
      columns: [
        { key: 'sale_day', label: t('Date'), w: 84, value: (r) => formatDate(r.sale_day), bold: true },
        { key: 'sku', label: t('SKU'), w: 86, value: (r) => r.sku || '-' },
        { key: 'product_name', label: t('Product'), w: 240, wrap: true, bold: true, value: (r) => r.product_name },
        { key: 'category_name', label: t('Category'), w: 140, wrap: true, value: (r) => t(r.category_name) },
        { key: 'qty_sold', label: t('Qty Sold'), w: 80, align: 'right', value: (r) => formatQtyWithUnit(r.qty_sold, r.unit) },
        { key: 'cash_total', label: t('Cash Total'), w: 140, align: 'right', bold: true, rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.cash_total) },
      ],
      rows: cashItems,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: formatQtyNumber(cashItems.reduce((s, r) => s + Number(r.qty_sold || 0), 0)),
        cash_total: formatTZS(cashItems.reduce((s, r) => s + Number(r.cash_total || 0), 0)),
        _colors: { cash_total: '0.04 0.48 0.30' },
      },
      emptyMessage: t('No cash-only product sales recorded in this period.'),
    });

    pdf.drawTable({
      heading: t('Products Sold on Credit (By Day)'),
      columns: [
        { key: 'sale_day', label: t('Date'), w: 74, value: (r) => formatDate(r.sale_day), bold: true },
        { key: 'receipt_number', label: t('Receipt #'), w: 82, value: (r) => r.receipt_number || '-' },
        { key: 'customer_name', label: t('Customer'), w: 116, wrap: true, value: (r) => t(r.customer_name) },
        { key: 'product_name', label: t('Product'), w: 160, wrap: true, bold: true, value: (r) => r.product_name },
        { key: 'qty_sold', label: t('Qty'), w: 52, align: 'right', value: (r) => formatQtyNumber(r.qty_sold) },
        { key: 'line_total', label: t('Credit Total'), w: 96, align: 'right', value: (r) => formatTZS(r.line_total) },
        { key: 'amount_paid', label: t('Amount Paid'), w: 95, align: 'right', rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.amount_paid) },
        { key: 'amount_remaining', label: t('Remaining'), w: 95, align: 'right', bold: true, rgb: '0.75 0.10 0.10', value: (r) => formatTZS(r.amount_remaining) },
      ],
      rows: creditItems,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: formatQtyNumber(creditItems.reduce((s, r) => s + Number(r.qty_sold || 0), 0)),
        line_total: formatTZS(creditItems.reduce((s, r) => s + Number(r.line_total || 0), 0)),
        amount_paid: formatTZS(creditItems.reduce((s, r) => s + Number(r.amount_paid || 0), 0)),
        amount_remaining: formatTZS(creditItems.reduce((s, r) => s + Number(r.amount_remaining || 0), 0)),
        _colors: { amount_paid: '0.04 0.48 0.30', amount_remaining: '0.75 0.10 0.10' },
      },
      emptyMessage: t('No credit sales recorded in this period.'),
    });
  }

  // --------------------------------------------------------------------------
  // SECTION 2: SALES BY EMPLOYEE & ADMIN (DAILY CASH/CREDIT + PRODUCTS)
  // --------------------------------------------------------------------------
  if (shouldInclude('employees')) {
    sectionNum += 1;
    sectionsIncluded.push('employees');
    const empDaily = reportData?.employee_report?.daily_sales || [];
    const empProducts = reportData?.employee_report?.products_daily || [];

    pdf.drawSectionBanner(
      `${sectionNum}. ${t('Sales by Employee')}`,
      t('Daily cash and credit sales and products sold by both Employees and Admin')
    );

    pdf.drawTable({
      heading: t('Cash & Credit Sales by Seller (Daily)'),
      columns: [
        { key: 'sale_day', label: t('Date'), w: 76, value: (r) => formatDate(r.sale_day), bold: true },
        { key: 'full_name', label: t('Seller Name'), w: 134, wrap: true, bold: true, value: (r) => r.full_name },
        { key: 'role_name', label: t('Role'), w: 76, value: (r) => t(r.role_name) },
        { key: 'transactions_count', label: t('Sales'), w: 48, align: 'center', value: (r) => r.transactions_count },
        { key: 'cash_sales', label: t('Cash Sales'), w: 88, align: 'right', rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.cash_sales) },
        { key: 'credit_sales', label: t('Credit Sales'), w: 88, align: 'right', value: (r) => formatTZS(r.credit_sales) },
        { key: 'credit_paid', label: t('Credit Paid'), w: 86, align: 'right', rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.credit_paid) },
        { key: 'credit_remaining', label: t('Remaining'), w: 86, align: 'right', rgb: '0.75 0.10 0.10', value: (r) => formatTZS(r.credit_remaining) },
        { key: 'total_sales', label: t('Total Sales'), w: 88, align: 'right', bold: true, value: (r) => formatTZS(r.total_sales) },
      ],
      rows: empDaily,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        transactions_count: empDaily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
        cash_sales: formatTZS(empDaily.reduce((s, r) => s + Number(r.cash_sales || 0), 0)),
        credit_sales: formatTZS(empDaily.reduce((s, r) => s + Number(r.credit_sales || 0), 0)),
        credit_paid: formatTZS(empDaily.reduce((s, r) => s + Number(r.credit_paid || 0), 0)),
        credit_remaining: formatTZS(empDaily.reduce((s, r) => s + Number(r.credit_remaining || 0), 0)),
        total_sales: formatTZS(empDaily.reduce((s, r) => s + Number(r.total_sales || 0), 0)),
        _colors: { cash_sales: '0.04 0.48 0.30', credit_remaining: '0.75 0.10 0.10' },
      },
      emptyMessage: t('No employee or admin sales recorded in this period.'),
    });

    pdf.drawTable({
      heading: t('Products Sold by Employee & Admin (Daily)'),
      columns: [
        { key: 'sale_day', label: t('Date'), w: 76, value: (r) => formatDate(r.sale_day), bold: true },
        { key: 'full_name', label: t('Seller Name'), w: 120, wrap: true, bold: true, value: (r) => r.full_name },
        { key: 'role_name', label: t('Role'), w: 72, value: (r) => t(r.role_name) },
        { key: 'product_name', label: t('Product'), w: 178, wrap: true, value: (r) => r.product_name },
        { key: 'category_name', label: t('Category'), w: 104, wrap: true, value: (r) => t(r.category_name) },
        { key: 'sale_type', label: t('Sale Type'), w: 56, align: 'center', value: (r) => (r.sale_type === 'cash' ? t('Cash') : t('Credit')), rgb: (r) => (r.sale_type === 'cash' ? '0.04 0.48 0.30' : '0.68 0.35 0.05') },
        { key: 'qty_sold', label: t('Qty'), w: 58, align: 'right', value: (r) => formatQtyNumber(r.qty_sold) },
        { key: 'total_amount', label: t('Total Amount'), w: 106, align: 'right', bold: true, value: (r) => formatTZS(r.total_amount) },
      ],
      rows: empProducts,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: formatQtyNumber(empProducts.reduce((s, r) => s + Number(r.qty_sold || 0), 0)),
        total_amount: formatTZS(empProducts.reduce((s, r) => s + Number(r.total_amount || 0), 0)),
      },
      emptyMessage: t('No products sold by sellers in this period.'),
    });
  }

  // --------------------------------------------------------------------------
  // SECTION 3: EXPENSES REPORT (DAILY TOTALS + CUMULATIVE + FULL DETAILS)
  // --------------------------------------------------------------------------
  if (shouldInclude('expenses')) {
    sectionNum += 1;
    sectionsIncluded.push('expenses');
    const expDaily = reportData?.expenses_report?.daily_totals || [];
    const expEntries = reportData?.expenses_report?.entries || [];
    const expTotals = reportData?.expenses_report?.totals || {};

    pdf.drawSectionBanner(
      `${sectionNum}. ${t('Expenses Report')}`,
      t('All daily operating expenses with full details and cumulative totals up to {date}', { date: endDate })
    );

    pdf.drawKpiStrip([
      { label: t('Total Expenses up to {date}', { date: endDate }), value: formatTZS(expTotals.grand_total || 0), bgRgb: '0.99 0.96 0.94', borderRgb: '0.95 0.78 0.56', valueRgb: '0.72 0.25 0.05' },
      { label: t('Expense Days'), value: String(expTotals.days_count || 0) },
      { label: t('Total Expense Entries'), value: String(expTotals.entries_count || 0) },
    ]);

    pdf.drawTable({
      heading: t('Daily Expense Totals up to Report Date'),
      columns: [
        { key: 'expense_date', label: t('Date'), w: 150, value: (r) => formatDate(r.expense_date), bold: true },
        { key: 'entries_count', label: t('Entries Count'), w: 120, align: 'center', value: (r) => r.entries_count },
        { key: 'day_total', label: t('Daily Total (TZS)'), w: 250, align: 'right', bold: true, rgb: '0.72 0.25 0.05', value: (r) => formatTZS(r.day_total) },
        { key: 'running_total', label: t('Cumulative Total (TZS)'), w: 250, align: 'right', bold: true, value: (r) => formatTZS(r.running_total) },
      ],
      rows: expDaily,
      totalRow: {
        expense_date: t('GRAND TOTAL'),
        entries_count: expTotals.entries_count || 0,
        day_total: formatTZS(expTotals.grand_total || 0),
        running_total: formatTZS(expTotals.grand_total || 0),
        _colors: { day_total: '0.72 0.25 0.05' },
      },
      emptyMessage: t('No operating expenses recorded in this period.'),
    });

    pdf.drawTable({
      heading: t('Detailed Operating Expenses by Day'),
      columns: [
        { key: 'expense_date', label: t('Date'), w: 72, value: (r) => formatDate(r.expense_date), bold: true },
        { key: 'reference_number', label: t('Ref #'), w: 72, value: (r) => r.reference_number || '-' },
        { key: 'title', label: t('Expense Title'), w: 136, wrap: true, bold: true, value: (r) => r.title },
        { key: 'category', label: t('Category'), w: 94, wrap: true, value: (r) => t(r.category) },
        { key: 'description', label: t('Description'), w: 150, wrap: true, value: (r) => r.description || '-' },
        { key: 'payment_method', label: t('Payment'), w: 72, value: (r) => t(r.payment_method) },
        { key: 'recorded_by_name', label: t('Recorded By'), w: 84, wrap: true, value: (r) => r.recorded_by_name || '-' },
        { key: 'amount', label: t('Amount'), w: 90, align: 'right', bold: true, rgb: '0.72 0.25 0.05', value: (r) => formatTZS(r.amount) },
      ],
      rows: expEntries,
      totalRow: {
        expense_date: t('GRAND TOTAL'),
        amount: formatTZS(expTotals.grand_total || 0),
        _colors: { amount: '0.72 0.25 0.05' },
      },
      emptyMessage: t('No operating expenses recorded in this period.'),
    });
  }

  // --------------------------------------------------------------------------
  // SECTION 4: INVENTORY & VALUATION (STRICTLY ADMIN ONLY)
  // --------------------------------------------------------------------------
  if (shouldInclude('inventory')) {
    sectionNum += 1;
    sectionsIncluded.push('inventory');
    const invItems = reportData?.inventory_report?.items || [];
    const invCats = reportData?.inventory_report?.by_category || [];
    const invTotals = reportData?.inventory_report?.totals || {};

    pdf.drawSectionBanner(
      `${sectionNum}. ${t('Inventory & Valuation')} (${t('Admin Only')})`,
      t('Warehouse stock quantities, total stock valuation per product, and sold vs remaining counts by product & category')
    );

    pdf.drawKpiStrip([
      { label: t('Total Units in Warehouse'), value: formatQtyNumber(invTotals.total_units_in_warehouse || 0), valueRgb: '0.11 0.30 0.65' },
      { label: t('Total Units Sold'), value: formatQtyNumber(invTotals.total_sold_all_time || 0), valueRgb: '0.04 0.48 0.30' },
      { label: t('Warehouse Cost Value'), value: formatTZS(invTotals.total_cost_value || 0) },
      { label: t('Warehouse Retail Value'), value: formatTZS(invTotals.total_retail_value || 0), bgRgb: '0.94 0.99 0.96', borderRgb: '0.68 0.89 0.78', valueRgb: '0.04 0.48 0.30' },
    ]);

    pdf.drawTable({
      heading: t('Warehouse Stock & Valuation per Product'),
      columns: [
        { key: 'sku', label: t('SKU'), w: 74, value: (r) => r.sku || '-' },
        { key: 'name', label: t('Product'), w: 154, wrap: true, bold: true, value: (r) => r.name },
        { key: 'category_name', label: t('Category'), w: 96, wrap: true, value: (r) => t(r.category_name) },
        { key: 'sold_in_period', label: t('Sold (Per.)'), w: 56, align: 'right', value: (r) => formatQtyNumber(r.sold_in_period) },
        { key: 'total_sold_all_time', label: t('Total Sold'), w: 58, align: 'right', value: (r) => formatQtyNumber(r.total_sold_all_time) },
        { key: 'remaining_stock', label: t('In Stock'), w: 64, align: 'right', bold: true, value: (r) => formatQtyNumber(r.remaining_stock) },
        { key: 'unit_cost', label: t('Unit Cost'), w: 86, align: 'right', value: (r) => formatTZS(r.unit_cost) },
        { key: 'total_cost_value', label: t('Cost Value'), w: 91, align: 'right', bold: true, value: (r) => formatTZS(r.total_cost_value) },
        { key: 'total_retail_value', label: t('Retail Value'), w: 91, align: 'right', rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.total_retail_value) },
      ],
      rows: invItems,
      totalRow: {
        sku: t('GRAND TOTAL'),
        name: `${invTotals.total_products || invItems.length} ${t('Products')}`,
        sold_in_period: formatQtyNumber(invTotals.total_sold_in_period || 0),
        total_sold_all_time: formatQtyNumber(invTotals.total_sold_all_time || 0),
        remaining_stock: formatQtyNumber(invTotals.total_units_in_warehouse || 0),
        total_cost_value: formatTZS(invTotals.total_cost_value || 0),
        total_retail_value: formatTZS(invTotals.total_retail_value || 0),
        _colors: { total_retail_value: '0.04 0.48 0.30' },
      },
      emptyMessage: t('No active inventory products found.'),
    });

    pdf.drawTable({
      heading: t('Sold vs Remaining Stock by Category'),
      columns: [
        { key: 'category_name', label: t('Category'), w: 180, wrap: true, bold: true, value: (r) => t(r.category_name) },
        { key: 'products_count', label: t('Products'), w: 66, align: 'center', value: (r) => r.products_count },
        { key: 'sold_in_period', label: t('Sold (Period)'), w: 84, align: 'right', value: (r) => formatQtyNumber(r.sold_in_period) },
        { key: 'total_sold_all_time', label: t('Total Sold'), w: 84, align: 'right', value: (r) => formatQtyNumber(r.total_sold_all_time) },
        { key: 'remaining_stock', label: t('Remaining in Stock'), w: 104, align: 'right', bold: true, value: (r) => formatQtyNumber(r.remaining_stock) },
        { key: 'total_cost_value', label: t('Stock Cost Value'), w: 126, align: 'right', bold: true, value: (r) => formatTZS(r.total_cost_value) },
        { key: 'total_retail_value', label: t('Stock Retail Value'), w: 126, align: 'right', rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.total_retail_value) },
      ],
      rows: invCats,
      totalRow: {
        category_name: t('GRAND TOTAL'),
        products_count: invTotals.total_products || 0,
        sold_in_period: formatQtyNumber(invTotals.total_sold_in_period || 0),
        total_sold_all_time: formatQtyNumber(invTotals.total_sold_all_time || 0),
        remaining_stock: formatQtyNumber(invTotals.total_units_in_warehouse || 0),
        total_cost_value: formatTZS(invTotals.total_cost_value || 0),
        total_retail_value: formatTZS(invTotals.total_retail_value || 0),
        _colors: { total_retail_value: '0.04 0.48 0.30' },
      },
      emptyMessage: t('No category inventory data available.'),
    });
  }

  // --------------------------------------------------------------------------
  // SECTION 5: PROFIT & LOSS (STRICTLY ADMIN ONLY)
  // --------------------------------------------------------------------------
  if (shouldInclude('finance')) {
    sectionNum += 1;
    sectionsIncluded.push('finance');
    const plRows = reportData?.profit_loss_report?.by_product || [];
    const plTotals = reportData?.profit_loss_report?.totals || {};
    const overallNet = Number(plTotals.overall_net_profit_loss || 0);

    pdf.drawSectionBanner(
      `${sectionNum}. ${t('Profit & Loss')} (${t('Admin Only')})`,
      t('Product-by-product profit and loss breakdown (including below-cost sales and damaged/missing stock) and overall business net P&L')
    );

    pdf.drawKpiStrip([
      { label: t('Total Profit Across All Products'), value: formatTZS(plTotals.total_product_profit || 0), bgRgb: '0.94 0.99 0.96', borderRgb: '0.68 0.89 0.78', valueRgb: '0.04 0.48 0.30' },
      { label: t('Total Loss Across All Products'), value: formatTZS(plTotals.total_product_loss || 0), bgRgb: '0.99 0.95 0.95', borderRgb: '0.94 0.72 0.72', valueRgb: '0.75 0.10 0.10' },
      { label: t('Operating Expenses'), value: formatTZS(plTotals.operating_expenses || 0), valueRgb: '0.68 0.35 0.05' },
      {
        label: t('Overall Net Profit / Loss'),
        value: formatTZS(overallNet),
        bgRgb: overallNet >= 0 ? '0.93 0.96 1.0' : '0.99 0.95 0.95',
        borderRgb: overallNet >= 0 ? '0.65 0.78 0.96' : '0.94 0.72 0.72',
        valueRgb: overallNet >= 0 ? '0.11 0.30 0.65' : '0.75 0.10 0.10',
      },
    ]);

    pdf.drawTable({
      heading: t('Profit & Loss by Product'),
      columns: [
        { key: 'sku', label: t('SKU'), w: 70, value: (r) => r.sku || '-' },
        { key: 'product_name', label: t('Product'), w: 146, wrap: true, bold: true, value: (r) => r.product_name },
        { key: 'category_name', label: t('Category'), w: 92, wrap: true, value: (r) => t(r.category_name) },
        { key: 'qty_sold', label: t('Qty'), w: 48, align: 'right', value: (r) => formatQtyNumber(r.qty_sold) },
        { key: 'revenue', label: t('Revenue'), w: 84, align: 'right', value: (r) => formatTZS(r.revenue) },
        { key: 'cogs', label: t('Cost / COGS'), w: 84, align: 'right', value: (r) => formatTZS(r.cogs) },
        { key: 'total_profit', label: t('Profit'), w: 82, align: 'right', bold: true, rgb: '0.04 0.48 0.30', value: (r) => formatTZS(r.total_profit) },
        { key: 'total_loss', label: t('Loss'), w: 82, align: 'right', bold: true, rgb: (r) => (Number(r.total_loss) > 0 ? '0.75 0.10 0.10' : '0.45 0.51 0.59'), value: (r) => formatTZS(r.total_loss) },
        { key: 'net_profit_loss', label: t('Net P&L'), w: 82, align: 'right', bold: true, rgb: (r) => (Number(r.net_profit_loss) >= 0 ? '0.04 0.48 0.30' : '0.75 0.10 0.10'), value: (r) => formatTZS(r.net_profit_loss) },
      ],
      rows: plRows,
      totalRow: {
        sku: t('GRAND TOTAL'),
        qty_sold: formatQtyNumber(plRows.reduce((s, r) => s + Number(r.qty_sold || 0), 0)),
        revenue: formatTZS(plRows.reduce((s, r) => s + Number(r.revenue || 0), 0)),
        cogs: formatTZS(plRows.reduce((s, r) => s + Number(r.cogs || 0), 0)),
        total_profit: formatTZS(plTotals.total_product_profit || 0),
        total_loss: formatTZS(plTotals.total_product_loss || 0),
        net_profit_loss: formatTZS(
          Number(plTotals.total_product_profit || 0) - Number(plTotals.total_product_loss || 0)
        ),
        _colors: {
          total_profit: '0.04 0.48 0.30',
          total_loss: '0.75 0.10 0.10',
          net_profit_loss:
            Number(plTotals.total_product_profit || 0) - Number(plTotals.total_product_loss || 0) >= 0
              ? '0.04 0.48 0.30'
              : '0.75 0.10 0.10',
        },
      },
      emptyMessage: t('No product profit or loss recorded in this period.'),
    });

    const summaryRows = [
      { label: t('Total Profit Across All Products'), amount: formatTZS(plTotals.total_product_profit || 0), color: '0.04 0.48 0.30' },
      { label: t('Less: Sales Margin Loss (Sold Below Cost)'), amount: `-${formatTZS(plTotals.total_sales_loss || 0)}`, color: '0.75 0.10 0.10' },
      { label: t('Less: Stock Loss (Damaged / Missing / Lost Stock)'), amount: `-${formatTZS(plTotals.total_stock_loss || 0)}`, color: '0.75 0.10 0.10' },
      { label: t('Less: Operating Expenses (Total in Period)'), amount: `-${formatTZS(plTotals.operating_expenses || 0)}`, color: '0.68 0.35 0.05' },
    ];
    pdf.drawTable({
      heading: t('Overall Business Profit & Loss Summary'),
      columns: [
        { key: 'label', label: t('Financial Line Item'), w: 530, bold: true, value: (r) => r.label },
        { key: 'amount', label: t('Amount (TZS)'), w: 240, align: 'right', bold: true, rgb: (r) => r.color, value: (r) => r.amount },
      ],
      rows: summaryRows,
      totalRow: {
        label: t('OVERALL NET PROFIT / LOSS'),
        amount: formatTZS(overallNet),
        _colors: { amount: overallNet >= 0 ? '0.11 0.30 0.65' : '0.75 0.10 0.10' },
      },
    });
  }

  const { blob, pageCount } = pdf.finalize();
  const scopeSlug = scope === 'full' ? 'Complete_Report' : `${activeTab}_Report`;
  const filename = `KAMPANGO_${scopeSlug}_${startDate}_to_${endDate}.pdf`;
  const file =
    typeof File !== 'undefined'
      ? new File([blob], filename, { type: 'application/pdf' })
      : null;

  return { blob, file, filename, pageCount, sectionsIncluded };
}

export function downloadBusinessReportPdf(options) {
  const result = buildBusinessReportPdf(options);
  triggerBlobDownload(result.blob, result.filename);
  return result;
}

export function openBusinessReportPdfPreview(options) {
  const result = buildBusinessReportPdf(options);
  const url = URL.createObjectURL(result.blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return result;
}

export async function shareBusinessReportPdf(options) {
  const { t = (s) => s, startDate = '', endDate = '', scope = 'full' } = options;
  const result = buildBusinessReportPdf(options);
  const { blob, file, filename, pageCount, sectionsIncluded } = result;
  const shareTitle =
    scope === 'full'
      ? t('KAMPANGO Complete Report ({start} to {end})', { start: startDate, end: endDate })
      : t('KAMPANGO Business Report ({start} to {end})', { start: startDate, end: endDate });

  // Share ONLY as a genuine binary PDF document (NO plain text!)
  if (
    typeof navigator !== 'undefined' &&
    file &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        files: [file],
        title: shareTitle,
      });
      return { status: 'shared', filename, pageCount, sectionsIncluded };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled', filename, pageCount, sectionsIncluded };
      }
      // Fall through to PDF file download fallback if share sheet throws
    }
  }

  triggerBlobDownload(blob, filename);
  return { status: 'downloaded_fallback', filename, pageCount, sectionsIncluded };
}
