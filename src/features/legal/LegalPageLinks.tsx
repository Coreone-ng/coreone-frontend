"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/config/site";
import styles from "./LegalPage.module.css";

export function LegalPageLinks() {
  const pathname = usePathname();
  return (
    <nav className={styles.pages} aria-label="Legal documents">
      {[
        { href: site.destinations.privacy, label: "Privacy policy" },
        { href: site.destinations.terms, label: "Terms of service" },
      ].map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
