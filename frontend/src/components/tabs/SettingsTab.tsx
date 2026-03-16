"use client";

import { useCallback, useEffect, useState } from "react";
import { ChildPreset, VoucherTemplate, AppSettings } from "@/types/config";
import { api } from "@/utils/api";
import { notify } from "@/utils/notifications";
import Spinner from "@/components/utils/Spinner";
import { formatDuration } from "@/utils/format";

type EditingItem = {
  id?: string;
  childName?: string;
  templateName?: string;
  durationMinutes: number;
  dataLimitMB?: number | null;
  downloadLimitKbps?: number | null;
  uploadLimitKbps?: number | null;
  guestLimit: number;
};

export default function SettingsTab() {
  const [presets, setPresets] = useState<ChildPreset[]>([]);
  const [templates, setTemplates] = useState<VoucherTemplate[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingPreset, setEditingPreset] = useState<EditingItem | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<EditingItem | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, t, s] = await Promise.all([
        api.getPresets(),
        api.getTemplates(),
        api.getSettings(),
      ]);
      setPresets(p);
      setTemplates(t);
      setSettings(s);
    } catch {
      notify("Failed to load settings", "error");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const savePreset = async () => {
    if (!editingPreset) return;
    setSaving(true);
    try {
      if (editingPreset.id) {
        await api.updatePreset(
          editingPreset.id,
          editingPreset as ChildPreset,
        );
        notify("Preset updated", "success");
      } else {
        await api.createPreset(editingPreset as Omit<ChildPreset, "id">);
        notify("Preset created", "success");
      }
      setEditingPreset(null);
      await load();
    } catch {
      notify("Failed to save preset", "error");
    }
    setSaving(false);
  };

  const deletePreset = async (id: string) => {
    try {
      await api.deletePreset(id);
      notify("Preset deleted", "success");
      await load();
    } catch {
      notify("Failed to delete preset", "error");
    }
  };

  const saveTemplate = async () => {
    if (!editingTemplate) return;
    setSaving(true);
    try {
      if (editingTemplate.id) {
        await api.updateTemplate(
          editingTemplate.id,
          editingTemplate as VoucherTemplate,
        );
        notify("Template updated", "success");
      } else {
        await api.createTemplate(
          editingTemplate as Omit<VoucherTemplate, "id">,
        );
        notify("Template created", "success");
      }
      setEditingTemplate(null);
      await load();
    } catch {
      notify("Failed to save template", "error");
    }
    setSaving(false);
  };

  const deleteTemplate = async (id: string) => {
    try {
      await api.deleteTemplate(id);
      notify("Template deleted", "success");
      await load();
    } catch {
      notify("Failed to delete template", "error");
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await api.updateSettings(settings);
      notify("Settings saved", "success");
    } catch {
      notify("Failed to save settings", "error");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex-center py-12">
        <Spinner />
      </div>
    );
  }

  const emptyPreset: EditingItem = {
    childName: "",
    durationMinutes: settings?.defaultDurationMinutes ?? 120,
    guestLimit: 1,
  };

  const emptyTemplate: EditingItem = {
    templateName: "",
    durationMinutes: settings?.defaultDurationMinutes ?? 120,
    guestLimit: 1,
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Global Settings */}
      <section className="card space-y-4">
        <h2 className="text-lg font-semibold text-primary flex-center gap-2">
          <span className="material-symbols-outlined">settings</span>
          General Settings
        </h2>
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">
              Default Voucher Duration (minutes)
            </label>
            <input
              type="number"
              min={1}
              value={settings?.defaultDurationMinutes ?? 120}
              onChange={(e) =>
                setSettings((s) =>
                  s
                    ? { ...s, defaultDurationMinutes: Number(e.target.value) }
                    : s,
                )
              }
            />
          </div>
          <button
            onClick={saveSettings}
            disabled={saving}
            className="btn-primary"
          >
            Save
          </button>
        </div>
      </section>

      {/* Child Presets */}
      <section className="card space-y-4">
        <div className="flex-center-between">
          <h2 className="text-lg font-semibold text-primary flex-center gap-2">
            <span className="material-symbols-outlined">child_care</span>
            Child Presets
          </h2>
          <button
            onClick={() => setEditingPreset(emptyPreset)}
            className="btn-primary text-sm"
          >
            <span className="material-symbols-outlined text-base mr-1">
              add
            </span>
            Add
          </button>
        </div>

        {presets.length === 0 && !editingPreset && (
          <p className="text-muted text-sm text-center py-4">
            No child presets configured. Click &quot;Add&quot; to create one.
          </p>
        )}

        <div className="space-y-2">
          {presets.map((p) => (
            <div
              key={p.id}
              className="flex-center-between p-3 rounded-lg bg-interactive border border-default"
            >
              <div>
                <span className="font-medium text-primary">{p.childName}</span>
                <span className="text-muted text-sm ml-2">
                  {formatDuration(p.durationMinutes)}
                </span>
                {p.guestLimit > 1 && (
                  <span className="text-muted text-xs ml-2">
                    ({p.guestLimit} guests)
                  </span>
                )}
              </div>
              <div className="flex-center gap-2">
                <button
                  onClick={() => setEditingPreset({ ...p })}
                  className="btn text-sm p-1 px-2"
                  title="Edit"
                >
                  <span className="material-symbols-outlined text-base">
                    edit
                  </span>
                </button>
                <button
                  onClick={() => deletePreset(p.id)}
                  className="btn text-sm p-1 px-2 text-status-danger"
                  title="Delete"
                >
                  <span className="material-symbols-outlined text-base">
                    delete
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {editingPreset && (
          <ItemForm
            item={editingPreset}
            onChange={setEditingPreset}
            onSave={savePreset}
            onCancel={() => setEditingPreset(null)}
            saving={saving}
            label="Child Name"
            nameField="childName"
          />
        )}
      </section>

      {/* Voucher Templates */}
      <section className="card space-y-4">
        <div className="flex-center-between">
          <h2 className="text-lg font-semibold text-primary flex-center gap-2">
            <span className="material-symbols-outlined">description</span>
            Voucher Templates
          </h2>
          <button
            onClick={() => setEditingTemplate(emptyTemplate)}
            className="btn-primary text-sm"
          >
            <span className="material-symbols-outlined text-base mr-1">
              add
            </span>
            Add
          </button>
        </div>

        {templates.length === 0 && !editingTemplate && (
          <p className="text-muted text-sm text-center py-4">
            No voucher templates configured. Click &quot;Add&quot; to create
            one.
          </p>
        )}

        <div className="space-y-2">
          {templates.map((t) => (
            <div
              key={t.id}
              className="flex-center-between p-3 rounded-lg bg-interactive border border-default"
            >
              <div>
                <span className="font-medium text-primary">
                  {t.templateName}
                </span>
                <span className="text-muted text-sm ml-2">
                  {formatDuration(t.durationMinutes)}
                </span>
              </div>
              <div className="flex-center gap-2">
                <button
                  onClick={() => setEditingTemplate({ ...t })}
                  className="btn text-sm p-1 px-2"
                  title="Edit"
                >
                  <span className="material-symbols-outlined text-base">
                    edit
                  </span>
                </button>
                <button
                  onClick={() => deleteTemplate(t.id)}
                  className="btn text-sm p-1 px-2 text-status-danger"
                  title="Delete"
                >
                  <span className="material-symbols-outlined text-base">
                    delete
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {editingTemplate && (
          <ItemForm
            item={editingTemplate}
            onChange={setEditingTemplate}
            onSave={saveTemplate}
            onCancel={() => setEditingTemplate(null)}
            saving={saving}
            label="Template Name"
            nameField="templateName"
          />
        )}
      </section>
    </div>
  );
}

function ItemForm({
  item,
  onChange,
  onSave,
  onCancel,
  saving,
  label,
  nameField,
}: {
  item: EditingItem;
  onChange: (v: EditingItem) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  label: string;
  nameField: string;
}) {
  const nameValue = ((item as Record<string, unknown>)[nameField] as string) ?? "";
  const isNew = !item.id;

  return (
    <div className="border border-accent rounded-lg p-4 bg-primary-50 dark:bg-primary-900/10 space-y-3">
      <h3 className="font-medium text-primary">
        {isNew ? "New" : "Edit"}{" "}
        {label === "Child Name" ? "Preset" : "Template"}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">{label}</label>
          <input
            value={nameValue}
            onChange={(e) =>
              onChange({ ...item, [nameField]: e.target.value })
            }
            placeholder={
              label === "Child Name" ? "e.g., Johnny" : "e.g., Weekday"
            }
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Duration (minutes)
          </label>
          <input
            type="number"
            min={1}
            value={item.durationMinutes}
            onChange={(e) =>
              onChange({ ...item, durationMinutes: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Guest Limit</label>
          <input
            type="number"
            min={1}
            max={10}
            value={item.guestLimit}
            onChange={(e) =>
              onChange({ ...item, guestLimit: Number(e.target.value) })
            }
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Data Limit (MB)
          </label>
          <input
            type="number"
            min={0}
            placeholder="No limit"
            value={item.dataLimitMB ?? ""}
            onChange={(e) =>
              onChange({
                ...item,
                dataLimitMB: e.target.value ? Number(e.target.value) : null,
              })
            }
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Download Limit (Kbps)
          </label>
          <input
            type="number"
            min={0}
            placeholder="No limit"
            value={item.downloadLimitKbps ?? ""}
            onChange={(e) =>
              onChange({
                ...item,
                downloadLimitKbps: e.target.value
                  ? Number(e.target.value)
                  : null,
              })
            }
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            Upload Limit (Kbps)
          </label>
          <input
            type="number"
            min={0}
            placeholder="No limit"
            value={item.uploadLimitKbps ?? ""}
            onChange={(e) =>
              onChange({
                ...item,
                uploadLimitKbps: e.target.value
                  ? Number(e.target.value)
                  : null,
              })
            }
          />
        </div>
      </div>
      <div className="flex-center gap-2 pt-2">
        <button
          onClick={onSave}
          disabled={saving || !nameValue.trim()}
          className="btn-primary text-sm"
        >
          {saving ? "Saving..." : isNew ? "Create" : "Update"}
        </button>
        <button onClick={onCancel} className="btn text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}
