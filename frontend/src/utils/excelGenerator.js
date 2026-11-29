import { formatDate, formatQtyNumber } from './format.js';

// ============================================================================
// NATIVE MULTI-SHEET EXCEL WORKBOOK GENERATOR (SpreadsheetML XML .xls)
// Zero external dependencies, 100% offline, opens cleanly in Microsoft Excel,
// LibreOffice Calc, Google Sheets, and WPS Office with styled headers,
// auto-fitted column widths, formatted TZS numbers, and Grand Total rows.
// ============================================================================

function xmlEscape(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetName(name, fallback = 'Sheet') {
  const clean = String(name || fallback)
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (clean || fallback).slice(0, 31);
}

function buildWorksheetXml({ name, title, subtitle, columns, rows, totalRow = null }) {
  const safeName = sanitizeSheetName(name);
  const colCount = Math.max(1, columns.length);

  const colDefs = columns
    .map((col) => `<Column ss:AutoFitWidth="0" ss:Width="${Number(col.width || 110)}"/>`)
    .join('\n      ');

  const headerCells = columns
    .map(
      (col) =>
        `<Cell ss:StyleID="${col.type === 'number' || col.type === 'currency' ? 'HeaderRight' : 'Header'}"><Data ss:Type="String">${xmlEscape(col.label)}</Data></Cell>`
    )
    .join('');

  const dataRowsXml = rows
    .map((row, idx) => {
      const alt = idx % 2 === 1 ? 'Alt' : '';
      const cells = columns
        .map((col) => {
          const rawVal = typeof col.accessor === 'function' ? col.accessor(row) : row[col.accessor];
          if (col.type === 'currency' || col.type === 'number') {
            const num = Number(rawVal ?? 0);
            const safeNum = Number.isFinite(num) ? num : 0;
            const style = col.type === 'currency' ? `Currency${alt}` : `Number${alt}`;
            return `<Cell ss:StyleID="${style}"><Data ss:Type="Number">${safeNum}</Data></Cell>`;
          }
          return `<Cell ss:StyleID="Text${alt}"><Data ss:Type="String">${xmlEscape(rawVal ?? '')}</Data></Cell>`;
        })
        .join('');
      return `      <Row ss:Height="20">${cells}</Row>`;
    })
    .join('\n');

  let totalRowXml = '';
  if (totalRow) {
    const tCells = columns
      .map((col) => {
        const val = totalRow[col.key];
        if (val === undefined || val === null) {
          return `<Cell ss:StyleID="TotalText"><Data ss:Type="String"></Data></Cell>`;
        }
        if (col.type === 'currency' || col.type === 'number') {
          const num = Number(val);
          return `<Cell ss:StyleID="${col.type === 'currency' ? 'TotalCurrency' : 'TotalNumber'}"><Data ss:Type="Number">${Number.isFinite(num) ? num : 0}</Data></Cell>`;
        }
        return `<Cell ss:StyleID="TotalText"><Data ss:Type="String">${xmlEscape(val)}</Data></Cell>`;
      })
      .join('');
    totalRowXml = `\n      <Row ss:Height="23">${tCells}</Row>`;
  }

  return `  <Worksheet ss:Name="${xmlEscape(safeName)}">
    <Table>
      ${colDefs}
      <Row ss:Height="26">
        <Cell ss:MergeAcross="${colCount - 1}" ss:StyleID="Title"><Data ss:Type="String">${xmlEscape(title)}</Data></Cell>
      </Row>
      <Row ss:Height="19">
        <Cell ss:MergeAcross="${colCount - 1}" ss:StyleID="Subtitle"><Data ss:Type="String">${xmlEscape(subtitle)}</Data></Cell>
      </Row>
      <Row ss:Height="8"/>
      <Row ss:Height="24">${headerCells}</Row>
${dataRowsXml}${totalRowXml}
    </Table>
  </Worksheet>`;
}

export function buildExcelWorkbookBlob(sheets) {
  const worksheetsXml = sheets.map((s) => buildWorksheetXml(s)).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/>
      <Alignment ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Title">
      <Font ss:FontName="Calibri" ss:Size="13" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Subtitle">
      <Font ss:FontName="Calibri" ss:Size="9.5" ss:Italic="1" ss:Color="#334155"/>
      <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center" ss:WrapText="1"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders>
    </Style>
    <Style ss:ID="HeaderRight">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center" ss:WrapText="1"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#CBD5E1"/></Borders>
    </Style>
    <Style ss:ID="Text">
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="TextAlt">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Number">
      <NumberFormat ss:Format="#,##0.##"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="NumberAlt">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0.##"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Currency">
      <NumberFormat ss:Format="#,##0"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="CurrencyAlt">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="TotalText">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F172A"/></Borders>
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="TotalNumber">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0.##"/>
      <Borders><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F172A"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="TotalCurrency">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
      <Borders><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#0F172A"/></Borders>
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
    </Style>
  </Styles>
${worksheetsXml}
</Workbook>`;
  return new Blob(['\uFEFF' + xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
}

export function exportReportToExcel({
  tab,
  data,
  startDate,
  endDate,
  settings,
  isAdmin,
  t = (s) => s,
}) {
  const shopName = settings?.shop_name || 'KAMPANGO PHONES AND ELECTRONICS';
  const periodSub = `${t('Period: {start} to {end}', { start: startDate, end: endDate })} | ${t('Generated:')} ${formatDate(new Date().toISOString(), true)}`;
  const sheets = [];
  let filenamePrefix = 'Report';

  if (tab === 'sales') {
    filenamePrefix = 'Sales_Products';
    const daily = data?.sales_report?.daily_sales || [];
    const cashItems = data?.sales_report?.cash_products_daily || [];
    const creditItems = data?.sales_report?.credit_products_daily || [];

    sheets.push({
      name: t('Daily Sales'),
      title: `${shopName} — ${t('Daily Sales Totals')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sale_day', label: t('Date'), accessor: (r) => formatDate(r.sale_day), width: 95 },
        { key: 'transactions_count', label: t('Sales Count'), accessor: 'transactions_count', type: 'number', width: 85 },
        { key: 'cash_sales_total', label: t('Cash Sales (TZS)'), accessor: 'cash_sales_total', type: 'currency', width: 120 },
        { key: 'credit_sales_total', label: t('Credit Sales (TZS)'), accessor: 'credit_sales_total', type: 'currency', width: 120 },
        { key: 'credit_paid_total', label: t('Credit Paid (TZS)'), accessor: 'credit_paid_total', type: 'currency', width: 120 },
        { key: 'credit_remaining_total', label: t('Credit Remaining (TZS)'), accessor: 'credit_remaining_total', type: 'currency', width: 130 },
        { key: 'day_total', label: t('Daily Total (TZS)'), accessor: 'day_total', type: 'currency', width: 125 },
      ],
      rows: daily,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        transactions_count: daily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
        cash_sales_total: daily.reduce((s, r) => s + Number(r.cash_sales_total || 0), 0),
        credit_sales_total: daily.reduce((s, r) => s + Number(r.credit_sales_total || 0), 0),
        credit_paid_total: daily.reduce((s, r) => s + Number(r.credit_paid_total || 0), 0),
        credit_remaining_total: daily.reduce((s, r) => s + Number(r.credit_remaining_total || 0), 0),
        day_total: daily.reduce((s, r) => s + Number(r.day_total || 0), 0),
      },
    });

    sheets.push({
      name: t('Cash Sales Products'),
      title: `${shopName} — ${t('Products Sold by Cash Only (By Day)')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sale_day', label: t('Date'), accessor: (r) => formatDate(r.sale_day), width: 95 },
        { key: 'sku', label: t('SKU'), accessor: 'sku', width: 95 },
        { key: 'product_name', label: t('Product'), accessor: 'product_name', width: 185 },
        { key: 'category_name', label: t('Category'), accessor: (r) => t(r.category_name), width: 135 },
        { key: 'qty_sold', label: t('Qty Sold'), accessor: 'qty_sold', type: 'number', width: 80 },
        { key: 'cash_total', label: t('Cash Total (TZS)'), accessor: 'cash_total', type: 'currency', width: 125 },
      ],
      rows: cashItems,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: cashItems.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
        cash_total: cashItems.reduce((s, r) => s + Number(r.cash_total || 0), 0),
      },
    });

    sheets.push({
      name: t('Credit Sales Products'),
      title: `${shopName} — ${t('Products Sold on Credit (By Day)')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sale_day', label: t('Date'), accessor: (r) => formatDate(r.sale_day), width: 95 },
        { key: 'receipt_number', label: t('Receipt #'), accessor: 'receipt_number', width: 105 },
        { key: 'customer_name', label: t('Customer'), accessor: (r) => t(r.customer_name), width: 135 },
        { key: 'product_name', label: t('Product'), accessor: 'product_name', width: 175 },
        { key: 'qty_sold', label: t('Qty'), accessor: 'qty_sold', type: 'number', width: 65 },
        { key: 'line_total', label: t('Credit Total (TZS)'), accessor: 'line_total', type: 'currency', width: 115 },
        { key: 'amount_paid', label: t('Amount Paid (TZS)'), accessor: 'amount_paid', type: 'currency', width: 115 },
        { key: 'amount_remaining', label: t('Balance Remaining (TZS)'), accessor: 'amount_remaining', type: 'currency', width: 130 },
      ],
      rows: creditItems,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: creditItems.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
        line_total: creditItems.reduce((s, r) => s + Number(r.line_total || 0), 0),
        amount_paid: creditItems.reduce((s, r) => s + Number(r.amount_paid || 0), 0),
        amount_remaining: creditItems.reduce((s, r) => s + Number(r.amount_remaining || 0), 0),
      },
    });
  } else if (tab === 'employees') {
    filenamePrefix = 'Sales_By_Employee';
    const empDaily = data?.employee_report?.daily_sales || [];
    const empProducts = data?.employee_report?.products_daily || [];

    sheets.push({
      name: t('Daily Seller Sales'),
      title: `${shopName} — ${t('Cash & Credit Sales by Seller (Daily)')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sale_day', label: t('Date'), accessor: (r) => formatDate(r.sale_day), width: 95 },
        { key: 'full_name', label: t('Seller Name'), accessor: 'full_name', width: 145 },
        { key: 'role_name', label: t('Role'), accessor: (r) => t(r.role_name), width: 90 },
        { key: 'transactions_count', label: t('Sales Count'), accessor: 'transactions_count', type: 'number', width: 80 },
        { key: 'cash_sales', label: t('Cash Sales (TZS)'), accessor: 'cash_sales', type: 'currency', width: 120 },
        { key: 'credit_sales', label: t('Credit Sales (TZS)'), accessor: 'credit_sales', type: 'currency', width: 120 },
        { key: 'credit_paid', label: t('Credit Paid (TZS)'), accessor: 'credit_paid', type: 'currency', width: 115 },
        { key: 'credit_remaining', label: t('Credit Remaining (TZS)'), accessor: 'credit_remaining', type: 'currency', width: 125 },
        { key: 'total_sales', label: t('Total Sales (TZS)'), accessor: 'total_sales', type: 'currency', width: 125 },
      ],
      rows: empDaily,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        transactions_count: empDaily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
        cash_sales: empDaily.reduce((s, r) => s + Number(r.cash_sales || 0), 0),
        credit_sales: empDaily.reduce((s, r) => s + Number(r.credit_sales || 0), 0),
        credit_paid: empDaily.reduce((s, r) => s + Number(r.credit_paid || 0), 0),
        credit_remaining: empDaily.reduce((s, r) => s + Number(r.credit_remaining || 0), 0),
        total_sales: empDaily.reduce((s, r) => s + Number(r.total_sales || 0), 0),
      },
    });

    sheets.push({
      name: t('Products By Seller'),
      title: `${shopName} — ${t('Products Sold by Employee & Admin (Daily)')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sale_day', label: t('Date'), accessor: (r) => formatDate(r.sale_day), width: 95 },
        { key: 'full_name', label: t('Seller Name'), accessor: 'full_name', width: 140 },
        { key: 'role_name', label: t('Role'), accessor: (r) => t(r.role_name), width: 85 },
        { key: 'product_name', label: t('Product'), accessor: 'product_name', width: 185 },
        { key: 'category_name', label: t('Category'), accessor: (r) => t(r.category_name), width: 130 },
        { key: 'sale_type', label: t('Sale Type'), accessor: (r) => (r.sale_type === 'cash' ? t('Cash') : t('Credit')), width: 80 },
        { key: 'qty_sold', label: t('Qty Sold'), accessor: 'qty_sold', type: 'number', width: 75 },
        { key: 'total_amount', label: t('Total Amount (TZS)'), accessor: 'total_amount', type: 'currency', width: 125 },
      ],
      rows: empProducts,
      totalRow: {
        sale_day: t('GRAND TOTAL'),
        qty_sold: empProducts.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
        total_amount: empProducts.reduce((s, r) => s + Number(r.total_amount || 0), 0),
      },
    });
  } else if (tab === 'expenses') {
    filenamePrefix = 'Expenses_Report';
    const expDaily = data?.expenses_report?.daily_totals || [];
    const expEntries = data?.expenses_report?.entries || [];

    sheets.push({
      name: t('Daily Expense Totals'),
      title: `${shopName} — ${t('Daily Expense Totals up to Report Date')}`,
      subtitle: periodSub,
      columns: [
        { key: 'expense_date', label: t('Date'), accessor: (r) => formatDate(r.expense_date), width: 105 },
        { key: 'entries_count', label: t('Entries Count'), accessor: 'entries_count', type: 'number', width: 95 },
        { key: 'day_total', label: t('Daily Total (TZS)'), accessor: 'day_total', type: 'currency', width: 140 },
        { key: 'running_total', label: t('Cumulative Total (TZS)'), accessor: 'running_total', type: 'currency', width: 155 },
      ],
      rows: expDaily,
      totalRow: {
        expense_date: t('GRAND TOTAL'),
        entries_count: expDaily.reduce((s, r) => s + Number(r.entries_count || 0), 0),
        day_total: expDaily.reduce((s, r) => s + Number(r.day_total || 0), 0),
        running_total: Number(data?.expenses_report?.totals?.grand_total || 0),
      },
    });

    sheets.push({
      name: t('All Expenses Detailed'),
      title: `${shopName} — ${t('Detailed Operating Expenses by Day')}`,
      subtitle: periodSub,
      columns: [
        { key: 'expense_date', label: t('Date'), accessor: (r) => formatDate(r.expense_date), width: 95 },
        { key: 'reference_number', label: t('Ref #'), accessor: 'reference_number', width: 95 },
        { key: 'title', label: t('Expense Title'), accessor: 'title', width: 165 },
        { key: 'category', label: t('Category'), accessor: (r) => t(r.category), width: 115 },
        { key: 'description', label: t('Description'), accessor: (r) => r.description || '-', width: 195 },
        { key: 'payment_method', label: t('Payment Method'), accessor: (r) => t(r.payment_method), width: 100 },
        { key: 'recorded_by_name', label: t('Recorded By'), accessor: 'recorded_by_name', width: 120 },
        { key: 'amount', label: t('Amount (TZS)'), accessor: 'amount', type: 'currency', width: 120 },
      ],
      rows: expEntries,
      totalRow: {
        expense_date: t('GRAND TOTAL'),
        amount: expEntries.reduce((s, r) => s + Number(r.amount || 0), 0),
      },
    });
  } else if (tab === 'inventory' && isAdmin) {
    filenamePrefix = 'Inventory_Valuation';
    const invItems = data?.inventory_report?.items || [];
    const invCats = data?.inventory_report?.by_category || [];
    const totals = data?.inventory_report?.totals || {};

    sheets.push({
      name: t('Warehouse Stock'),
      title: `${shopName} — ${t('Warehouse Stock & Valuation per Product')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sku', label: t('SKU'), accessor: 'sku', width: 95 },
        { key: 'name', label: t('Product'), accessor: 'name', width: 185 },
        { key: 'category_name', label: t('Category'), accessor: (r) => t(r.category_name), width: 135 },
        { key: 'sold_in_period', label: t('Sold (Period)'), accessor: 'sold_in_period', type: 'number', width: 85 },
        { key: 'total_sold_all_time', label: t('Total Sold'), accessor: 'total_sold_all_time', type: 'number', width: 85 },
        { key: 'remaining_stock', label: t('Remaining in Stock'), accessor: 'remaining_stock', type: 'number', width: 105 },
        { key: 'unit_cost', label: t('Unit Cost (TZS)'), accessor: 'unit_cost', type: 'currency', width: 110 },
        { key: 'total_cost_value', label: t('Stock Cost Value (TZS)'), accessor: 'total_cost_value', type: 'currency', width: 135 },
        { key: 'total_retail_value', label: t('Stock Retail Value (TZS)'), accessor: 'total_retail_value', type: 'currency', width: 135 },
      ],
      rows: invItems,
      totalRow: {
        sku: t('GRAND TOTAL'),
        name: `${totals.total_products || invItems.length} ${t('Products')}`,
        sold_in_period: Number(totals.total_sold_in_period || 0),
        total_sold_all_time: Number(totals.total_sold_all_time || 0),
        remaining_stock: Number(totals.total_units_in_warehouse || 0),
        total_cost_value: Number(totals.total_cost_value || 0),
        total_retail_value: Number(totals.total_retail_value || 0),
      },
    });

    sheets.push({
      name: t('By Category'),
      title: `${shopName} — ${t('Sold vs Remaining Stock by Category')}`,
      subtitle: periodSub,
      columns: [
        { key: 'category_name', label: t('Category'), accessor: (r) => t(r.category_name), width: 165 },
        { key: 'products_count', label: t('Products'), accessor: 'products_count', type: 'number', width: 80 },
        { key: 'sold_in_period', label: t('Sold (Period)'), accessor: 'sold_in_period', type: 'number', width: 95 },
        { key: 'total_sold_all_time', label: t('Total Sold'), accessor: 'total_sold_all_time', type: 'number', width: 95 },
        { key: 'remaining_stock', label: t('Remaining in Stock'), accessor: 'remaining_stock', type: 'number', width: 110 },
        { key: 'total_cost_value', label: t('Stock Cost Value (TZS)'), accessor: 'total_cost_value', type: 'currency', width: 135 },
        { key: 'total_retail_value', label: t('Stock Retail Value (TZS)'), accessor: 'total_retail_value', type: 'currency', width: 135 },
      ],
      rows: invCats,
      totalRow: {
        category_name: t('GRAND TOTAL'),
        products_count: Number(totals.total_products || 0),
        sold_in_period: Number(totals.total_sold_in_period || 0),
        total_sold_all_time: Number(totals.total_sold_all_time || 0),
        remaining_stock: Number(totals.total_units_in_warehouse || 0),
        total_cost_value: Number(totals.total_cost_value || 0),
        total_retail_value: Number(totals.total_retail_value || 0),
      },
    });
  } else if (tab === 'finance' && isAdmin) {
    filenamePrefix = 'Profit_Loss';
    const plRows = data?.profit_loss_report?.by_product || [];
    const plTotals = data?.profit_loss_report?.totals || {};
    const summary = data?.summary || {};

    sheets.push({
      name: t('Profit & Loss Products'),
      title: `${shopName} — ${t('Profit & Loss by Product')}`,
      subtitle: periodSub,
      columns: [
        { key: 'sku', label: t('SKU'), accessor: 'sku', width: 95 },
        { key: 'product_name', label: t('Product'), accessor: 'product_name', width: 185 },
        { key: 'category_name', label: t('Category'), accessor: (r) => t(r.category_name), width: 130 },
        { key: 'qty_sold', label: t('Qty Sold'), accessor: 'qty_sold', type: 'number', width: 75 },
        { key: 'revenue', label: t('Sales Revenue (TZS)'), accessor: 'revenue', type: 'currency', width: 120 },
        { key: 'cogs', label: t('Cost / COGS (TZS)'), accessor: 'cogs', type: 'currency', width: 120 },
        { key: 'total_profit', label: t('Profit (TZS)'), accessor: 'total_profit', type: 'currency', width: 120 },
        { key: 'total_loss', label: t('Loss (TZS)'), accessor: 'total_loss', type: 'currency', width: 120 },
        { key: 'net_profit_loss', label: t('Net P&L (TZS)'), accessor: 'net_profit_loss', type: 'currency', width: 125 },
      ],
      rows: plRows,
      totalRow: {
        sku: t('GRAND TOTAL'),
        qty_sold: plRows.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
        revenue: plRows.reduce((s, r) => s + Number(r.revenue || 0), 0),
        cogs: plRows.reduce((s, r) => s + Number(r.cogs || 0), 0),
        total_profit: Number(plTotals.total_product_profit || 0),
        total_loss: Number(plTotals.total_product_loss || 0),
        net_profit_loss: Number(plTotals.total_product_profit || 0) - Number(plTotals.total_product_loss || 0),
      },
    });

    sheets.push({
      name: t('Income Statement'),
      title: `${shopName} — ${t('Business Profit & Loss Summary')}`,
      subtitle: periodSub,
      columns: [
        { key: 'metric', label: t('Financial Line Item'), accessor: 'metric', width: 280 },
        { key: 'amount', label: t('Amount (TZS)'), accessor: 'amount', type: 'currency', width: 150 },
      ],
      rows: [
        { metric: t('Gross Sales'), amount: Number(summary.gross_sales || 0) },
        { metric: t('Less: Authorized Discounts'), amount: -Number(summary.total_discounts || 0) },
        { metric: t('Net Sales Revenue'), amount: Number(summary.sales_revenue || 0) },
        { metric: t('Less: Cost of Goods Sold (COGS)'), amount: -Number(summary.cogs || 0) },
        { metric: t('Total Profit Across All Products'), amount: Number(plTotals.total_product_profit || 0) },
        { metric: t('Total Loss Across All Products (Below Cost + Stock Loss)'), amount: -Number(plTotals.total_product_loss || 0) },
        { metric: t('Less: Operating Expenses'), amount: -Number(plTotals.operating_expenses || 0) },
        { metric: t('Overall Net Profit / Loss'), amount: Number(plTotals.overall_net_profit_loss || 0) },
      ],
    });
  }

  if (sheets.length === 0) return null;

  const blob = buildExcelWorkbookBlob(sheets);
  const filename = `KAMPANGO_${filenamePrefix}_${startDate}_to_${endDate}.xls`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { filename, sheetCount: sheets.length, totalRows: sheets.reduce((s, sh) => s + sh.rows.length, 0) };
}
