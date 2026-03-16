import { Voucher } from "@/types/voucher";
import {
  formatCode,
  formatDuration,
  formatGuestUsage,
  formatStatus,
} from "@/utils/format";
import { memo, useCallback } from "react";

type Props = {
  voucher: Voucher;
  selected: boolean;
  editMode: boolean;
  onClick?: (v: Voucher) => void;
};

const VoucherCard = ({ voucher, selected, editMode, onClick }: Props) => {
  const chipClass = voucher.expired
    ? "chip-danger"
    : voucher.activatedAt
      ? "chip-warning"
      : "chip-success";

  const statusIcon = voucher.expired
    ? "cancel"
    : voucher.activatedAt
      ? "pending"
      : "check_circle";

  const onClickHandler = useCallback(
    () => onClick?.(voucher),
    [voucher, onClick],
  );

  return (
    <div
      onClick={onClickHandler}
      className={`card card-interactive
        ${selected ? "border-accent" : ""}
        ${editMode ? "relative" : ""}`}
    >
      {editMode && (
        <div className="absolute top-3 right-3 z-1000">
          <div
            className={`w-6 h-6 rounded-full border-2 flex-center
            ${selected ? "selected-accent" : "unselected-neutral"}`}
          >
            {selected && <div className="w-3 h-3 bg-white rounded-full" />}
          </div>
        </div>
      )}

      <div className="mb-2">
        <div className="text-xl voucher-code">{formatCode(voucher.code)}</div>
        <div className="text-lg font-semibold truncate">{voucher.name}</div>
      </div>

      <div className="space-y-1.5 text-sm text-secondary">
        <div className="flex justify-between items-center">
          <span className="flex-center gap-1">
            <span className="material-symbols-outlined text-base">group</span>
            Guests
          </span>
          <span>
            {formatGuestUsage(
              voucher.authorizedGuestCount,
              voucher.authorizedGuestLimit,
            )}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="flex-center gap-1">
            <span className="material-symbols-outlined text-base">
              schedule
            </span>
            Duration
          </span>
          <span>{formatDuration(voucher.timeLimitMinutes)}</span>
        </div>

        {voucher.activatedAt && (
          <div className="flex justify-between items-center">
            <span className="flex-center gap-1">
              <span className="material-symbols-outlined text-base">
                play_circle
              </span>
              First Used
            </span>
            <span className="text-xs">{voucher.activatedAt}</span>
          </div>
        )}

        <div className="flex-center-between pt-1">
          <span className={chipClass}>
            <span className="material-symbols-outlined text-sm">
              {statusIcon}
            </span>
            {formatStatus(voucher.expired, voucher.activatedAt)}
          </span>
          {voucher.expiresAt && (
            <span className="text-xs text-muted">
              Exp: {voucher.expiresAt}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default memo(VoucherCard);
