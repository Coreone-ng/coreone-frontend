"use client";
import type { ApiInvoice, ApiBill, ApiExpense } from "./commerce-model";
import { formatMoney, humanize } from "./model";
import styles from "@/features/dashboard/Dashboard.module.css";
import ui from "@/features/dashboard/Modules.module.css";
type Document = ApiInvoice | ApiBill | ApiExpense;
export const docNumber = (doc: Document) =>
  "invoice_number" in doc
    ? doc.invoice_number
    : "bill_number" in doc
      ? doc.bill_number
      : doc.expense_number;
export const docDate = (doc: Document) =>
  "issue_date" in doc
    ? doc.issue_date
    : "bill_date" in doc
      ? doc.bill_date
      : doc.payment_date;
export const docParty = (doc: Document) =>
  "contact" in doc ? doc.contact.display_name : doc.payee;
export function DocumentPaper({
  document,
  business,
  logoPreview,
}: {
  logoPreview?: string;
  document: Document;
  business?: { name: string; address?: string | null; email?: string | null };
}) {
  return (
    <article className={ui.printPaper} aria-label="Financial document">
      <div className={ui.paperTop}>
        <div>
          <h2 className={ui.invoiceName}>
            {logoPreview && (
              <img src={logoPreview} alt="" width={42} height={42} />
            )}
            {business?.name || docParty(document)}
          </h2>
          {business?.address && <p>{business.address}</p>}
          {business?.email && <p>{business.email}</p>}
        </div>
        <strong>{humanize(document.status)}</strong>
      </div>
      <h1>{docNumber(document)}</h1>
      {"title" in document && document.title && <h3>{document.title}</h3>}
      <p>
        {docParty(document)} · {docDate(document)}
      </p>
      {"due_date" in document && <p>Due: {document.due_date}</p>}
      <div className={styles.tableScroll}>
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Quantity</th>
              <th>Rate / Amount</th>
              <th>Tax</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {document.lines?.map((line) => (
              <tr key={line.id}>
                <td>
                  {line.description ||
                    ("account" in line ? line.account.name : "")}
                </td>
                <td>{"quantity" in line ? line.quantity : "1"}</td>
                <td>
                  {formatMoney(
                    "unit_price" in line ? line.unit_price : line.amount,
                  )}
                </td>
                <td>{formatMoney(line.tax_amount)}</td>
                <td>
                  {formatMoney(
                    "line_total" in line ? line.line_total : line.amount,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className={styles.invoiceTotals}>
        <div>
          <dt>Subtotal</dt>
          <dd>{formatMoney(document.subtotal)}</dd>
        </div>
        {"discount_amount" in document && (
          <div>
            <dt>Discount</dt>
            <dd>{formatMoney(document.discount_amount)}</dd>
          </div>
        )}
        <div>
          <dt>Tax</dt>
          <dd>{formatMoney(document.tax_amount)}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{formatMoney(document.total)}</dd>
        </div>
        {"balance_due" in document && (
          <>
            <div>
              <dt>Paid</dt>
              <dd>{formatMoney(document.amount_paid)}</dd>
            </div>
            <div>
              <dt>Balance due</dt>
              <dd>{formatMoney(document.balance_due)}</dd>
            </div>
          </>
        )}
      </dl>
      {"customer_notes" in document && <p>{document.customer_notes}</p>}
      {"terms" in document && <p>{document.terms}</p>}
      {"internal_notes" in document && document.internal_notes && (
        <p>Internal notes: {document.internal_notes}</p>
      )}
    </article>
  );
}
