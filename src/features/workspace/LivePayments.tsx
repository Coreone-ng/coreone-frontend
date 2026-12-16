"use client";
import { useState } from "react";
import { AppButton, Field, Select } from "@/features/dashboard/components";
import {
  ModuleHeading,
  RecordsTable,
  TextArea,
} from "@/features/dashboard/ModuleUI";
import {
  formatMoney,
  humanize,
  toMinor,
  todayInLagos,
  type Account,
} from "./model";
import type {
  ApiPayment,
  ApiInvoice,
  ApiBill,
  ApiCreatePaymentRequest,
} from "./commerce-model";
import { useResource } from "./client";
import {
  ActionDialog,
  CursorPager,
  RemoteSelect,
  useCursor,
  useWrite,
} from "./CommerceUI";
import { ResourceState } from "./UI";
import styles from "@/features/dashboard/Dashboard.module.css";
export function PaymentEditor({
  orgId,
  contactId,
  document,
  direction = "in",
  onClose,
  onSaved,
}: {
  orgId: string;
  contactId?: string;
  document?: ApiInvoice | ApiBill;
  direction?: "in" | "out";
  onClose: () => void;
  onSaved: () => void;
}) {
  const [party, setParty] = useState(contactId || document?.contact.id || "");
  const [way, setWay] = useState(direction);
  const [currency, setCurrency] = useState(document?.currency || "");
  const [amount, setAmount] = useState(
    document ? (document.balance_due.amount / 100).toFixed(2) : "",
  );
  const [selected, setSelected] = useState(document?.id || "");
  const [allocated, setAllocated] = useState(
    document ? (document.balance_due.amount / 100).toFixed(2) : "",
  );
  const accounts = useResource<{ data: Account[] }>(
    `orgs/${orgId}/accounts?type=asset`,
  );
  const write = useWrite();
  return (
    <ActionDialog
      title={way === "in" ? "Record Payment Received" : "Record Vendor Payment"}
      submit="Record payment"
      onClose={onClose}
      onSubmit={async (data) => {
        const minor = toMinor(amount);
        const allocation = allocated ? toMinor(allocated) : 0;
        if (!minor) throw Error("Enter a positive payment amount.");
        if (allocation > minor)
          throw Error("The allocation cannot exceed the payment.");
        const body: ApiCreatePaymentRequest = {
          contact_id: party,
          amount: minor,
          direction: way,
          payment_date: String(data.get("payment_date")),
          method: String(
            data.get("method"),
          ) as ApiCreatePaymentRequest["method"],
          ...(currency
            ? { currency: currency as ApiCreatePaymentRequest["currency"] }
            : {}),
          ...(data.get("account_id")
            ? { account_id: String(data.get("account_id")) }
            : {}),
          ...(data.get("fx_rate")
            ? { fx_rate: String(data.get("fx_rate")) }
            : {}),
          reference: String(data.get("reference")),
          notes: String(data.get("notes")),
          allocations:
            selected && allocation
              ? [
                  {
                    amount: allocation,
                    ...(way === "in"
                      ? { invoice_id: selected }
                      : { bill_id: selected }),
                  },
                ]
              : [],
        };
        await write(`orgs/${orgId}/payments`, body);
        onSaved();
      }}
    >
      <p className={styles.inlineNotice}>
        This records a real payment and posts it to your books. It does not
        transfer money from a bank. Any unallocated amount stays on the
        contact’s account.
      </p>
      {!document && (
        <Select
          label="Payment Direction"
          value={way}
          onChange={(event) => {
            setWay(event.target.value as "in" | "out");
            setSelected("");
            setParty("");
          }}
        >
          <option value="in">Received</option>
          <option value="out">Paid to vendor</option>
        </Select>
      )}
      <RemoteSelect
        label="Payment Contact"
        disabled={!!document}
        path={`orgs/${orgId}/contacts?type=${way === "in" ? "customer" : "vendor"}`}
        value={party}
        onChange={(value) => {
          setParty(value);
          setSelected("");
        }}
        selectedLabel={document?.contact.display_name}
        required
      />
      <Select
        label="Payment Currency"
        disabled={!!document}
        value={currency}
        onChange={(event) => setCurrency(event.target.value)}
      >
        <option value="">Contact / business default</option>
        {["NGN", "USD", "GBP", "EUR"].map((value) => (
          <option key={value}>{value}</option>
        ))}
      </Select>
      <Field
        label="Exchange Rate (if foreign currency)"
        name="fx_rate"
        inputMode="decimal"
        placeholder="API default when left empty"
      />
      <Field
        label="Payment Date"
        name="payment_date"
        type="date"
        defaultValue={todayInLagos()}
        required
      />
      <Field
        label="Payment Amount"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        inputMode="decimal"
        required
      />
      <Select label="Payment Method" name="method">
        {[
          "bank_transfer",
          "cash",
          "card",
          "pos",
          "mobile_money",
          "cheque",
          "online",
          "other",
        ].map((value) => (
          <option key={value} value={value}>
            {humanize(value)}
          </option>
        ))}
      </Select>
      <ResourceState
        {...accounts}
        variant="progress"
        label="Loading payment accounts"
      />
      <Select label="Payment Account" name="account_id">
        <option value="">API default cash / bank account</option>
        {accounts.data?.data
          .filter((account) => !account.archived_at)
          .map((account) => (
            <option key={account.id} value={account.id}>
              {account.code} · {account.name}
            </option>
          ))}
      </Select>
      {party && (
        <>
          <RemoteSelect
            label={way === "in" ? "Allocate to Invoice" : "Allocate to Bill"}
            path={`orgs/${orgId}/${way === "in" ? "invoices" : "bills"}?contact_id=${party}&has_balance=true`}
            value={selected}
            onChange={setSelected}
            selectedLabel={
              document &&
              ("invoice_number" in document
                ? document.invoice_number
                : document.bill_number)
            }
          />
          {selected && (
            <Field
              label="Allocation Amount"
              value={allocated}
              onChange={(event) => setAllocated(event.target.value)}
              inputMode="decimal"
              required
            />
          )}
        </>
      )}
      <Field label="Reference" name="reference" maxLength={100} />
      <TextArea label="Notes" name="notes" maxLength={2000} />
    </ActionDialog>
  );
}
export function PaymentList({
  orgId,
  contactId,
}: {
  orgId: string;
  contactId: string;
}) {
  const [create, setCreate] = useState(false);
  const [direction, setDirection] = useState("");
  const [view, setView] = useState<ApiPayment>();
  const [voiding, setVoiding] = useState<ApiPayment>();
  const list = useCursor<ApiPayment>(
    `orgs/${orgId}/payments?contact_id=${contactId}${direction ? `&direction=${direction}` : ""}`,
  );
  const write = useWrite();
  return (
    <>
      <ModuleHeading
        section="Payments"
        title="Payments"
        description="Recorded payments and their allocations."
      >
        <AppButton onClick={() => setCreate(true)}>Record Payment</AppButton>
      </ModuleHeading>
      <Select
        label="Payment direction filter"
        value={direction}
        onChange={(event) => setDirection(event.target.value)}
      >
        <option value="">All payments</option>
        <option value="in">Received</option>
        <option value="out">Paid</option>
      </Select>
      <ResourceState {...list} variant="table" label="Loading payments" />
      {list.data && (
        <RecordsTable
          pagination={false}
          label="Live payments"
          headers={[
            "Number",
            "Date",
            "Direction",
            "Amount",
            "Method",
            "Status",
            "Action",
          ]}
          rows={list.data.data.map((payment) => ({
            id: payment.id,
            cells: [
              payment.payment_number,
              payment.payment_date,
              humanize(payment.direction),
              formatMoney(payment.amount),
              humanize(payment.method),
              payment.voided_at ? "Void" : "Recorded",
            ],
            actions: [
              { label: "View", onClick: () => setView(payment) },
              ...(!payment.voided_at
                ? [
                    {
                      label: "Void Payment",
                      danger: true,
                      onClick: () => setVoiding(payment),
                    },
                  ]
                : []),
            ],
          }))}
        />
      )}
      <CursorPager resource={list} />
      {create && (
        <PaymentEditor
          orgId={orgId}
          contactId={contactId}
          onClose={() => setCreate(false)}
          onSaved={list.reload}
        />
      )}{" "}
      {view && (
        <ActionDialog
          title={view.payment_number}
          submit="Close"
          onClose={() => setView(undefined)}
          onSubmit={async () => {}}
        >
          <p>
            {formatMoney(view.amount)} · {humanize(view.method)} ·{" "}
            {view.payment_date}
          </p>
          <RecordsTable
            label="Payment allocations"
            headers={["Document", "Amount"]}
            rows={view.allocations.map((allocation, index) => ({
              id: String(index),
              cells: [
                allocation.invoice_number ||
                  allocation.bill_number ||
                  "Unallocated",
                formatMoney(allocation.amount),
              ],
            }))}
          />
          <p>Unallocated: {formatMoney(view.unallocated)}</p>
        </ActionDialog>
      )}
      {voiding && (
        <ActionDialog
          title="Void Payment?"
          danger
          onClose={() => setVoiding(undefined)}
          onSubmit={async (data) => {
            await write(`orgs/${orgId}/payments/${voiding.id}/void`, {
              reason: String(data.get("reason")),
              date: String(data.get("date")),
            });
            list.reload();
          }}
        >
          <p>
            This reverses the payment’s accounting entries and reopens affected
            invoice/bill balances.
          </p>
          <Field label="Void reason" name="reason" maxLength={500} required />
          <Field
            label="Void date"
            name="date"
            type="date"
            defaultValue={todayInLagos()}
            required
          />
        </ActionDialog>
      )}
    </>
  );
}
