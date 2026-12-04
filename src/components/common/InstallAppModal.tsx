import React from 'react';
import { useI18n } from '../../i18n/I18nContext';
import { BrandMarkIcon, IosShareIcon, PlusIcon } from '../../icons/Icons';
import type { DevicePlatform } from '../../utils/pwaInstall';
import { ModalSheet } from './ModalSheet';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  platform: DevicePlatform;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  platform,
}) => {
  const { t } = useI18n();
  const isIos = platform === 'ios';

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.pwa.modalTitle}
      maxWidthClass="sm:max-w-md"
    >
      <div className="space-y-4">
        {/* App Identity Preview */}
        <div className="card-muted p-4 flex items-center gap-3.5">
          <BrandMarkIcon size={40} className="shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-fg">{t.appName}</h3>
            <p className="text-xs text-fg-muted leading-relaxed">{t.pwa.modalSubtitle}</p>
          </div>
        </div>

        {/* Platform-Specific Instructions */}
        {isIos ? (
          <div className="card list-divide overflow-hidden">
            <div className="p-4 flex items-start gap-3.5">
              <span className="w-7 h-7 rounded-lg bg-surface-container border border-border flex items-center justify-center text-fg shrink-0">
                <IosShareIcon size={15} />
              </span>
              <div className="text-xs leading-relaxed text-fg">
                <p className="font-semibold">1. {t.pwa.iosStep1Title}</p>
                <p className="text-fg-muted mt-0.5">{t.pwa.iosStep1Desc}</p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3.5">
              <span className="w-7 h-7 rounded-lg bg-surface-container border border-border flex items-center justify-center text-fg shrink-0">
                <PlusIcon size={15} />
              </span>
              <div className="text-xs leading-relaxed text-fg">
                <p className="font-semibold">2. {t.pwa.iosStep2Title}</p>
                <p className="text-fg-muted mt-0.5">{t.pwa.iosStep2Desc}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="card list-divide overflow-hidden">
            <div className="p-4 flex items-start gap-3.5">
              <span className="w-7 h-7 rounded-lg bg-surface-container border border-border flex items-center justify-center text-xs font-bold text-fg shrink-0">
                ⋮
              </span>
              <div className="text-xs leading-relaxed text-fg">
                <p className="font-semibold">1. {t.pwa.androidStep1Title}</p>
                <p className="text-fg-muted mt-0.5">{t.pwa.androidStep1Desc}</p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3.5">
              <span className="w-7 h-7 rounded-lg bg-surface-container border border-border flex items-center justify-center text-fg shrink-0">
                <PlusIcon size={15} />
              </span>
              <div className="text-xs leading-relaxed text-fg">
                <p className="font-semibold">2. {t.pwa.androidStep2Title}</p>
                <p className="text-fg-muted mt-0.5">{t.pwa.androidStep2Desc}</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary w-full sm:w-auto">
            {t.group.close}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
};
