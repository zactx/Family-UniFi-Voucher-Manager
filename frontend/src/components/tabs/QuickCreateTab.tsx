"use client";

import SuccessModal from "@/components/modals/SuccessModal";
import Spinner from "@/components/utils/Spinner";
import { ChildPreset, VoucherTemplate } from "@/types/config";
import { Voucher, VoucherCreateData } from "@/types/voucher";
import { api } from "@/utils/api";
import { notify } from "@/utils/notifications";
import { formatDuration } from "@/utils/format";
import { useCallback, useEffect, useState, FormEvent } from "react";

export default function QuickCreateTab() {
  const [loading, setLoading] = useState(false);
  const [newVoucher, setNewVoucher] = useState<Voucher | null>(null);
  const [presets, setPresets] = useState<ChildPreset[]>([]);
  const [templates, setTemplates] = useState<VoucherTemplate[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getPresets(), api.getTemplates()])
      .then(([p, t]) => {
        setPresets(p);
        setTemplates(t);
      })
      .catch(() => {})
      .finally(() => setDataLoading(false));
  }, []);

  const createFromPreset = async (preset: ChildPreset) => {
    setLoading(true);
    const payload: VoucherCreateData = {
      count: 1,
      name: `${preset.childName} - ${formatDuration(preset.durationMinutes)}`,
      timeLimitMinutes: preset.durationMinutes,
      authorizedGuestLimit: preset.guestLimit,
      dataUsageLimitMBytes: preset.dataLimitMB,
      rxRateLimitKbps: preset.downloadLimitKbps,
      txRateLimitKbps: preset.uploadLimitKbps,
    };
    try {
      const res = await api.createVoucher(payload);
      const voucher = res.vouchers?.[0];
      if (voucher) setNewVoucher(voucher);
      else notify("Voucher created but data not found in response", "warning");
    } catch {
      notify("Failed to create voucher", "error");
    }
    setLoading(false);
  };

  const createFromTemplate = async (template: VoucherTemplate) => {
    setLoading(true);
    const payload: VoucherCreateData = {
      count: 1,
      name: `${template.templateName} - ${formatDuration(template.durationMinutes)}`,
      timeLimitMinutes: template.durationMinutes,
      authorizedGuestLimit: template.guestLimit,
      dataUsageLimitMBytes: template.dataLimitMB,
      rxRateLimitKbps: template.downloadLimitKbps,
      txRateLimitKbps: template.uploadLimitKbps,
    };
    try {
      const res = await api.createVoucher(payload);
      const voucher = res.vouchers?.[0];
      if (voucher) setNewVoucher(voucher);
      else notify("Voucher created but data not found in response", "warning");
    } catch {
      notify("Failed to create voucher", "error");
    }
    setLoading(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    const form = e.currentTarget;
    const data = new FormData(form);

    const payload: VoucherCreateData = {
      count: 1,
      name: String(data.get("name")),
      timeLimitMinutes: Number(data.get("duration")),
      authorizedGuestLimit: 1,
    };

    try {
      const res = await api.createVoucher(payload);
      const voucher = res.vouchers?.[0];
      if (voucher) {
        setNewVoucher(voucher);
        form.reset();
      } else {
        notify("Voucher created but data not found in response", "warning");
      }
    } catch {
      notify("Failed to create voucher", "error");
    }
    setLoading(false);
  };

  const closeModal = useCallback(() => {
    setNewVoucher(null);
  }, []);

  if (dataLoading) {
    return (
      <div className="flex-center py-12">
        <Spinner />
      </div>
    );
  }

  const hasPresets = presets.length > 0;
  const hasTemplates = templates.length > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Child Presets */}
      {hasPresets && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary flex-center gap-2">
            <span className="material-symbols-outlined text-lg">
              child_care
            </span>
            Per Child
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => createFromPreset(p)}
                disabled={loading}
                className="card card-interactive p-4 text-center space-y-1"
              >
                <span className="material-symbols-outlined text-3xl text-brand">
                  person
                </span>
                <p className="font-medium text-primary text-sm">
                  {p.childName}
                </p>
                <p className="text-muted text-xs">
                  {formatDuration(p.durationMinutes)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Templates */}
      {hasTemplates && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary flex-center gap-2">
            <span className="material-symbols-outlined text-lg">
              description
            </span>
            Templates
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {templates.map((t) => (
              <button
                key={t.id}
                onClick={() => createFromTemplate(t)}
                disabled={loading}
                className="card card-interactive p-4 text-center space-y-1"
              >
                <span className="material-symbols-outlined text-3xl text-secondary-500">
                  schedule
                </span>
                <p className="font-medium text-primary text-sm">
                  {t.templateName}
                </p>
                <p className="text-muted text-xs">
                  {formatDuration(t.durationMinutes)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Manual Quick Create (always available as fallback) */}
      <section className="space-y-3">
        {(hasPresets || hasTemplates) && (
          <h2 className="text-base font-semibold text-primary flex-center gap-2">
            <span className="material-symbols-outlined text-lg">
              bolt
            </span>
            Manual
          </h2>
        )}
        <form onSubmit={handleSubmit} className="card space-y-6">
          <label className="block font-medium mb-1">Duration</label>
          <select name="duration" defaultValue="1440" required>
            <option value={60}>1 Hour</option>
            <option value={240}>4 Hours</option>
            <option value={1440}>24 Hours</option>
            <option value={4320}>3 Days</option>
            <option value={10080}>7 Days</option>
            <option value={43200}>30 Days</option>
          </select>

          <label className="block font-medium mb-1">Name</label>
          <input name="name" defaultValue="Quick Voucher" required />

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? "Creating..." : "Create Voucher"}
          </button>
        </form>
      </section>

      {newVoucher && (
        <SuccessModal voucher={newVoucher} onClose={closeModal} />
      )}
    </div>
  );
}
