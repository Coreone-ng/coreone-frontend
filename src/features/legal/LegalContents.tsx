"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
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

export function LegalContents({
  sections,
}: {
  sections: { id: string; title: string }[];
}) {
  const [active, setActive] = useState(sections[0]?.id);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const nodes = sections.map(({ id }) => document.getElementById(id));
    function updateActive() {
      // Track the last heading to reach the reading position, including on deep links.
      let current = sections[0]?.id;
      for (const node of nodes) {
        if (!node) continue;
        if (node.getBoundingClientRect().top > 100) break;
        current = node.id;
      }
      setActive(current);
    }
    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive);
    return () => {
      window.removeEventListener("scroll", updateActive);
      window.removeEventListener("resize", updateActive);
    };
  }, [sections]);

  useEffect(() => {
    if (!open) return;
    const menu = list.current;
    const selected = menu?.querySelector<HTMLElement>("[aria-current]");
    if (menu && selected) {
      menu.scrollTop =
        selected.offsetTop - (menu.clientHeight - selected.offsetHeight) / 2;
      menu.scrollIntoView({ block: "nearest" });
    }
    function closeOutside(event: PointerEvent) {
      if (!menu?.parentElement?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <nav
      className={styles.contents}
      aria-label="On this page"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        type="button"
        className={styles.toggle}
        ref={toggle}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        <span className="sr-only">Jump to section, current section </span>
        {sections.find(({ id }) => id === active)?.title.trim()}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <ol id={listId} ref={list}>
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              onClick={() => {
                setOpen(false);
                setActive(id);
              }}
              aria-current={active === id ? "location" : undefined}
            >
              {title.trim()}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
