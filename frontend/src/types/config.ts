export interface ChildPreset {
  id: string;
  childName: string;
  durationMinutes: number;
  dataLimitMB?: number | null;
  downloadLimitKbps?: number | null;
  uploadLimitKbps?: number | null;
  guestLimit: number;
}

export interface VoucherTemplate {
  id: string;
  templateName: string;
  durationMinutes: number;
  dataLimitMB?: number | null;
  downloadLimitKbps?: number | null;
  uploadLimitKbps?: number | null;
  guestLimit: number;
}

export interface AppSettings {
  defaultDurationMinutes: number;
}
