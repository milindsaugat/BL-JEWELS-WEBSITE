/**
 * Opens a crisp, single-page A4 luxury receipt window for Shagun Gullak installment payments
 * (works seamlessly for both Guest Click-to-Pay payers and Dashboard Subscribers).
 */
export function openGullakReceiptWindow(receipt) {
  if (!receipt) return false;
  const win = window.open('', '_blank', 'width=880,height=740');
  if (!win) return false;

  const origin = window.location.origin;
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

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>BL Jewels — Shagun Gullak Receipt (${receipt.receiptNumber || receipt.gullakId})</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            color: #1c1917;
            margin: 0;
            padding: 20px;
            background: #ffffff;
          }
          .sheet {
            max-width: 740px;
            margin: 0 auto;
            border: 1.5px solid #d6d3d1;
            border-radius: 14px;
            padding: 26px 30px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #930303;
            padding-bottom: 16px;
            margin-bottom: 18px;
          }
          .logo { height: 48px; width: auto; display: block; }
          .subtitle { font-size: 11px; color: #78716c; letter-spacing: 1.5px; text-transform: uppercase; margin-top: 4px; font-weight: 700; }
          .right-meta { text-align: right; font-size: 12px; line-height: 1.6; }
          .badge {
            display: inline-block;
            padding: 3px 10px;
            background: #ecfdf5;
            color: #047857;
            border: 1px solid #a7f3d0;
            border-radius: 999px;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
          }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
          .card { background: #faf7f2; border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px 14px; font-size: 12px; line-height: 1.65; }
          .card-title { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #930303; font-weight: 700; margin-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 8px; }
          th { background: #930303; color: #ffffff; text-align: left; padding: 9px 12px; font-size: 11px; letter-spacing: 0.6px; text-transform: uppercase; }
          td { padding: 10px 12px; border-bottom: 1px solid #e7e5e4; }
          .amount { text-align: right; font-weight: 800; color: #930303; font-size: 15px; }
          .totals { margin-top: 14px; padding: 12px 14px; background: #faf7f2; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
          .guarantee {
            margin-top: 20px;
            padding-top: 14px;
            border-top: 1px dashed #d6d3d1;
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 11px;
            color: #57534e;
          }
          .bis { display: flex; align-items: center; gap: 8px; }
          .bis img { height: 26px; width: auto; }
          .actions { text-align: center; margin-top: 18px; }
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
          @media print { .actions { display: none !important; } body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="sheet">
          <div class="header">
            <div>
              <img src="${origin}/images/bl-jewels-logo.png" alt="BL Jewels" class="logo" />
              <div class="subtitle">Shagun Gullak 10+1 &bull; Installment Payment Receipt</div>
            </div>
            <div class="right-meta">
              <div><span class="badge">${receipt.isLate ? 'Paid (Late)' : 'Paid On Time'}</span></div>
              <div><strong>Receipt No:</strong> ${receipt.receiptNumber || 'SGR-VERIFIED'}</div>
              <div><strong>Gullak ID:</strong> <span style="font-family:monospace;color:#930303;font-weight:700;">${receipt.gullakId}</span></div>
            </div>
          </div>

          <div class="grid">
            <div class="card">
              <div class="card-title">Subscriber Details</div>
              <div><strong>${receipt.subscriberName || 'Valued Patron'}</strong></div>
              ${receipt.subscriberPhone ? `<div>Phone: ${receipt.subscriberPhone}</div>` : ''}
              ${receipt.subscriberEmail ? `<div>Email: ${receipt.subscriberEmail}</div>` : ''}
              ${receipt.nomineeName ? `<div>Nominee: ${receipt.nomineeName}</div>` : ''}
            </div>
            <div class="card">
              <div class="card-title">Payment &amp; Schedule Metadata</div>
              <div><strong>Paid On:</strong> ${paidDate}</div>
              <div><strong>Due Date:</strong> ${dueDate}</div>
              <div><strong>Mode:</strong> ${String(receipt.paymentMethod || 'razorpay').toUpperCase()} (${receipt.paidBy || 'self'})</div>
              <div><strong>Ref / Txn ID:</strong> <span style="font-family:monospace;">${receipt.transactionId || 'VERIFIED'}</span></div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Installment Description</th>
                <th>Status</th>
                <th style="text-align:right;">Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Shagun Gullak 10+1 Monthly Installment (#${receipt.monthNumber} of ${receipt.tenureMonths || 10})</strong><br/>
                  <span style="font-size:11px;color:#78716c;">Advance purchase installment towards diamond, gemstone, plain gold or preset solitaire jewellery.</span>
                </td>
                <td>${receipt.isLate ? 'Confirmed (Late)' : 'Confirmed (On Time)'}</td>
                <td class="amount">${formattedAmt}</td>
              </tr>
            </tbody>
          </table>

          <div class="totals">
            <span><strong>Total Principal Deposited So Far (${receipt.paidCount || receipt.monthNumber}/${receipt.tenureMonths || 10} months):</strong></span>
            <span style="font-size:16px;font-weight:800;color:#1c1917;">${formattedPrincipal}</span>
          </div>

          <div class="guarantee">
            <div class="bis">
              <img src="${origin}/images/bis-bureau-of-indian-standards.png" alt="BIS Hallmark" />
              <span><strong>100% Certified BIS 916 Hallmark Purity Guarantee</strong><br/>No interest paid on deposits. Redeemable as per Shagun Gullak 10+1 T&amp;C.</span>
            </div>
            <div style="text-align:right;">
              <strong>BL Jewels</strong><br/>
              Suresh Mall, Civil Lines, Agra, UP 282002
            </div>
          </div>
        </div>

        <div class="actions">
          <button class="btn" onclick="window.print()">Print / Save as PDF</button>
        </div>

        <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
      </body>
    </html>
  `;

  win.document.write(html);
  win.document.close();
  return true;
}
