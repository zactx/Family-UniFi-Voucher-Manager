"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ThemeSwitcher from "@/components/utils/ThemeSwitcher";
import WifiQrModal from "@/components/modals/WifiQrModal";
import { useGlobal } from "@/contexts/GlobalContext";
import { useRouter } from "next/navigation";

export default function Header() {
  const [showWifi, setShowWifi] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { wifiConfig, wifiString, user, logout } = useGlobal();
  const qrAvailable: boolean = useMemo(
    () => !!(wifiConfig && wifiString),
    [wifiConfig, wifiString],
  );

  useEffect(() => {
    function updateHeaderHeight() {
      if (headerRef.current) {
        document.documentElement.style.setProperty(
          "--header-height",
          `${headerRef.current.offsetHeight}px`,
        );
      }
    }

    updateHeaderHeight();
    window.addEventListener("resize", updateHeaderHeight);
    return () => window.removeEventListener("resize", updateHeaderHeight);
  }, []);

  // Close user menu on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      ref={headerRef}
      className="bg-surface border-b border-default sticky top-0 z-7000"
    >
      <div className="max-w-95/100 mx-auto flex-center-between px-4 py-4 gap-4">
        <h1 className="text-xl md:text-2xl font-semibold text-brand">
          <span className="block sm:hidden">UVM</span>
          <span className="hidden sm:block">UniFi Voucher Manager</span>
        </h1>
        <div className="flex-center gap-3">
          <button
            onClick={() => router.push("/kiosk")}
            className="btn text-sm p-1 px-2"
            aria-label="Open Kiosk"
            title="Open Kiosk"
          >
            <span className="material-symbols-outlined text-xl">tv</span>
          </button>
          <button
            onClick={() => setShowWifi(true)}
            className="btn p-1 px-2"
            disabled={!qrAvailable}
            aria-label="Open Wi-Fi QR code"
            title="Open Wi-Fi QR code"
          >
            <span className="material-symbols-outlined text-xl">qr_code_2</span>
          </button>
          <ThemeSwitcher />

          {user && (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex-center gap-2 btn p-1 px-2"
                aria-label="User menu"
              >
                {user.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    width={28}
                    height={28}
                    className="rounded-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="material-symbols-outlined text-xl">
                    account_circle
                  </span>
                )}
                <span className="hidden md:inline text-sm font-medium text-primary">
                  {user.name}
                </span>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 card p-2 shadow-elevation dark:shadow-elevation-dark z-9000">
                  <div className="px-3 py-2 border-b border-default mb-1">
                    <p className="text-sm font-medium text-primary truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-muted truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-status-danger rounded-lg bg-interactive-hover"
                  >
                    <span className="material-symbols-outlined text-base align-middle mr-2">
                      logout
                    </span>
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {qrAvailable && showWifi && (
        <WifiQrModal onClose={() => setShowWifi(false)} />
      )}
    </header>
  );
}
