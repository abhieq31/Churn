"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { AuthModal } from "@/components/auth/AuthModal";
import { LinkButton, cx } from "@/components/ui/primitives";

function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-ink text-paper transition-transform duration-200 group-hover:-rotate-6">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
          <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="11" cy="11" r="2" fill="var(--color-brand-500)" />
        </svg>
      </span>
      <span className="text-[17px] font-semibold tracking-tight text-ink">ChurnLens</span>
    </Link>
  );
}

const links = [{ href: "/science", label: "The Science" }];

export function Nav() {
  const { user, configured, signOut } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2 sm:px-8">
        <Logo />

        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-7">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx(
                "text-sm transition-colors",
                pathname === l.href ? "text-ink" : "text-ink/55 hover:text-ink",
              )}
            >
              {l.label}
            </Link>
          ))}
          {configured && user && (
            <Link
              href="/history"
              className={cx(
                "text-sm transition-colors",
                pathname === "/history" ? "text-ink" : "text-ink/55 hover:text-ink",
              )}
            >
              History
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {configured &&
            (user ? (
              <button
                type="button"
                onClick={() => signOut()}
                className="text-sm text-ink/70 transition-colors hover:text-ink"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="text-sm text-ink/70 transition-colors hover:text-ink"
              >
                Sign in
              </button>
            ))}
          <LinkButton href="/upload" size="sm">
            Analyze churn
          </LinkButton>
        </div>
      </div>
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </header>
  );
}
