const CDN_LOGO_URL =
  'https://res.cloudinary.com/uuhuaten/image/upload/v1794913445/bl-jewels/branding/bl-jewels-official-logo-mwkl4c0d-fzya.png';

const esc = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Opens a crisp, single-page A4 luxury receipt window for Shagun Gullak installment payments
 * (works identically across Client Dashboard, Guest Click-to-Pay, and Admin Portal).
 */
export function openGullakReceiptWindow(receipt) {
  if (!receipt) return false;
  const win = window.open('', '_blank', 'width=920,height=780');
  if (!win) return false;

  const origin = window.location.origin;
  const logoUrl = `${origin}/images/bl-jewels-logo.png`;
  const bisUrl = `${origin}/images/bis-bureau-of-indian-standards.png`;
  const formattedAmt = `₹${Number(receipt.amountPaid || 0).toLocaleString('en-IN')}`;
  const formattedPrincipal = `₹${Number(receipt.totalPrincipalPaid || 0).toLocaleString('en-IN')}`;
  const paidDate = receipt.paidAt
    ? new Date(receipt.paidAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('en-IN');
  const dueDate = receipt.dueDate
    ? new Date(receipt.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
  const maturityDate = receipt.maturityDate
    ? new Date(receipt.maturityDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';

  const statusText = receipt.isLate ? 'Paid (Late)' : 'Paid On Time';
  const statusBg = receipt.isLate ? '#fffbeb' : '#ecfdf5';
  const statusColor = receipt.isLate ? '#b45309' : '#047857';
  const statusBorder = receipt.isLate ? '#fde68a' : '#a7f3d0';
  const nomineeText = receipt.nomineeName
    ? `${receipt.nomineeName}${receipt.nomineeRelationship ? ` (${receipt.nomineeRelationship})` : ''}`
    : 'Registered Nominee';

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>BL Jewels — Shagun Gullak Receipt (${esc(receipt.receiptNumber || receipt.gullakId)})</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          * { box-sizing: border-box; }
          body {
            font-family: 'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            font-variant-numeric: tabular-nums lining-nums;
            color: #1c1410;
            margin: 0;
            padding: 24px 16px 36px;
            background: #f5f0e8;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .sheet {
            max-width: 760px;
            margin: 0 auto;
            background: #ffffff;
            border: 1.5px solid #dfcfb9;
            border-radius: 18px;
            overflow: hidden;
            box-shadow: 0 18px 48px rgba(28, 20, 16, 0.08);
          }
          .inner {
            padding: 26px 32px 24px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 16px;
            border-bottom: 1.5px solid #eadecf;
            padding-bottom: 18px;
            margin-bottom: 20px;
          }
          .brand-wrap {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          .logo {
            height: 46px;
            width: auto;
            max-width: 210px;
            object-fit: contain;
            display: block;
          }
          .subtitle {
            font-size: 10.5px;
            color: #9c7d46;
            letter-spacing: 1.8px;
            text-transform: uppercase;
            font-weight: 700;
          }
          .right-meta {
            text-align: right;
            font-size: 12px;
            line-height: 1.65;
          }
          .badge {
            display: inline-block;
            padding: 4px 12px;
            background: ${statusBg};
            color: ${statusColor};
            border: 1px solid ${statusBorder};
            border-radius: 999px;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.6px;
            text-transform: uppercase;
            margin-bottom: 4px;
          }
          .grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
            margin-bottom: 20px;
          }
          .card {
            background: #faf7f2;
            border: 1px solid #eadecf;
            border-radius: 12px;
            padding: 13px 16px;
            font-size: 12px;
            line-height: 1.65;
          }
          .card-title {
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 1.3px;
            color: #930303;
            font-weight: 800;
            margin-bottom: 6px;
            border-bottom: 1px solid #eadecf;
            padding-bottom: 4px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12.5px;
            border-radius: 10px;
            overflow: hidden;
            border: 1px solid #eadecf;
          }
          th {
            background: #930303;
            color: #ffffff;
            text-align: left;
            padding: 10px 14px;
            font-size: 10.5px;
            letter-spacing: 0.9px;
            text-transform: uppercase;
          }
          td {
            padding: 12px 14px;
            border-bottom: 1px solid #f1eae0;
            vertical-align: top;
          }
          .amount {
            text-align: right;
            font-weight: 800;
            color: #930303;
            font-size: 16px;
            white-space: nowrap;
          }
          .summary-strip {
            margin-top: 16px;
            padding: 14px 18px;
            background: linear-gradient(135deg, #faf7f2 0%, #fffdf9 100%);
            border: 1px solid #dfcfb9;
            border-radius: 12px;
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
          }
          .stat-label {
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            color: #78716c;
            font-weight: 700;
          }
          .stat-val {
            font-size: 15px;
            font-weight: 800;
            color: #1c1410;
            margin-top: 2px;
          }
          .guarantee {
            margin-top: 20px;
            padding-top: 16px;
            border-top: 1px dashed #d6c8b5;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 14px;
            font-size: 11px;
            color: #57534e;
            line-height: 1.5;
          }
          .bis {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .bis img {
            height: 30px;
            width: auto;
            object-fit: contain;
          }
          .actions {
            text-align: center;
            margin-top: 18px;
            display: flex;
            justify-content: center;
            gap: 10px;
          }
          .btn {
            background: #930303;
            color: #fff;
            border: none;
            padding: 10px 22px;
            border-radius: 10px;
            font-weight: 700;
            font-size: 12px;
            cursor: pointer;
          }
          .btn-sec {
            background: #ffffff;
            color: #44403c;
            border: 1px solid #d6d3d1;
            padding: 10px 18px;
            border-radius: 10px;
            font-weight: 600;
            font-size: 12px;
            cursor: pointer;
          }
          @media print {
            body { padding: 0; background: #ffffff; }
            .sheet { box-shadow: none; border-color: #d6c8b5; }
            .actions { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="inner">
            <div class="header">
              <div class="brand-wrap">
                <img
                  src="${logoUrl}"
                  onerror="this.onerror=null;this.src='${CDN_LOGO_URL}';"
                  alt="BL Jewels"
                  class="logo"
                />
                <div class="subtitle">Shagun Gullak (10+1) &bull; Official Installment Receipt</div>
              </div>
              <div class="right-meta">
                <div><span class="badge">${esc(statusText)}</span></div>
                <div><strong>Receipt No:</strong> ${esc(receipt.receiptNumber || 'SGR-VERIFIED')}</div>
                <div><strong>Gullak ID:</strong> <span style="color:#930303;font-weight:800;">${esc(receipt.gullakId)}</span></div>
              </div>
            </div>

            <div class="grid">
              <div class="card">
                <div class="card-title">Subscriber &amp; Nominee</div>
                <div><strong>${esc(receipt.subscriberName || 'Valued Patron')}</strong></div>
                ${receipt.subscriberPhone ? `<div>Mobile: ${esc(receipt.subscriberPhone)}</div>` : ''}
                ${receipt.subscriberEmail ? `<div>Email: ${esc(receipt.subscriberEmail)}</div>` : ''}
                <div>Nominee: <strong>${esc(nomineeText)}</strong></div>
              </div>
              <div class="card">
                <div class="card-title">Payment &amp; Plan Metadata</div>
                <div><strong>Paid Timestamp:</strong> ${esc(paidDate)}</div>
                <div><strong>Installment Due:</strong> ${esc(dueDate)}</div>
                <div><strong>Payment Mode:</strong> <span style="text-transform:uppercase;">${esc(receipt.paymentMethod || 'razorpay')}</span> (${esc(receipt.paidBy || 'self')})</div>
                <div><strong>Transaction Ref:</strong> <span>${esc(receipt.transactionId || 'VERIFIED')}</span></div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Installment Description</th>
                  <th>Schedule</th>
                  <th>Status</th>
                  <th style="text-align:right;">Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Shagun Gullak 10+1 Monthly Installment (#${receipt.monthNumber} of ${receipt.tenureMonths || 10})</strong><br/>
                    <span style="font-size:11px;color:#78716c;">Advance purchase credit towards BIS 916 gold, diamond &amp; gemstone jewellery.</span>
                  </td>
                  <td>Month ${receipt.monthNumber}/${receipt.tenureMonths || 10}</td>
                  <td>${receipt.isLate ? 'Late Paid' : 'On Time'}</td>
                  <td class="amount">${formattedAmt}</td>
                </tr>
              </tbody>
            </table>

            <div class="summary-strip">
              <div>
                <div class="stat-label">Installments Paid</div>
                <div class="stat-val">${receipt.paidCount || receipt.monthNumber} / ${receipt.tenureMonths || 10}</div>
              </div>
              <div>
                <div class="stat-label">Total Principal Deposited</div>
                <div class="stat-val" style="color:#930303;">${formattedPrincipal}</div>
              </div>
              <div style="text-align:right;">
                <div class="stat-label">Plan Maturity Date</div>
                <div class="stat-val">${maturityDate}</div>
              </div>
            </div>

            <div class="guarantee">
              <div class="bis">
                <img
                  src="${bisUrl}"
                  onerror="this.style.display='none'"
                  alt="BIS Hallmark"
                />
                <span>
                  <strong style="color:#1c1410;">100% Certified BIS 916 Hallmark Purity Guarantee</strong><br/>
                  Digitally verified receipt. Non-interest deposit redeemable per Shagun Gullak 10+1 Terms.
                </span>
              </div>
              <div style="text-align:right;">
                <strong style="color:#930303;">BL Jewels Atelier</strong><br/>
                Shop No. 01, Suresh Mall, Civil Lines, Agra 282002
              </div>
            </div>
          </div>
        </div>

        <div class="actions">
          <button class="btn" onclick="window.print()">Print / Save as PDF</button>
          <button class="btn-sec" onclick="window.close()">Close</button>
        </div>

        <script>
          window.addEventListener('load', () => {
            const imgs = Array.from(document.images || []);
            const waitImgs = Promise.all(
              imgs.map((img) =>
                img.complete
                  ? Promise.resolve()
                  : new Promise((res) => {
                      img.onload = res;
                      img.onerror = res;
                    })
              )
            );
            Promise.race([waitImgs, new Promise((r) => setTimeout(r, 1200))]).then(() => {
              setTimeout(() => window.print(), 180);
            });
          });
        </script>
      </body>
    </html>
  `;

  win.document.write(html);
  win.document.close();
  return true;
}
