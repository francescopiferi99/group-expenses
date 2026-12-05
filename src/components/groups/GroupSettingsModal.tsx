import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import {
  CheckIcon,
  CopyIcon,
  DownloadFileIcon,
  LogOutIcon,
  RefreshCwIcon,
  TrashIcon,
} from '../../icons/Icons';
import type { Group, GroupMember, MemberBalance } from '../../types/models';
import { formatCurrency, SUPPORTED_CURRENCIES } from '../../utils/currency';
import { Avatar } from '../common/Avatar';
import { ConfirmModal } from '../common/ConfirmModal';
import { ModalSheet } from '../common/ModalSheet';

interface GroupSettingsModalProps {
  open: boolean;
  onClose: () => void;
  group: Group;
  members: GroupMember[];
  balances: MemberBalance[];
  currentUserId: string;
  hasActivity: boolean;
  onSaveDetails: (params: {
    name: string;
    description: string;
    baseCurrency?: string;
  }) => Promise<void>;
  onRegenerateInvite: () => Promise<string>;
  onRemoveMember: (targetUserId: string, targetName: string) => Promise<void>;
  onLeaveGroup: () => Promise<void>;
  onDeleteGroup: () => Promise<void>;
  onExportFullCsv: () => void;
}

export const GroupSettingsModal: React.FC<GroupSettingsModalProps> = ({
  open,
  onClose,
  group,
  members,
  balances,
  currentUserId,
  hasActivity,
  onSaveDetails,
  onRegenerateInvite,
  onRemoveMember,
  onLeaveGroup,
  onDeleteGroup,
  onExportFullCsv,
}) => {
  const { t, language, formatText } = useI18n();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? '');
  const [baseCurrency, setBaseCurrency] = useState(group.base_currency);
  const [savingDetails, setSavingDetails] = useState(false);
  const [savedInline, setSavedInline] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Confirm modal states
  const [confirmRegenOpen, setConfirmRegenOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{
    userId: string;
    name: string;
  } | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [confirmDeleteGroupOpen, setConfirmDeleteGroupOpen] = useState(false);
  const prevOpenGroupRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      prevOpenGroupRef.current = null;
      return;
    }
    if (prevOpenGroupRef.current === group.id) {
      return;
    }
    prevOpenGroupRef.current = group.id;

    setName(group.name);
    setDescription(group.description ?? '');
    setBaseCurrency(group.base_currency);
    setSavedInline(false);
    setError(null);
  }, [open, group]);

  const cleanName = (raw?: string) =>
    raw?.replace(/\(.*?\)/g, '').trim() || 'Member';

  const myMember = members.find((m) => m.user_id === currentUserId);
  const isOwner = myMember?.role === 'owner' || group.created_by === currentUserId;

  const getNetBalance = (uid: string) =>
    balances.find((b) => b.userId === uid)?.netBalance ?? 0;

  const myNetBalance = getNetBalance(currentUserId);
  const isMeSettled = Math.abs(myNetBalance) <= 0.005;

  const otherMembers = members.filter((m) => m.user_id !== currentUserId);
  const nextOwnerCandidate = otherMembers[0];
  const nextOwnerName = cleanName(nextOwnerCandidate?.profile?.full_name);

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingDetails(true);
    setError(null);
    try {
      await onSaveDetails({
        name: name.trim(),
        description: description.trim(),
        baseCurrency: hasActivity ? undefined : baseCurrency,
      });
      setSavedInline(true);
      setTimeout(() => setSavedInline(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSavingDetails(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(group.invite_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <ModalSheet
        open={open}
        onClose={onClose}
        title={t.groupSettings.modalTitle}
        maxWidthClass="sm:max-w-lg"
      >
        <div className="space-y-5">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
              {error}
            </div>
          )}

          {/* 1. Group Metadata Form */}
          <form onSubmit={(e) => void handleSaveDetails(e)} className="space-y-3">
            <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
              {t.groupSettings.generalTitle}
            </h3>

            <div>
              <label className="field-label">{t.groupSettings.nameLabel}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="field-label">{t.groupSettings.descLabel}</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.dashboard.groupDescriptionPlaceholder}
                className="input-field"
              />
            </div>

            <div>
              <label className="field-label">{t.groupSettings.currencyLabel}</label>
              <select
                value={baseCurrency}
                disabled={hasActivity}
                onChange={(e) => setBaseCurrency(e.target.value)}
                className="input-field disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {SUPPORTED_CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} ({cur.symbol}) — {cur.name}
                  </option>
                ))}
              </select>
              {hasActivity && (
                <p className="text-[11px] text-fg-muted mt-1 leading-relaxed">
                  {t.groupSettings.currencyLockedHint}
                </p>
              )}
            </div>

            <div className="flex justify-end pt-0.5">
              <button
                type="submit"
                disabled={savingDetails || !name.trim()}
                className="btn-primary h-9 text-xs"
              >
                {savedInline && <CheckIcon size={14} />}
                <span>
                  {savedInline ? t.settings.profileSaved : t.groupSettings.saveBtn}
                </span>
              </button>
            </div>
          </form>

          {/* 2. Invite Code & Reset */}
          <section className="pt-4 border-t border-border space-y-2.5">
            <div>
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
                {t.groupSettings.inviteTitle}
              </h3>
              <p className="text-[11px] text-fg-muted mt-0.5 leading-relaxed">
                {t.groupSettings.inviteDesc}
              </p>
            </div>

            <div className="card-muted px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold font-mono tracking-widest text-fg">
                {group.invite_code}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="btn-secondary h-8 px-2.5 text-xs"
                >
                  {copiedCode ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copiedCode ? t.group.copied : t.group.copyCode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRegenOpen(true)}
                  className="btn-secondary h-8 px-2.5 text-xs"
                >
                  <RefreshCwIcon size={13} className="text-fg-muted" />
                  <span>{t.groupSettings.regenerateBtn}</span>
                </button>
              </div>
            </div>
          </section>

          {/* 3. Members & Removal (Settled Only) */}
          <section className="pt-4 border-t border-border space-y-2.5">
            <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
              {formatText(t.groupSettings.membersTitle, { count: members.length })}
            </h3>

            <div className="card list-divide overflow-hidden tabular-nums">
              {members.map((m) => {
                const mName = cleanName(m.profile?.full_name);
                const isSelf = m.user_id === currentUserId;
                const isMemberOwner = m.role === 'owner';
                const net = getNetBalance(m.user_id);
                const isSettled = Math.abs(net) <= 0.005;

                return (
                  <div
                    key={m.user_id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        name={mName}
                        avatarUrl={m.profile?.avatar_url}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-medium text-fg truncate">
                            {mName}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-surface-container text-fg-muted border border-border">
                              {t.groupSettings.youBadge}
                            </span>
                          )}
                          {isMemberOwner && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-surface-container text-fg border border-border">
                              {t.groupSettings.ownerBadge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11px] font-medium ${
                            net > 0.005
                              ? 'text-positive'
                              : net < -0.005
                              ? 'text-negative'
                              : 'text-fg-muted'
                          }`}
                        >
                          {net > 0.005
                            ? `+${formatCurrency(net, group.base_currency, locale)}`
                            : net < -0.005
                            ? `−${formatCurrency(Math.abs(net), group.base_currency, locale)}`
                            : t.dashboard.settledUp}
                        </p>
                      </div>
                    </div>

                    {isOwner && !isSelf && (
                      <button
                        type="button"
                        disabled={!isSettled}
                        title={
                          isSettled
                            ? t.groupSettings.removeMemberBtn
                            : t.groupSettings.mustSettleToRemove
                        }
                        onClick={() =>
                          setMemberToRemove({ userId: m.user_id, name: mName })
                        }
                        className="btn-secondary h-7 px-2.5 text-[11px] text-negative hover:text-negative disabled:text-fg-muted"
                      >
                        {t.groupSettings.removeMemberBtn}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Spreadsheet Export */}
          <section className="pt-4 border-t border-border flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <h3 className="text-xs font-semibold text-fg">
                {t.groupSettings.exportTitle}
              </h3>
              <p className="text-[11px] text-fg-muted leading-relaxed">
                {t.groupSettings.exportDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={onExportFullCsv}
              className="btn-secondary h-8 px-3 text-xs shrink-0"
            >
              <DownloadFileIcon size={14} className="text-fg-muted" />
              <span>{t.groupSettings.exportBtn}</span>
            </button>
          </section>

          {/* 5. Leave Group */}
          <section className="pt-4 border-t border-border space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-xs font-semibold text-fg">
                  {t.groupSettings.leaveTitle}
                </h3>
                <p className="text-[11px] text-fg-muted leading-relaxed">
                  {otherMembers.length === 0
                    ? t.groupSettings.leaveSoleMemberNote
                    : !isMeSettled
                    ? t.groupSettings.mustSettleToRemove
                    : isOwner
                    ? formatText(t.groupSettings.leaveOwnerPromoteNote, {
                        nextOwner: nextOwnerName,
                      })
                    : t.groupSettings.leaveDesc}
                </p>
              </div>
              {otherMembers.length > 0 && (
                <button
                  type="button"
                  disabled={!isMeSettled}
                  onClick={() => setConfirmLeaveOpen(true)}
                  className="btn-secondary h-8 px-3 text-xs text-negative hover:text-negative shrink-0 disabled:text-fg-muted"
                >
                  <LogOutIcon size={14} />
                  <span>{t.groupSettings.leaveBtn}</span>
                </button>
              )}
            </div>
          </section>

          {/* 6. Danger Zone (Owner Only) */}
          {isOwner && (
            <section className="pt-4 border-t border-border space-y-2.5">
              <h3 className="text-xs font-semibold text-negative uppercase tracking-wider">
                {t.groupSettings.dangerTitle}
              </h3>
              <div className="p-3.5 rounded-xl border border-negative/30 bg-negative-bg/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-fg">
                    {t.groupSettings.deleteGroupTitle}
                  </p>
                  <p className="text-[11px] text-fg-muted leading-relaxed">
                    {t.groupSettings.deleteGroupDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteGroupOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-negative text-white text-xs font-medium shrink-0 self-start sm:self-center hover:opacity-90 transition-opacity"
                >
                  <TrashIcon size={13} />
                  <span>{t.groupSettings.deleteGroupBtn}</span>
                </button>
              </div>
            </section>
          )}
        </div>
      </ModalSheet>

      {/* Confirm: Regenerate Invite Code */}
      <ConfirmModal
        open={confirmRegenOpen}
        onClose={() => setConfirmRegenOpen(false)}
        title={t.groupSettings.regenerateConfirmTitle}
        description={t.groupSettings.regenerateConfirmDesc}
        confirmLabel={t.groupSettings.regenerateBtn}
        tone="default"
        onConfirm={async () => {
          await onRegenerateInvite();
        }}
      />

      {/* Confirm: Remove Settled Member */}
      <ConfirmModal
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        title={formatText(t.groupSettings.removeMemberConfirmTitle, {
          name: memberToRemove?.name ?? '',
        })}
        description={formatText(t.groupSettings.removeMemberConfirmDesc, {
          name: memberToRemove?.name ?? '',
        })}
        confirmLabel={t.groupSettings.removeMemberBtn}
        tone="danger"
        onConfirm={async () => {
          if (memberToRemove) {
            await onRemoveMember(memberToRemove.userId, memberToRemove.name);
          }
        }}
      />

      {/* Confirm: Leave Group */}
      <ConfirmModal
        open={confirmLeaveOpen}
        onClose={() => setConfirmLeaveOpen(false)}
        title={formatText(t.groupSettings.leaveConfirmTitle, { group: group.name })}
        description={
          isOwner && nextOwnerCandidate
            ? `${t.groupSettings.leaveConfirmDesc} ${formatText(
                t.groupSettings.leaveOwnerPromoteNote,
                { nextOwner: nextOwnerName }
              )}`
            : t.groupSettings.leaveConfirmDesc
        }
        confirmLabel={t.groupSettings.leaveBtn}
        tone="danger"
        onConfirm={async () => {
          onClose();
          await onLeaveGroup();
        }}
      />

      {/* Confirm: Delete Group (requires typing exact group name) */}
      <ConfirmModal
        open={confirmDeleteGroupOpen}
        onClose={() => setConfirmDeleteGroupOpen(false)}
        title={formatText(t.groupSettings.deleteGroupConfirmTitle, {
          group: group.name,
        })}
        description={t.groupSettings.deleteGroupDesc}
        confirmLabel={t.groupSettings.deleteGroupBtn}
        tone="danger"
        requireTypedText={group.name}
        onConfirm={async () => {
          onClose();
          await onDeleteGroup();
        }}
      />
    </>
  );
};
