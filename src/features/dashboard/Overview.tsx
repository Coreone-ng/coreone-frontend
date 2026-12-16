"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppButton, Icon, Panel, PendingDialog } from "./components";
import styles from "./Dashboard.module.css";

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const cashIn = [
  600, 620, 605, 620, 625, 640, 627, 650, 639, 660, 651, 679, 700, 700, 705,
  690, 651, 647, 691, 708, 720, 742, 751, 740, 727, 705, 701, 718, 709, 696,
  716, 729, 745, 779, 779, 810,
];
const cashOut = [
  380, 398, 384, 390, 388, 401, 392, 408, 398, 415, 404, 422, 437, 439, 448,
  441, 414, 409, 442, 459, 464, 478, 482, 474, 462, 451, 451, 469, 461, 456,
  465, 472, 486, 504, 504, 530,
];
const sales = [
  445, 490, 509, 560, 555, 573, 570, 533, 600, 561, 638, 656, 647, 704, 665,
  692, 785, 750, 783, 749, 759, 800, 801, 823, 828,
];
const incomeBars = [750, 550, 700, 800, 940, 610, 750, 470, 610];
const expenseBars = [610, 900, 600, 510, 700, 410, 600, 700, 510];
function Plot({
  type,
  period,
}: {
  type: "cash" | "sales" | "bars";
  period: string;
}) {
  const id = useId().replaceAll(":", "");
  const factor =
    period === "This Quarter" ? 0.75 : period === "This Year" ? 1.4 : 1;
  const values = (
    type === "sales" ? sales : type === "bars" ? incomeBars : cashIn
  ).map((value) => value * factor);
  const chart = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(type === "sales" ? 312 : 600);
  useEffect(() => {
    if (!chart.current) return;
    const resize = new ResizeObserver(([entry]) => {
      setWidth(Math.max(230, Math.round(entry.contentRect.width)));
    });
    resize.observe(chart.current);
    return () => resize.disconnect();
  }, []);
  const ceiling =
    Math.ceil(
      Math.max(1000, ...values, ...expenseBars.map((v) => v * factor)) / 500,
    ) * 500;
  const y = (value: number) => 205 - (value / ceiling) * 180;
  const x = (index: number) =>
    50 + (index * (width - 59)) / (values.length - 1);
  const point = (value: number, index: number) => `${x(index)},${y(value)}`;
  const line = values.map(point).join(" ");
  const second = cashOut
    .map((value) => value * factor)
    .map(point)
    .join(" ");
  const labels =
    type === "bars"
      ? incomeBars.map((_, index) => String(index + 1))
      : width < 300
        ? ["Jan", "Apr", "Jul", "Oct", "Dec"]
        : width < 480 || type === "sales"
          ? ["Jan", "Mar", "May", "Jul", "Sep", "Nov", "Dec"]
          : months;
  return (
    <svg
      ref={chart}
      className={styles.plot}
      viewBox={`0 0 ${width} 232`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Illustrative ${type === "bars" ? "income and expenses" : type === "cash" ? "cash flow" : "sales"} chart for ${period.toLowerCase()}; sample values only`}
    >
      <defs>
        <linearGradient id={`${id}fill`} x1="0" y1="0" x2="0" y2="100%">
          <stop stopColor="#4291ff" stopOpacity=".18" />
          <stop offset="1" stopColor="#4291ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const label = (ceiling * index) / 5;
        return (
          <g key={index}>
            <line
              x1="48"
              x2={width - 8}
              y1={y(label)}
              y2={y(label)}
              stroke="#eaecf0"
              strokeDasharray={type === "bars" ? "4 3" : undefined}
            />
            <text x="40" y={y(label) + 4} textAnchor="end">
              {label.toLocaleString("en-US")}
            </text>
          </g>
        );
      })}
      {labels.map((label, index) => (
        <text
          key={label}
          x={48 + ((index + 0.5) * (width - 56)) / labels.length}
          y="226"
          textAnchor="middle"
        >
          {label}
        </text>
      ))}
      {type === "bars" ? (
        values.map((value, index) => {
          const step = (width - 56) / values.length;
          const center = 48 + (index + 0.5) * step;
          const bar = step * 0.36;
          const cost = expenseBars[index] * factor;
          return (
            <g key={index} className={styles.barGroup}>
              <title>{`Period ${index + 1} · Income ${value.toFixed(0)} · Expenses ${cost.toFixed(0)}`}</title>
              <rect
                x={center - step / 2}
                y="25"
                width={step}
                height="180"
                fill="currentColor"
                opacity="0"
              />
              <rect
                x={center - bar - 1}
                y={y(value)}
                width={bar}
                height={205 - y(value)}
                fill="#215cff"
              />
              <rect
                x={center + 1}
                y={y(cost)}
                width={bar}
                height={205 - y(cost)}
                fill="#11c6c6"
              />
            </g>
          );
        })
      ) : (
        <>
          {type === "cash" && (
            <polygon
              points={`50,205 ${line} ${x(values.length - 1)},205`}
              fill={`url(#${id}fill)`}
            />
          )}
          <polyline
            points={line}
            fill="none"
            stroke="#12b76a"
            strokeWidth="1.7"
            vectorEffect="non-scaling-stroke"
          />
          {type === "cash" && (
            <polyline
              points={second}
              fill="none"
              stroke="#2e90fa"
              strokeWidth="1.7"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </>
      )}
    </svg>
  );
}
function ChartCard({
  title,
  description,
  type,
}: {
  title: string;
  description: string;
  type: "cash" | "sales" | "bars";
}) {
  const [period, setPeriod] = useState("This Month");
  return (
    <Panel
      className={`${styles.chartCard} ${type === "sales" ? styles.salesChart : ""}`}
    >
      <div className={styles.chartHeader}>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <label>
          <span className="sr-only">{title} period</span>
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            {["This Month", "This Quarter", "This Year"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {type !== "sales" && (
        <div className={styles.legend}>
          <span>
            <i
              style={{ background: type === "bars" ? "#11c6c6" : "#12b76a" }}
            />
            {type === "cash" ? "Cash In" : "Expenses"}
          </span>

          <span>
            <i
              style={{ background: type === "bars" ? "#215cff" : "#2e90fa" }}
            />
            {type === "cash" ? "Cash Out" : "Income"}
          </span>
        </div>
      )}
      <Plot type={type} period={period} />
      {type !== "bars" && <p className={styles.chartCaption}>Month</p>}
    </Panel>
  );
}
const categories = [
  { name: "Operations", share: 30, color: "#215cff" },
  { name: "Marketing", share: 30, color: "#11c6c6" },
  { name: "Salaries", share: 20, color: "#fdbb1a" },
  { name: "Others", share: 20, color: "#7131d2" },
];
function Breakdown() {
  const [active, setActive] = useState<number | null>(null);
  const selected = active === null ? null : categories[active];
  return (
    <Panel className={`${styles.chartCard} ${styles.breakdown}`}>
      <h2>Expense Breakdown</h2>
      <p className={styles.muted}>
        See which categories account for the largest share of your spending.
      </p>
      <div className={styles.donut} onPointerLeave={() => setActive(null)}>
        <svg viewBox="0 0 212 212" aria-hidden="true">
          {categories.map((item, index) => (
            <circle
              key={item.name}
              cx="106"
              cy="106"
              r="80"
              pathLength="100"
              fill="none"
              stroke={item.color}
              strokeWidth={index === active ? 48 : 42}
              strokeDasharray={`${item.share} ${100 - item.share}`}
              strokeDashoffset={
                -categories.slice(0, index).reduce((sum, c) => sum + c.share, 0)
              }
              transform="rotate(-90 106 106)"
              onPointerEnter={() => setActive(index)}
              onClick={() => setActive(index)}
            />
          ))}
        </svg>
        <div>
          <span>Total Expenses</span>
          <strong>1000</strong>
        </div>
        {selected && (
          <output>
            <i style={{ background: selected.color }} />
            {selected.name} <b>{selected.share}%</b>
          </output>
        )}
      </div>
      <div className={styles.donutLegend}>
        {categories.map(({ name, share, color }, index) => (
          <button
            type="button"
            key={name}
            onPointerEnter={() => setActive(index)}
            onPointerLeave={() => setActive(null)}
            onClick={() => setActive(index)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setActive(null);
            }}
          >
            <i style={{ background: color }} />
            {name}
            <b>{share}%</b>
          </button>
        ))}
      </div>
    </Panel>
  );
}
export function Overview() {
  const [pending, setPending] = useState("");
  const [allActions, setAllActions] = useState(false);
  const [allMetrics, setAllMetrics] = useState(false);
  const router = useRouter();
  return (
    <>
      <h1 className="sr-only">Dashboard overview</h1>
      <Panel className={styles.quickActions}>
        <h2>YOUR QUICK ACTIONS</h2>
        <div
          id="quick-actions"
          className={`${styles.quickButtons} ${allActions ? styles.expanded : ""}`}
        >
          {[
            {
              label: "Accounting",
              icon: "quick-accounting",
              style: "quickAccounting",
            },
            {
              label: "Taxation",
              icon: "quick-taxation",
              style: "quickTaxation",
            },
            {
              label: "Expenses & Bills",
              icon: "quick-expenses",
              style: "quickExpenses",
            },
            { label: "Teams", icon: "quick-teams", style: "quickTeams" },
          ].map((item) => (
            <AppButton
              key={item.label}
              className={styles[item.style]}
              onClick={() =>
                item.label === "Accounting"
                  ? router.push("/dashboard/bank-transactions")
                  : item.label === "Expenses & Bills"
                    ? router.push("/dashboard/expenses/transactions")
                    : item.label === "Teams"
                      ? router.push("/dashboard/administration/teams")
                      : setPending("Taxation is coming next")
              }
            >
              <Icon name={item.icon} />
              {item.label}
              <Icon name="quick-chevron" className={styles.quickArrow} />
            </AppButton>
          ))}
        </div>
        <button
          className={styles.mobileViewAll}
          aria-expanded={allActions}
          aria-controls="quick-actions"
          onClick={() => setAllActions(!allActions)}
        >
          {allActions ? "View less" : "View all"}
          <span className="sr-only"> quick actions</span>
        </button>
      </Panel>
      <div
        id="overview-metrics"
        className={`${styles.overviewStats} ${allMetrics ? styles.expanded : ""}`}
      >
        {[
          { title: "Total Balance", icon: "balance", color: "orange" },
          { title: "Income", icon: "income", color: "green" },
          { title: "Expenses", icon: "spending", color: "blue" },
          { title: "Unpaid Invoices", icon: "unpaid", color: "lime" },
        ].map((item) => (
          <Panel key={item.title}>
            <div className={styles.statTop}>
              <span className={`${styles.metricIcon} ${styles[item.color]}`}>
                <Icon name={item.icon} />
              </span>
              <div>
                <p>{item.title}</p>
                <strong>1Million</strong>
              </div>
            </div>
            <p className={styles.trend}>
              <Icon name="info" />
              <span>
                <Icon name="trend" />
                100%
              </span>{" "}
              vs last month
            </p>
          </Panel>
        ))}
      </div>
      <button
        className={`${styles.mobileViewAll} ${styles.metricViewAll}`}
        aria-expanded={allMetrics}
        aria-controls="overview-metrics"
        onClick={() => setAllMetrics(!allMetrics)}
      >
        {allMetrics ? "View less" : "View all"}
        <span className="sr-only"> metrics</span>
      </button>
      <div className={styles.chartRow}>
        <ChartCard
          title="Cash Flow"
          description="Track the money coming into and going out of your business."
          type="cash"
        />
        <Breakdown />
      </div>
      <div className={`${styles.chartRow} ${styles.reverseCharts}`}>
        <ChartCard
          title="Sales"
          description="Track your sales performance over the selected period."
          type="sales"
        />
        <ChartCard
          title="Income vs. Expenses"
          description="Compare your income and spending over the selected period."
          type="bars"
        />
      </div>
      <div className={styles.chartRow}>
        <Panel className={styles.activity}>
          <div className={styles.chartHeader}>
            <div>
              <h2>Recent Activity</h2>
              <p>Stay up to date with the latest activity in your business.</p>
            </div>
            <button
              onClick={() =>
                router.push("/dashboard/administration/audit-logs")
              }
            >
              View all
            </button>
          </div>
          {[
            "Invoice created",
            "Expenses recorded",
            "Expenses recorded",
            "Invoice created",
            "Invoice created",
          ].map((label, index) => (
            <div className={styles.activityRow} key={index}>
              <span
                className={`${styles.metricIcon} ${styles.activityIcon}`}
                style={{
                  background: [
                    "#e5f1e9",
                    "#e6e5f1",
                    "#f1ebe5",
                    "#f1e5ef",
                    "#f1e5e5",
                  ][index],
                }}
              >
                <Icon
                  name={
                    [
                      "activity-invoice",
                      "activity-bill",
                      "activity-expense",
                      "activity-receipt",
                      "activity-issued",
                    ][index]
                  }
                />
              </span>
              <div>
                <strong>{label}</strong>
                <p>INV-0024 · Acme Solutions</p>
              </div>
              <div>
                <strong>{index === 1 ? "− " : ""}₦450,000</strong>
                <p>Today</p>
              </div>
            </div>
          ))}
        </Panel>
        <Panel className={styles.attention}>
          <h2>Needs attention</h2>
          <p className={styles.muted}>
            Review outstanding tasks to keep your business records up to date.
          </p>
          {[0, 1, 2, 3].map((index) => (
            <button
              key={index}
              onClick={() => router.push("/dashboard/invoicing?status=overdue")}
            >
              <strong>Overdue invoices</strong>
              <span>3 invoices are past their due date.</span>
              <Icon name="attention-arrow" />
            </button>
          ))}
        </Panel>
      </div>
      {pending && (
        <PendingDialog title={pending} onClose={() => setPending("")} />
      )}
    </>
  );
}
