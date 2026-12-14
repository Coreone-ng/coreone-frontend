import styles from "./MobileCtaArtwork.module.css";

// Geometry transcribed from Figma node 1374:222126; source SVGs remain intact.
const lines: {
  file: string;
  inset: string;
  width?: string;
  height?: string;
  transform?: string;
  imageInset: string;
}[] = [
  {
    file: "cta-line-0.svg",
    inset: "-42.18% -6.76% -208.48% -6.11%",
    imageInset: "0 -0.33%",
  },
  {
    file: "cta-line-1.svg",
    inset: "-45.56% -7.76% -211.96% -7.32%",
    width: "hypot(94.4052cqw,5.52867cqh)",
    height: "hypot(-5.59484cqw,94.4713cqh)",
    transform: "rotate(19.83deg) skewX(19.28deg)",
    imageInset: "0 -0.32% 0 -0.33%",
  },
  {
    file: "cta-line-2.svg",
    inset: "-47.66% -8.35% -214.1% -8.12%",
    width: "hypot(89.3653cqw,10.5057cqh)",
    height: "hypot(-10.6347cqw,89.4943cqh)",
    transform: "rotate(35.89deg) skewX(34.79deg)",
    imageInset: "0 -0.29%",
  },
  {
    file: "cta-line-3.svg",
    inset: "-48.52% -8.54% -214.96% -8.52%",
    width: "hypot(84.7737cqw,15.042cqh)",
    height: "hypot(-15.2263cqw,84.958cqh)",
    transform: "rotate(47.52deg) skewX(45.85deg)",
    imageInset: "0 -0.26%",
  },
  {
    file: "cta-line-4.svg",
    inset: "-48.19% -8.35% -214.58% -8.54%",
    width: "hypot(80.547cqw,19.223cqh)",
    height: "hypot(-19.453cqw,80.777cqh)",
    transform: "rotate(55.74deg) skewX(53.49deg)",
    imageInset: "0 -0.23%",
  },
  {
    file: "cta-line-5.svg",
    inset: "-46.73% -7.79% -213.02% -8.19%",
    width: "hypot(76.6183cqw,23.1157cqh)",
    height: "hypot(-23.3817cqw,76.8843cqh)",
    transform: "rotate(61.67deg) skewX(58.84deg)",
    imageInset: "0 -0.2%",
  },
  {
    file: "cta-line-6.svg",
    inset: "-44.2% -6.88% -210.32% -7.48%",
    width: "hypot(72.9336cqw,26.7747cqh)",
    height: "hypot(-27.0664cqw,73.2253cqh)",
    transform: "rotate(66.09deg) skewX(62.65deg)",
    imageInset: "0 -0.18%",
  },
  {
    file: "cta-line-7.svg",
    inset: "-40.62% -5.63% -206.33% -6.4%",
    width: "hypot(69.4717cqw,30.2676cqh)",
    height: "hypot(-30.5283cqw,69.7324cqh)",
    transform: "rotate(69.5deg) skewX(65.42deg)",
    imageInset: "0 -0.17%",
  },
  {
    file: "cta-line-8.svg",
    inset: "-36.08% -3.9% -201.49% -5.03%",
    width: "hypot(66.067cqw,33.5042cqh)",
    height: "hypot(-33.933cqw,66.4958cqh)",
    transform: "rotate(72.2deg) skewX(67.45deg)",
    imageInset: "0 -0.16%",
  },
  {
    file: "cta-line-9.svg",
    inset: "-30.75% -2.12% -195.85% -3.37%",
    width: "hypot(62.8949cqw,36.723cqh)",
    height: "hypot(-37.1051cqw,63.277cqh)",
    transform: "rotate(74.4deg) skewX(68.95deg)",
    imageInset: "0 -0.15%",
  },
  {
    file: "cta-line-10.svg",
    inset: "-24.56% -0.02% -189.29% -1.41%",
    width: "hypot(59.8012cqw,39.8263cqh)",
    height: "hypot(-40.1988cqw,60.1737cqh)",
    transform: "rotate(76.24deg) skewX(70.02deg)",
    imageInset: "0 -0.15%",
  },
  {
    file: "cta-line-11.svg",
    inset: "-17.66% 2.31% -181.98% 0.8%",
    width: "hypot(56.784cqw,42.8619cqh)",
    height: "hypot(-43.216cqw,57.1381cqh)",
    transform: "rotate(77.8deg) skewX(70.77deg)",
    imageInset: "-0.1% -0.14% -0.11% -0.14%",
  },
  {
    file: "cta-line-12.svg",
    inset: "-10.11% 4.86% -174.01% 3.23%",
    width: "hypot(53.8209cqw,45.8533cqh)",
    height: "hypot(-46.1791cqw,54.1467cqh)",
    transform: "rotate(79.15deg) skewX(71.23deg)",
    imageInset: "-0.11% -0.14% -0.12% -0.14%",
  },
  {
    file: "cta-line-13.svg",
    inset: "-2.01% 7.58% -165.45% 5.86%",
    width: "hypot(50.8899cqw,48.8211cqh)",
    height: "hypot(-49.1101cqw,51.1789cqh)",
    transform: "rotate(80.34deg) skewX(71.43deg)",
    imageInset: "-0.12% -0.14% -0.1% -0.14%",
  },
  {
    file: "cta-line-14.svg",
    inset: "6.57% 10.47% -156.38% 8.65%",
    width: "hypot(47.9653cqw,51.781cqh)",
    height: "hypot(-52.0347cqw,48.219cqh)",
    transform: "rotate(81.4deg) skewX(71.4deg)",
    imageInset: "-0.16% -0.15%",
  },
  {
    file: "cta-line-15.svg",
    inset: "15.53% 13.5% -146.85% 11.6%",
    width: "hypot(45.0223cqw,54.749cqh)",
    height: "hypot(-54.9777cqw,45.251cqh)",
    transform: "rotate(82.35deg) skewX(71.12deg)",
    imageInset: "-0.18% -0.15%",
  },
  {
    file: "cta-line-16.svg",
    inset: "24.8% 16.62% -136.98% 14.65%",
    width: "hypot(42.0413cqw,57.7472cqh)",
    height: "hypot(-57.9587cqw,42.2528cqh)",
    transform: "rotate(83.21deg) skewX(70.58deg)",
    imageInset: "-0.21% -0.15%",
  },
  {
    file: "cta-line-17.svg",
    inset: "34.39% 19.86% -126.79% 17.85%",
    width: "hypot(39.0784cqw,60.8752cqh)",
    height: "hypot(-60.9216cqw,39.1248cqh)",
    transform: "rotate(84.01deg) skewX(69.74deg)",
    imageInset: "-0.24% -0.16%",
  },
  {
    file: "cta-line-18.svg",
    inset: "43.9% 23.04% -116.59% 21.01%",
    width: "hypot(35.8985cqw,63.9444cqh)",
    height: "hypot(-64.1015cqw,36.0556cqh)",
    transform: "rotate(84.76deg) skewX(68.55deg)",
    imageInset: "-0.29% -0.17%",
  },
  {
    file: "cta-line-19.svg",
    inset: "53.6% 26.27% -106.37% 24.23%",
    width: "hypot(32.6803cqw,67.1853cqh)",
    height: "hypot(-67.3197cqw,32.8147cqh)",
    transform: "rotate(85.45deg) skewX(66.91deg)",
    imageInset: "-0.36% -0.18% -0.29% -0.18%",
  },
  {
    file: "cta-line-20.svg",
    inset: "63.15% 29.46% -96.23% 27.44%",
    width: "hypot(29.3522cqw,70.5843cqh)",
    height: "hypot(-70.6478cqw,29.4157cqh)",
    transform: "rotate(86.11deg) skewX(64.68deg)",
    imageInset: "-0.45% 0 -0.45% -0.19%",
  },
  {
    file: "cta-line-21.svg",
    inset: "72.55% 32.6% -86.24% 30.6%",
    width: "hypot(25.8581cqw,74.1521cqh)",
    height: "hypot(-74.1419cqw,25.8479cqh)",
    transform: "rotate(86.74deg) skewX(61.64deg)",
    imageInset: "-0.59% -0.22%",
  },
  {
    file: "cta-line-22.svg",
    inset: "81.73% 35.66% -76.49% 33.71%",
    width: "hypot(22.1563cqw,77.9257cqh)",
    height: "hypot(-77.8437cqw,22.0743cqh)",
    transform: "rotate(87.34deg) skewX(57.44deg)",
    imageInset: "-0.79% -0.25% -0.79% -0.26%",
  },
  {
    file: "cta-line-23.svg",
    inset: "90.73% 38.62% -67.03% 36.73%",
    width: "hypot(18.1624cqw,81.9148cqh)",
    height: "hypot(-81.8376cqw,18.0852cqh)",
    transform: "rotate(87.93deg) skewX(51.51deg)",
    imageInset: "-1.11% -0.3%",
  },
  {
    file: "cta-line-24.svg",
    inset: "99.17% 41.43% -58% 39.6%",
    width: "hypot(13.8787cqw,86.2369cqh)",
    height: "hypot(-86.1213cqw,13.7631cqh)",
    transform: "rotate(88.5deg) skewX(42.98deg)",
    imageInset: "-1.64% -0.37% -1.62% -0.29%",
  },
  {
    file: "cta-line-25.svg",
    inset: "107.17% 44.07% -49.45% 42.32%",
    width: "hypot(9.18951cqw,90.9196cqh)",
    height: "hypot(-90.8105cqw,9.08041cqh)",
    transform: "rotate(89.06deg) skewX(30.67deg)",
    imageInset: "-2.41% -0.51% -2.52% -0.12%",
  },
  {
    file: "cta-line-26.svg",
    inset: "114.73% 46.69% -40.7% 44.85%",
    width: "hypot(3.95148cqw,96.0016cqh)",
    height: "hypot(-96.0485cqw,3.99845cqh)",
    transform: "rotate(89.61deg) skewX(13.84deg)",
    imageInset: "-4.5% -0.76%",
  },
];

export function MobileCtaArtwork() {
  return (
    <div className={styles.artwork} aria-hidden="true">
      {lines.map((line) => (
        <div
          key={line.file}
          className={styles.layer}
          style={{ inset: line.inset, containerType: "size" }}
        >
          <div
            className={styles.vector}
            style={{
              width: line.width,
              height: line.height,
              transform: line.transform,
            }}
          >
            <div className={styles.image} style={{ inset: line.imageInset }}>
              <img
                loading="lazy"
                src={"/assets/home/mobile/" + line.file}
                alt=""
              />
            </div>
          </div>
        </div>
      ))}
      <div className={styles.scribble}>
        <img src="/assets/home/mobile/cta-scribble.svg" loading="lazy" alt="" />
      </div>
    </div>
  );
}
