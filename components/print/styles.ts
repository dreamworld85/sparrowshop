/** Styles for the printable invoice (A4) and shipping label (4×6 in) pages */
export const INVOICE_CSS = `
@page { size: A4; margin: 10mm; }
body { background: #eef0f3; color: #111; }
.print-wrap { padding: 16px; }
.invoice-page { background: #fff; width: 190mm; min-height: 270mm; margin: 0 auto 16px; padding: 10mm; box-shadow: 0 2px 12px rgba(0,0,0,.08);
  font: 10.5px/1.45 "Plus Jakarta Sans", Arial, sans-serif; display: flex; flex-direction: column; break-after: page; }
.invoice-page:last-child { break-after: auto; }
.invoice-page p { margin: 0; }
.b { font-weight: 700; } .muted { color: #666; } .small { font-size: 9px; } .block { display: block; } .pre { white-space: pre-line; } .mt { margin-top: 8px !important; }
.label { text-transform: uppercase; letter-spacing: .06em; font-size: 8.5px; font-weight: 700; color: #666; margin-bottom: 3px !important; }
.inv-head { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 10px; }
.inv-brand { display: flex; flex-direction: column; gap: 6px; max-width: 55%; }
.inv-logo { max-height: 48px; max-width: 180px; object-fit: contain; object-position: left; }
.inv-storename { font-size: 20px; font-weight: 800; }
.inv-title { text-align: right; }
.inv-title h1 { margin: 0; font-size: 20px; letter-spacing: .02em; }
.kv { border-collapse: collapse; margin-left: auto; margin-top: 6px; }
.kv th { text-align: left; font-weight: 600; color: #555; padding: 1px 10px 1px 0; }
.kv td { text-align: right; padding: 1px 0; }
.inv-parties { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 10px 0; border-bottom: 1px solid #ccc; }
.inv-items { width: 100%; border-collapse: collapse; margin-top: 10px; }
.inv-items th, .inv-items td { border: 1px solid #bbb; padding: 4px 5px; text-align: right; vertical-align: top; }
.inv-items th { background: #f1f1f4; font-size: 9px; }
.inv-items .l { text-align: left; }
.inv-items .rate { display: block; color: #666; font-size: 8.5px; }
.inv-items tfoot td { background: #f7f7f9; }
.inv-bottom { display: grid; grid-template-columns: 1.4fr 1fr; gap: 16px; margin-top: 12px; }
.inv-rates { border-collapse: collapse; margin-top: 8px; }
.inv-rates th, .inv-rates td { border: 1px solid #ccc; padding: 2px 8px; text-align: right; }
.inv-rates .l { text-align: left; }
.sum { width: 100%; }
.sum .grand th, .sum .grand td { border-top: 2px solid #111; font-size: 13px; font-weight: 800; padding-top: 4px; color: #111; }
.sign { margin-top: 18px; text-align: right; }
.sign img { max-height: 52px; max-width: 170px; margin: 6px 0 2px auto; display: block; object-fit: contain; }
.sign-space { height: 52px; }
.inv-foot { margin-top: auto; padding-top: 12px; text-align: center; color: #777; font-size: 9px; }
@media print {
  body { background: #fff; }
  .print-wrap { padding: 0; }
  .invoice-page { box-shadow: none; margin: 0; width: auto; min-height: 274mm; padding: 0; }
}
`;

export const LABEL_CSS = `
@page { size: 4in 6in; margin: 0; }
body { background: #eef0f3; color: #000; }
.print-wrap { padding: 16px; }
.label-page { background: #fff; width: 4in; height: 6in; box-sizing: border-box; margin: 0 auto 16px; padding: .12in; border: 1px dashed #999;
  font: 10px/1.3 Arial, Helvetica, sans-serif; display: flex; flex-direction: column; gap: .06in; overflow: hidden; break-after: page; }
.label-page:last-child { break-after: auto; }
.label-page p { margin: 0; }
.b { font-weight: 700; }
.lb-top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #000; padding-bottom: .05in; }
.lb-courier { font-size: 13px; font-weight: 800; text-transform: uppercase; }
.lb-small { font-size: 8.5px; }
.lb-pay { border: 2px solid #000; padding: 2px 6px; text-align: center; }
.lb-pay span { display: block; font-size: 15px; font-weight: 900; letter-spacing: .05em; }
.lb-pay b { font-size: 9px; }
.lb-pay.cod { background: #000; color: #fff; }
.lb-pay.cod b { font-size: 12px; }
.lb-barcode { text-align: center; min-height: .7in; display: grid; place-items: center; border-bottom: 1px solid #000; padding-bottom: .04in; }
.lb-awb-empty { font-size: 10px; padding: .2in 0; }
.lb-label { font-size: 8px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #333; }
.lb-to { font-size: 11px; line-height: 1.35; border-bottom: 1px solid #000; padding-bottom: .05in; }
.lb-name { font-size: 14px; font-weight: 800; }
.lb-pin { font-size: 14px; font-weight: 800; }
.lb-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: .08in; border-bottom: 1px solid #000; padding-bottom: .05in; align-items: center; }
.lb-facts { font-size: 9.5px; }
.lb-items { font-size: 9px; border-bottom: 1px solid #000; padding-bottom: .05in; }
.lb-item { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lb-from { font-size: 8.5px; margin-top: auto; }
.a4 .label-page { margin-bottom: 16px; }
@media print {
  body { background: #fff; }
  .print-wrap { padding: 0; }
  .label-page { margin: 0; border: none; }
}
`;

export const BAR_CSS = `
.print-bar { position: sticky; top: 0; z-index: 10; display: flex; gap: 8px; align-items: center; justify-content: center; flex-wrap: wrap;
  background: #2b1a66; color: #fff; padding: 10px 16px; font: 600 13px "Plus Jakarta Sans", Arial, sans-serif; }
.print-bar button, .print-bar a { background: #ffd60a; color: #111; border: 0; border-radius: 8px; padding: 8px 14px; font: inherit; cursor: pointer; text-decoration: none; }
.print-bar .ghost { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.5); }
.print-note { max-width: 720px; margin: 16px auto; background: #fff7d6; border: 1px solid #f0d36b; border-radius: 10px; padding: 12px 16px; font: 13px/1.5 "Plus Jakarta Sans", Arial, sans-serif; }
@media print { .print-bar, .print-note { display: none !important; } }
`;
