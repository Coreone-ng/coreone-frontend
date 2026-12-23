"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Icon,
  Panel,
  Dialog,
  AppButton,
} from "@/features/dashboard/components";
import { RecordsTable } from "@/features/dashboard/ModuleUI";
import { Plot } from "@/features/dashboard/Overview";
import { downloadDemoCsv } from "@/features/dashboard/demo";
import { usePreview, Glyph } from "./Preview";
import { health, queue, href, periods } from "./model";
import a from "./Admin.module.css";
import d from "@/features/dashboard/Dashboard.module.css";

export function Pill({ value }: { value: string }) {
  const theme = [
    "Suspended",
    "Rejected",
    "Failed",
    "High",
    "Escalated",
  ].includes(value)
    ? "red"
    : [
          "Healthy",
          "Active",
          "Approved",
          "Resolved",
          "Success",
          "Paid",
          "Low",
        ].includes(value)
      ? "green"
      : ["Free", "Inactive"].includes(value)
        ? "gray"
        : value === "Pro"
          ? "blue"
          : "orange";
  return (
    <span className={a.pill} data-tone={theme}>
      • {value}
    </span>
  );
}

function Growth({
  period,
  title = "Platform growth",
}: {
  period: number;
  title?: string;
}) {
  const [range, setRange] = useState("This Month");
  return (
    <Panel className={d.chartCard}>
      <div className={d.chartHeader}>
        <div>
          <h2>{title}</h2>
          <p>New users across individuals &amp; businesses</p>
        </div>
        <select
          aria-label="Platform growth period"
          value={range}
          onChange={(event) => setRange(event.target.value)}
        >
          {["This Month", "This Quarter", "This Year"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      <div className={d.legend}>
        <span>
          <i style={{ background: "#12b76a" }} />
          Individual
        </span>
        <span>
          <i style={{ background: "#2e90fa" }} />
          Businesses
        </span>
      </div>
      <Plot
        type="cash"
        label={`Individual and business growth, ${range}, ${periods[period]}`}
        period={range}
        scale={[1.18, 1, 0.82, 0.63][period]}
      />
      <p className={d.chartCaption}>Month</p>
    </Panel>
  );
}

const extras = [
  ["Pending Devices", "BulkCheck", "devices"],
  ["Open Cases", "BulkFlag", "compliance"],
  ["Active Members", "administration", "administration"],
] as const;

export function Overview({ period }: { period: number }) {
  const { data, cards, setCards } = usePreview();
  const [slot, setSlot] = useState<number>();
  const [detail, setDetail] = useState("");
  const counts = [
    data.devices.filter((r) => r.status === "Pending").length,
    data.compliance.filter((r) => r.status !== "Resolved").length,
    data.administration.filter((r) => r.status === "Active").length,
  ];
  const metrics = [
    [
      "Total Businesses",
      "BoldBuilding",
      ["1,320", "1,284", "1,246", "1,204"][period],
    ],
    [
      "Active Businesses",
      "BulkActivity",
      ["1,246", "1,200", "1,186", "1,101"][period],
    ],
    ["Activated This Week", "BoldMoney3", ["82%", "71%", "64%", "52%"][period]],
    ["Posting Failure", "BulkSecurity", ["93", "10", "5", "1"][period]],
    [
      "Platform Revenue",
      "BoldMoney3",
      ["₦54,000,000", "₦5,000,000", "₦1,210,000", "₦152,000"][period],
    ],
  ];
  const recent = [8, 9, 10, 0, 11].map((i) => data.businesses[i]);
  const close = () => setDetail("");
  return (
    <div className={a.stack}>
      <div className={a.cards}>
        {metrics.map(([label, icon, value], i) => (
          <Panel key={label}>
            <div className={a.metric}>
              <span data-color={i}>
                <Glyph name={icon} />
              </span>
              <div>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            </div>
            <p className={a.trend}>
              <Glyph name="TrendUp01" />
              <b>{[22, 100, 12, 4][period]}%</b> vs last{" "}
              {["year", "month", "week", "day"][period]}
            </p>
          </Panel>
        ))}
        {cards.map((index, i) => (
          <Panel key={i} className={a.slot}>
            {index < 0 ? (
              <button onClick={() => setSlot(i)}>
                <span>
                  <Glyph name="BoldMenu" />
                </span>
                Load this card with details
              </button>
            ) : (
              <>
                <Link className={a.metric} href={href(extras[index][2])}>
                  <span>
                    <Glyph name={extras[index][1]} />
                  </span>
                  <div>
                    <small>{extras[index][0]}</small>
                    <strong>{counts[index]}</strong>
                  </div>
                </Link>
                <button className={a.change} onClick={() => setSlot(i)}>
                  Change card
                </button>
              </>
            )}
          </Panel>
        ))}
      </div>
      <div className={a.split}>
        <Growth period={period} />
        <Panel className={a.queue}>
          <h2>Operational Queue</h2>
          <p>Items requiring administrator action.</p>
          {queue.map(([title, note, page]) => (
            <Link href={href(page)} key={title}>
              <strong>
                {page === "devices"
                  ? `${counts[0]} admin access request${counts[0] === 1 ? "" : "s"}`
                  : title}
              </strong>
              <span>{note}</span>
              <Icon name="attention-arrow" />
            </Link>
          ))}
        </Panel>
      </div>
      <div className={a.split}>
        <Panel className={a.widget}>
          <div className={a.row}>
            <h2>System Health</h2>
            <button
              aria-label="System health details"
              onClick={() => setDetail("System Health")}
            >
              <Icon name="more" />
            </button>
          </div>
          <RecordsTable
            label="System health"
            headers={["Queue", "Waiting", "Status"]}
            pagination={false}
            rows={health.map(([label, count, status]) => ({
              id: label,
              cells: [label, count, <Pill value={status} key="status" />],
            }))}
          />
        </Panel>
        <Panel className={a.activity}>
          <div className={a.row}>
            <h2>Recent Staff Activity</h2>
            <Link href="/admin/audit">View audit logs</Link>
          </div>
          {data.audit.slice(0, 5).map((event) => (
            <Link key={event.id} className={a.event} href="/admin/audit">
              <strong>{event.action}</strong>
              <span>
                {event.target} · {event.actor}
              </span>
            </Link>
          ))}
        </Panel>
      </div>
      <Panel className={a.widget}>
        <div className={a.row}>
          <h2>Recent Businesses</h2>
          <Link aria-label="View businesses" href="/admin/businesses">
            <Icon name="more" />
          </Link>
        </div>
        <RecordsTable
          label="Recent businesses"
          pagination={false}
          headers={[
            "Business",
            "Status",
            "Members",
            "Invoices, 30 Days",
            "Last Active",
          ]}
          rows={recent.map((r) => ({
            id: r.id,
            cells: [
              <Link key="business" href="/admin/businesses">
                {r.name}
              </Link>,
              <Pill key="status" value={r.status} />,
              r.members,
              r.invoices,
              r.last,
            ],
          }))}
        />
      </Panel>
      {slot !== undefined && (
        <Dialog title="Choose a metric" onClose={() => setSlot(undefined)}>
          {[...extras.map(([label]) => label), "Clear card"].map((label, i) => (
            <AppButton
              key={label}
              variant="secondary"
              disabled={cards.includes(i) && cards[slot] !== i}
              onClick={() => {
                setCards(
                  cards.map((v, n) =>
                    n === slot ? (i === extras.length ? -1 : i) : v,
                  ),
                );
                setSlot(undefined);
              }}
            >
              {label}
            </AppButton>
          ))}
        </Dialog>
      )}
      {detail && (
        <Dialog title={detail} onClose={close}>
          <p>Waiting jobs across all five queues</p>
          <h3>{health.reduce((sum, r) => sum + Number(r[1]), 0)}</h3>
          <AppButton
            onClick={() =>
              downloadDemoCsv(
                "sample-system-health.csv",
                ["Queue", "Waiting", "Status"],
                health,
              )
            }
          >
            Export CSV
          </AppButton>
        </Dialog>
      )}
    </div>
  );
}

export function Metrics({
  items,
}: {
  items: [string, string, number | string][];
}) {
  return (
    <Panel className={a.summary}>
      {items.map(([label, icon, count]) => (
        <div key={label}>
          <span>
            <Glyph name={icon} />
            {label}
          </span>
          <strong>{count}</strong>
        </div>
      ))}
    </Panel>
  );
}
function Progress({
  title,
  items,
}: {
  title: string;
  items: [string, number][];
}) {
  return (
    <Panel className={a.box}>
      <h2>{title}</h2>
      {items.map(([name, value]) => (
        <label key={name} className={a.progress}>
          {name}
          <b>{value}%</b>
          <progress value={value} max={100} />
        </label>
      ))}
    </Panel>
  );
}

export function Analytics({ period }: { period: number }) {
  const { data } = usePreview();
  const [print, setPrint] = useState("");
  const count = (n: number) =>
    Math.round(n * [1.14, 1, 0.86, 0.72][period]).toLocaleString("en-US");
  const series = [76, 58, 72, 94, 50, 77, 53, 68, 55];
  const lists = [
    {
      title: "Signups",
      rows: data.businesses.map((r) => [r.name, r.email, r.date]),
    },
    {
      title: "Plan Subscribers",
      rows: data.payments.map((r) => [r.business, r.plan, r.amount, r.status]),
    },
  ];
  return (
    <div className={a.stack}>
      <Metrics
        items={[
          ["All Businesses", "TwotoneProfile2User", count(5000)],
          ["New Businesses", "TwotoneAddCircle", count(50)],
          ["Active Businesses", "team-active", count(4900)],
          ["Paying Businesses", "TwotoneVerify", count(4000)],
        ]}
      />
      <Metrics
        items={[
          ["Non-Paying Businesses", "team-inactive", count(1000)],
          ["Activation Rate", "BulkActivity", "71%"],
          ["Weekly Active Businesses", "TwotoneStop", count(864)],
          ["90 Days Retention", "TwotoneStatusUp", "62%"],
        ]}
      />
      <div className={a.reverse}>
        <Panel className={a.box}>
          <h2>Signups and payments</h2>
          <p>Reports for the last 12 months</p>
          {lists.map(({ title, rows }, i) => (
            <div key={title} className={a.download}>
              <strong>{title}</strong>
              <p>
                {i
                  ? "One row per payment."
                  : "One row per business registration."}
              </p>
              <button onClick={() => setPrint(title)}>PDF</button>
              <button
                onClick={() =>
                  downloadDemoCsv(
                    `sample-${title}.csv`,
                    i
                      ? ["Business", "Plan", "Amount (NGN)", "Status"]
                      : ["Business", "Email", "Date"],
                    rows,
                  )
                }
              >
                CSV
              </button>
            </div>
          ))}
        </Panel>
        <Panel className={a.box}>
          <h2>New Businesses</h2>
          <div className={a.bars}>
            {series.map((v, i) => (
              <span
                key={i}
                style={{ height: count(v) + "%" }}
                title={count(v * 10) + " new businesses"}
              >
                <small>
                  {
                    [
                      "Mar",
                      "Apr",
                      "May",
                      "Jun",
                      "Jul",
                      "Aug",
                      "Sep",
                      "Oct",
                      "Nov",
                    ][i]
                  }
                </small>
              </span>
            ))}
          </div>
        </Panel>
      </div>
      <div className={a.split}>
        <Growth period={period} title="New & Activated Businesses" />
        <Progress
          title="Activation Funnel"
          items={[
            ["Signed up", 100],
            ["Created a business", 93],
            ["Finished setup", 79],
            ["First posted transaction", 71],
          ]}
        />
      </div>
      <div className={a.reverse}>
        <Progress
          title="Feature Adoption"
          items={[
            ["Invoice", 82],
            ["Expenses", 64],
            ["Report viewed", 58],
            ["Receipt OCR", 41],
            ["Bank statement import", 37],
            ["Bank connection", 22],
          ]}
        />
        <Panel className={d.chartCard}>
          <h2>Plan Mix</h2>
          <p className={d.small}>Starter and Growth</p>
          <Plot
            label="Starter and Growth plans"
            type="bars"
            period={periods[period]}
            scale={[1.12, 1, 0.8, 0.65][period]}
          />
        </Panel>
      </div>
      <div className={a.split}>
        <Panel className={a.widget}>
          <div className={a.row}>
            <h2>Recent Plan Changes</h2>
            <Link href="/admin/plans">View all</Link>
          </div>
          <RecordsTable
            pagination={false}
            label="Recent plan changes"
            headers={["Business", "Change", "Date"]}
            rows={data.businesses.slice(0, 5).map((r, i) => ({
              id: r.id,
              cells: [
                r.name,
                ["Upgrade", "Upgrade", "Downgrade", "Upgrade", "Cancelled"][i],
                r.date,
              ],
            }))}
          />
        </Panel>
        <Progress
          title="Businesses by Plan"
          items={[
            ["Starter", 58],
            ["Growth", 30],
            ["Business", 12],
          ]}
        />
      </div>
      <div className={a.split}>
        <Panel className={a.widget}>
          <h2>Who Signs Up – Industry</h2>
          <RecordsTable
            label="Industries"
            headers={["Industry", "Businesses", "Activated"]}
            pagination={false}
            rows={[
              "Accommodation & Food",
              "Administration",
              "Arts & Recreation",
              "Construction",
              "Education",
              "Farming",
              "Retail",
            ].map((industry, i) => ({
              id: industry,
              cells: [
                industry,
                count([150, 200, 300, 400, 500, 600, 100][i]),
                [100, 90, 85, 80, 75, 70, 95][i] + "%",
              ],
            }))}
          />
        </Panel>
        <Progress
          title="Who Signs Up – Type & Size"
          items={[
            ["Registered business", 80],
            ["Individual or freelancer", 20],
          ]}
        />
      </div>
      {print && (
        <Dialog title={print} onClose={() => setPrint("")} className={a.print}>
          <p>Choose Save as PDF in the print dialog.</p>
          {lists
            .find((item) => item.title === print)
            ?.rows.map((row, i) => (
              <p key={i} className={d.small}>
                {row.join(" · ")}
              </p>
            ))}
          <AppButton onClick={() => window.print()}>Print / Save PDF</AppButton>
        </Dialog>
      )}
    </div>
  );
}
