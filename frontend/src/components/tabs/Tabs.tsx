"use client";

import CustomCreateTab from "@/components/tabs/CustomCreateTab";
import QuickCreateTab from "@/components/tabs/QuickCreateTab";
import SettingsTab from "@/components/tabs/SettingsTab";
import VouchersTab from "@/components/tabs/VouchersTab";
import { useState } from "react";

const TAB_CONFIG = [
  {
    id: "vouchers",
    label: "Vouchers",
    icon: "confirmation_number",
    component: VouchersTab,
    enabled: true,
  },
  {
    id: "quick",
    label: "Quick Create",
    icon: "bolt",
    component: QuickCreateTab,
    enabled: true,
  },
  {
    id: "custom",
    label: "Custom",
    icon: "tune",
    component: CustomCreateTab,
    enabled: true,
  },
  {
    id: "settings",
    label: "Settings",
    icon: "settings",
    component: SettingsTab,
    enabled: true,
  },
] as const;

const enabledTabs = TAB_CONFIG.filter((tab) => tab.enabled);
const tabIds = enabledTabs.map((tab) => tab.id);
type TabId = (typeof tabIds)[number];

export default function Tabs() {
  const [tab, setTab] = useState<TabId>(tabIds[0]);

  return (
    <>
      <nav className="bg-surface border-b border-default flex sticky sticky-tabs z-2000 shadow-soft dark:shadow-soft-dark">
        {enabledTabs.map((tabConfig) => (
          <button
            key={tabConfig.id}
            className={`flex-1 px-3 py-3 flex-center gap-1.5 text-sm sm:text-base ${
              tab === tabConfig.id ? "tab-active" : "tab-inactive"
            }`}
            onClick={() => setTab(tabConfig.id)}
          >
            <span className="material-symbols-outlined text-lg">
              {tabConfig.icon}
            </span>
            <span className="hidden sm:inline">{tabConfig.label}</span>
          </button>
        ))}
      </nav>
      <main className="p-4 overflow-y-auto">
        {enabledTabs.map((tabConfig) => {
          const Component = tabConfig.component;
          return (
            <div
              key={tabConfig.id}
              className={tab === tabConfig.id ? "" : "hidden"}
            >
              <Component />
            </div>
          );
        })}
      </main>
    </>
  );
}
