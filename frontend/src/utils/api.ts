import {
  Voucher,
  VoucherCreateData,
  VoucherCreatedResponse,
  VoucherDeletedResponse,
} from "@/types/voucher";
import { AuthUser } from "@/types/auth";
import { ChildPreset, VoucherTemplate, AppSettings } from "@/types/config";
import { notifyVouchersUpdated } from "./actions";

function removeNullUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(
      ([_, value]) => value !== null && value !== undefined,
    ),
  ) as T;
}

async function call<T>(endpoint: string, opts: RequestInit = {}) {
  const res = await fetch(`/rust-api/${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    const error = new Error(res.statusText);
    (error as Record<string, unknown>).status = res.status;
    throw error;
  }
  return res.json() as Promise<T>;
}

export const MIN_VOUCHER_DURATION_MINUTES = 1;
export const MAX_VOUCHER_DURATION_MINUTES = 525_600;

export const MIN_VOUCHER_COUNT = 1;
export const MAX_VOUCHER_COUNT = 10;

export const MIN_VOUCHER_GUESTS = 1;
export const MAX_VOUCHER_GUESTS = 5;

export const MIN_VOUCHER_DATA_MB = 1;
export const MAX_VOUCHER_DATA_MB = 1_048_576;

export const MIN_VOUCHER_DOWNLOAD_KBPS = 2;
export const MAX_VOUCHER_DOWNLOAD_KBPS = 100_000;

export const MIN_VOUCHER_UPLOAD_KBPS = 2;
export const MAX_VOUCHER_UPLOAD_KBPS = 100_000;

export const api = {
  // --- Auth ---
  getMe: () => call<AuthUser>("auth/me"),

  logout: async () => {
    await fetch("/rust-api/auth/logout", { method: "POST" });
  },

  // --- Vouchers ---
  getAllVouchers: () => call<{ data: Voucher[] }>("/vouchers"),

  getRollingVoucher: () => call<Voucher>("/vouchers/rolling"),

  getNewestVoucher: () => call<Voucher>("/vouchers/newest"),

  getVoucherDetails: (id: string) =>
    call<Voucher>(`/vouchers/details?id=${encodeURIComponent(id)}`),

  createVoucher: async (data: VoucherCreateData) => {
    const filteredData = removeNullUndefined(data);
    const result = await call<VoucherCreatedResponse>("/vouchers", {
      method: "POST",
      body: JSON.stringify(filteredData),
    });
    await notifyVouchersUpdated();
    return result;
  },

  createRollingVoucher: async () => {
    const result = await call<Voucher>("/vouchers/rolling", {
      method: "POST",
    });
    await notifyVouchersUpdated();
    return result;
  },

  deleteExpiredVouchers: async () => {
    const result = await call<VoucherDeletedResponse>("/vouchers/expired", {
      method: "DELETE",
    });
    await notifyVouchersUpdated();
    return result;
  },

  deleteExpiredRollingVouchers: async () => {
    const result = await call<VoucherDeletedResponse>(
      "/vouchers/expired/rolling",
      {
        method: "DELETE",
      },
    );
    await notifyVouchersUpdated();
    return result;
  },

  deleteSelectedVouchers: async (ids: string[]) => {
    const qs = ids.map(encodeURIComponent).join(",");
    const result = await call<VoucherDeletedResponse>(
      `/vouchers/selected?ids=${qs}`,
      {
        method: "DELETE",
      },
    );
    await notifyVouchersUpdated();
    return result;
  },

  // --- Config: Presets ---
  getPresets: () => call<ChildPreset[]>("config/presets"),

  createPreset: (preset: Omit<ChildPreset, "id">) =>
    call<ChildPreset>("config/presets", {
      method: "POST",
      body: JSON.stringify({ ...preset, id: "" }),
    }),

  updatePreset: (id: string, preset: Partial<ChildPreset>) =>
    call<ChildPreset>(`config/presets/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(preset),
    }),

  deletePreset: (id: string) =>
    call<{ message: string }>(`config/presets/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // --- Config: Templates ---
  getTemplates: () => call<VoucherTemplate[]>("config/templates"),

  createTemplate: (template: Omit<VoucherTemplate, "id">) =>
    call<VoucherTemplate>("config/templates", {
      method: "POST",
      body: JSON.stringify({ ...template, id: "" }),
    }),

  updateTemplate: (id: string, template: Partial<VoucherTemplate>) =>
    call<VoucherTemplate>(`config/templates/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(template),
    }),

  deleteTemplate: (id: string) =>
    call<{ message: string }>(`config/templates/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // --- Config: Settings ---
  getSettings: () => call<AppSettings>("config/settings"),

  updateSettings: (settings: AppSettings) =>
    call<AppSettings>("config/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
};
