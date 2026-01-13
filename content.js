function cleanText(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

function parseRow(tr) {
  const cells = Array.from(tr.querySelectorAll('td[role="cell"]'));
  if (cells.length < 3) return null;

  const itemCode = cleanText(cells[0]?.textContent);
  const description = cleanText(cells[1]?.textContent);

  const caseCell = cells[2];
  const unitCell = cells[3];
  const servingCell = cells[4];

  const caseInput = caseCell?.querySelector("input");
  const caseQtyRaw = caseInput ? caseInput.value : cleanText(caseCell?.textContent);
  const caseQty = caseQtyRaw === "" ? NaN : Number(caseQtyRaw);

  const unitInput = unitCell?.querySelector("input");
  const unitRaw = unitInput ? unitInput.value : cleanText(unitCell?.textContent);
  const unitQty = unitRaw === "" ? NaN : Number(unitRaw);
  const unit = Number.isNaN(unitQty) ? unitRaw : unitQty;
  const unitEditable = Boolean(unitInput);
  const unitHasValue = !Number.isNaN(unitQty) && unitQty > 0;
  const unitOnly = (unitEditable || unitHasValue) && !caseInput;

  const noOfServing = cleanText(servingCell?.textContent);

  const hasQty = !Number.isNaN(caseQty) || (unitRaw !== "" && unitRaw !== null && unitRaw !== undefined);
  if (!itemCode || !description || !hasQty) return null;
  return { itemCode, description, caseQty: Number.isNaN(caseQty) ? "" : caseQty, unit, noOfServing, unitOnly };
}

function scrapeOrder() {
  const rows = Array.from(document.querySelectorAll('tr[role="row"]'));
  return rows.map(parseRow).filter(Boolean);
}

function scrapeOrderHeader() {
  const root = document.querySelector(".overview-body");
  if (!root) return null;

  const getText = (label) => {
    const field = Array.from(root.querySelectorAll(".input-field"))
      .find(el => el.querySelector("label")?.textContent.trim() === label);
    return field?.querySelector("p")?.textContent.trim() || "";
  };

  const invoiceText = root.querySelector("p b")?.parentElement?.textContent || "";
  const invoice = invoiceText.replace("Invoice #", "").trim();

  return {
    invoice,
    siteNumber: getText("Site #"),
    siteName: getText("Site Name"),
    orderDate: getText("Order Date"),
    shipDate: getText("Ship Date")
  };
}

function scrapeColumnHeaders() {
  const headerRow = document.querySelector('tr[role="row"] th[role="columnheader"]')?.parentElement;
  if (!headerRow) return null;

  const headers = Array.from(headerRow.querySelectorAll('th[role="columnheader"]'))
    .slice(0, 5)
    .map(th => cleanText(th.querySelector("div")?.textContent || th.textContent));

  return headers.length ? headers : null;
}

function openPrintView(data) {
  const header = scrapeOrderHeader();
  const columnHeaders = scrapeColumnHeaders() || [
    "Item Code",
    "Item Description",
    "Case",
    "Unit",
    "No of Serving"
  ];
  const w = window.open("", "_blank");
  if (!w) return false;

  const rowsHtml = data.map(r => {
    const rowClass = r.unitOnly ? " class=\"unit-only\"" : "";
    return `
    <tr${rowClass}>
      <td>${r.itemCode}</td>
      <td>${r.description}</td>
      <td style="text-align:right;">${r.caseQty}</td>
      <td style="text-align:right;">${r.unit}</td>
      <td>${r.noOfServing}</td>
    </tr>
  `;
  }).join("");

  const titleText = header
    ? `Invoice# ${header.invoice} - ${header.siteName}`.trim()
    : "Order Export";

  const headerHtml = header ? `
    <div class="header">
      <div><strong>Invoice #:</strong> ${header.invoice}</div>
      <div><strong>Site Name:</strong> ${header.siteName}</div>
      <div><strong>Order Date:</strong> ${header.orderDate}</div>
      <div><strong>Ship Date:</strong> ${header.shipDate}</div>
      <div class="note"><strong>Note:</strong> Highlighted rows are sold in units.</div>
    </div>
  ` : `<h3>Order Export</h3>`;

  w.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8"/>
        <title>${titleText}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 24px;
          }
          .header {
            margin-bottom: 16px;
            font-size: 13px;
            line-height: 1.6;
          }
          table {
            border-collapse: collapse;
            width: 100%;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 8px;
            font-size: 12px;
          }
          th {
            background: #f4f4f4;
            text-align: left;
          }
          .unit-only td {
            background: #fff6bf;
          }
          @media print {
            .unit-only td {
              background: #fff6bf;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
        </style>
      </head>
      <body>
        ${headerHtml}
        <table>
          <thead>
            <tr>
              ${columnHeaders.map(h => `<th>${h}</th>`).join("")}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

      </body>
    </html>
  `);

  w.document.close();
  setTimeout(() => {
    w.focus();
    w.print();
  }, 250);
  return true;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "EXPORT_PDF") {
    const data = scrapeOrder();
    if (!data.length) return sendResponse({ ok: false, error: "No order rows found. Make sure the order list is visible." });

    const ok = openPrintView(data);
    if (!ok) return sendResponse({ ok: false, error: "Popup blocked. Allow popups for this site." });

    return sendResponse({ ok: true });
  }
});
