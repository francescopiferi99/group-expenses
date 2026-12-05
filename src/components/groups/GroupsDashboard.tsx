import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  BrandMarkIcon,
  ChevronRightIcon,
  CloseIcon,
  KeyInviteIcon,
  PlusIcon,
  RefreshCwIcon,
  UsersIcon,
} from '../../icons/Icons';
import {
  createNewGroup,
  fetchDashboardGroups,
  joinGroupWithCode,
  previewInviteCode,
  subscribeToDashboardRealtime,
} from '../../lib/dataService';
import type { GroupWithSummary, InviteGroupPreview } from '../../types/models';
import { formatCurrency, SUPPORTED_CURRENCIES } from '../../utils/currency';
import { usePwaInstall } from '../../utils/pwaInstall';
import { Avatar, AvatarGroup } from '../common/Avatar';
import { InstallAppModal } from '../common/InstallAppModal';
import { ModalSheet } from '../common/ModalSheet';

const INSTALL_BANNER_DISMISSED_KEY = 'quota_install_banner_dismissed';

export const GroupsDashboard: React.FC = () => {
  const { profile, isDemo } = useAuth();
  const { t, language, formatText } = useI18n();
  const navigate = useNavigate();
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [groups, setGroups] = useState<GroupWithSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const loadSeqRef = useRef(0);

  // Create Group Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [baseCurrency, setBaseCurrency] = useState('EUR');
  const [creating, setCreating] = useState(false);

  // Join Group Modal
  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [preview, setPreview] = useState<InviteGroupPreview | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // PWA Install Banner & Guide Modal
  const { isStandalone, isMobile, platform, canPromptNatively, triggerNativePrompt } =
    usePwaInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleInstallClick = async () => {
    if (canPromptNatively) {
      const outcome = await triggerNativePrompt();
      if (outcome !== 'unavailable') return;
    }
    setInstallModalOpen(true);
  };

  const dismissInstallBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const userId = profile?.id ?? '';

  const loadGroups = useCallback(
    async (silent = false) => {
      if (!userId) return;
      const seq = ++loadSeqRef.current;
      if (!silent) setLoading(true);
      try {
        const list = await fetchDashboardGroups(userId, isDemo);
        if (seq !== loadSeqRef.current) return;
        setGroups(list);
      } catch {
        // Keep current dashboard list if a background refresh fails transiently
      } finally {
        if (!silent && seq === loadSeqRef.current) setLoading(false);
      }
    },
    [userId, isDemo]
  );

  const handleManualRefresh = useCallback(async () => {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    try {
      await loadGroups(true);
    } finally {
      setManualRefreshing(false);
    }
  }, [loadGroups, manualRefreshing]);

  useEffect(() => {
    if (!userId) return;
    void loadGroups(false);

    const unsubscribe = subscribeToDashboardRealtime(userId, isDemo, () => {
      void loadGroups(true);
    });

    return () => {
      unsubscribe();
    };
  }, [userId, isDemo, loadGroups]);

  const overview = useMemo(() => {
    const primaryCurrency = groups[0]?.base_currency ?? 'EUR';
    let owedToYou = 0;
    let youOwe = 0;
    for (const g of groups) {
      if (g.base_currency !== primaryCurrency) continue;
      if (g.myNetBalance > 0.005) owedToYou += g.myNetBalance;
      else if (g.myNetBalance < -0.005) youOwe += Math.abs(g.myNetBalance);
    }
    return { primaryCurrency, owedToYou, youOwe };
  }, [groups]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !groupName.trim()) return;
    setCreating(true);
    try {
      const created = await createNewGroup(
        {
          name: groupName,
          description: groupDesc,
          baseCurrency,
          userId: profile.id,
        },
        isDemo
      );
      setCreateOpen(false);
      setGroupName('');
      setGroupDesc('');
      navigate(`/group/${created.id}`);
    } finally {
      setCreating(false);
    }
  };

  const handlePreviewInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !inviteInput.trim()) return;
    setJoinError(null);
    setJoining(true);
    try {
      const found = await previewInviteCode(inviteInput, profile.id, isDemo);
      if (!found) {
        setPreview(null);
        setJoinError(t.dashboard.invalidInvite);
      } else {
        setPreview(found);
      }
    } catch {
      setJoinError(t.dashboard.invalidInvite);
    } finally {
      setJoining(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!profile || !inviteInput.trim()) return;
    setJoining(true);
    setJoinError(null);
    try {
      const groupId = await joinGroupWithCode(inviteInput, profile.id, isDemo);
      setJoinOpen(false);
      setInviteInput('');
      setPreview(null);
      navigate(`/group/${groupId}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : t.dashboard.invalidInvite);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {!isStandalone && !bannerDismissed && (isMobile || canPromptNatively) && (
        <div className="card px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMarkIcon size={28} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-fg truncate">{t.pwa.bannerTitle}</p>
              <p className="text-[11px] text-fg-muted truncate">{t.pwa.bannerSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="btn-primary h-8 px-3 text-xs"
            >
              {t.pwa.installBtn}
            </button>
            <button
              type="button"
              onClick={dismissInstallBanner}
              aria-label={t.group.close}
              className="w-7 h-7 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg hover:bg-surface-container transition-colors"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-fg">
          {t.dashboard.yourGroups}
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={manualRefreshing}
            title={t.group.refresh}
            aria-label={t.group.refresh}
            className="btn-secondary px-2.5"
          >
            <RefreshCwIcon
              size={15}
              className={`text-fg-muted ${manualRefreshing ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              setJoinError(null);
              setPreview(null);
              setJoinOpen(true);
            }}
            className="btn-secondary"
          >
            <KeyInviteIcon size={15} className="text-fg-muted" />
            <span>{t.dashboard.joinGroup}</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="btn-primary"
          >
            <PlusIcon size={16} />
            <span>{t.dashboard.newGroup}</span>
          </button>
        </div>
      </div>

      {/* Clean Financial Summary Strip */}
      {!loading && groups.length > 0 && (
        <div className="card grid grid-cols-3 divide-x divide-border overflow-hidden tabular-nums">
          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-fg-muted">{t.dashboard.totalOwedToYou}</div>
            <div
              className={`text-base sm:text-xl font-semibold mt-1 truncate ${
                overview.owedToYou > 0 ? 'text-positive' : 'text-fg'
              }`}
            >
              {overview.owedToYou > 0 ? '+' : ''}
              {formatCurrency(overview.owedToYou, overview.primaryCurrency, locale)}
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-fg-muted">{t.dashboard.totalYouOwe}</div>
            <div
              className={`text-base sm:text-xl font-semibold mt-1 truncate ${
                overview.youOwe > 0 ? 'text-negative' : 'text-fg'
              }`}
            >
              {overview.youOwe > 0 ? '−' : ''}
              {formatCurrency(overview.youOwe, overview.primaryCurrency, locale)}
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3.5">
            <div className="text-xs text-fg-muted">{t.dashboard.activeGroups}</div>
            <div className="text-base sm:text-xl font-semibold text-fg mt-1">
              {groups.length}
            </div>
          </div>
        </div>
      )}

      {/* Groups List */}
      {loading ? (
        <div className="card list-divide overflow-hidden">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-[76px] px-5 flex items-center justify-between animate-pulse"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-surface-container" />
                <div className="space-y-2">
                  <div className="h-3.5 w-36 rounded bg-surface-container" />
                  <div className="h-3 w-24 rounded bg-surface-container" />
                </div>
              </div>
              <div className="h-4 w-20 rounded bg-surface-container" />
            </div>
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <div className="w-10 h-10 rounded-lg bg-surface-container border border-border text-fg-muted flex items-center justify-center mx-auto">
            <UsersIcon size={18} />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h2 className="text-sm font-semibold text-fg">{t.dashboard.noGroupsTitle}</h2>
            <p className="text-xs text-fg-muted leading-relaxed">
              {t.dashboard.noGroupsDesc}
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2">
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
              <PlusIcon size={15} />
              <span>{t.dashboard.newGroup}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="card list-divide overflow-hidden">
          {groups.map((group) => {
            const net = group.myNetBalance;
            const isOwed = net > 0.005;
            const owes = net < -0.005;

            const avatarItems = group.members.map((m) => ({
              id: m.user_id,
              name: m.profile?.full_name?.replace(/\(.*?\)/g, '').trim() || 'Member',
              avatarUrl: m.profile?.avatar_url,
            }));

            return (
              <Link
                key={group.id}
                to={`/group/${group.id}`}
                className="flex items-center justify-between gap-4 px-4 sm:px-5 py-4 hover:bg-surface-container transition-colors group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={group.name} shape="square" size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-fg truncate">
                        {group.name}
                      </h2>
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-surface-container text-fg-muted shrink-0">
                        {group.base_currency}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 tabular-nums">
                      {avatarItems.length > 0 && (
                        <AvatarGroup items={avatarItems} max={4} size="xs" />
                      )}
                      <span className="text-xs text-fg-muted truncate">
                        {group.totalSpendBase > 0
                          ? `${t.dashboard.totalGroupSpend} ${formatCurrency(
                              group.totalSpendBase,
                              group.base_currency,
                              locale
                            )}`
                          : group.memberCount === 1
                          ? t.dashboard.memberSingle
                          : formatText(t.dashboard.membersCount, {
                              count: group.memberCount,
                            })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <div className="text-right">
                    {isOwed ? (
                      <>
                        <div className="text-sm font-semibold text-positive">
                          +{formatCurrency(net, group.base_currency, locale)}
                        </div>
                        <div className="text-[11px] text-fg-muted">
                          {t.dashboard.youAreOwed}
                        </div>
                      </>
                    ) : owes ? (
                      <>
                        <div className="text-sm font-semibold text-negative">
                          −{formatCurrency(Math.abs(net), group.base_currency, locale)}
                        </div>
                        <div className="text-[11px] text-fg-muted">{t.dashboard.youOwe}</div>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-fg-muted">
                        {t.dashboard.settledUp}
                      </span>
                    )}
                  </div>
                  <ChevronRightIcon
                    size={16}
                    className="text-fg-subtle group-hover:text-fg transition-colors"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Create Group Modal */}
      <ModalSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.dashboard.createGroupTitle}
      >
        <form onSubmit={(e) => void handleCreateGroup(e)} className="space-y-4">
          <div>
            <label className="field-label">{t.dashboard.groupName}</label>
            <input
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={t.dashboard.groupNamePlaceholder}
              className="input-field"
            />
          </div>

          <div>
            <label className="field-label">{t.dashboard.groupDescription}</label>
            <input
              type="text"
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder={t.dashboard.groupDescriptionPlaceholder}
              className="input-field"
            />
          </div>

          <div>
            <label className="field-label">{t.dashboard.baseCurrency}</label>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value)}
              className="input-field"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} ({cur.symbol}) — {cur.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="btn-secondary"
            >
              {t.group.cancel}
            </button>
            <button
              type="submit"
              disabled={creating || !groupName.trim()}
              className="btn-primary"
            >
              {t.dashboard.createBtn}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Join Group Modal */}
      <ModalSheet
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title={t.dashboard.joinGroupTitle}
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">{t.dashboard.inviteCodeLabel}</label>
            <form onSubmit={(e) => void handlePreviewInvite(e)} className="flex gap-2">
              <input
                type="text"
                required
                value={inviteInput}
                onChange={(e) => {
                  setInviteInput(e.target.value);
                  setPreview(null);
                  setJoinError(null);
                }}
                placeholder={t.dashboard.inviteCodePlaceholder}
                className="input-field flex-1 uppercase placeholder:normal-case font-mono"
              />
              <button
                type="submit"
                disabled={joining || !inviteInput.trim()}
                className="btn-secondary shrink-0"
              >
                {t.dashboard.previewBtn}
              </button>
            </form>
          </div>

          {joinError && <p className="text-xs font-medium text-negative">{joinError}</p>}

          {preview && (
            <div className="card-muted p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-fg">{preview.name}</h3>
                  {preview.description && (
                    <p className="text-xs text-fg-muted mt-0.5">{preview.description}</p>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-surface text-fg-muted border border-border">
                  {preview.base_currency}
                </span>
              </div>
              <p className="text-xs text-fg-muted">
                {formatText(t.dashboard.membersCount, { count: preview.member_count })}
              </p>

              {preview.already_member ? (
                <button
                  type="button"
                  onClick={() => {
                    setJoinOpen(false);
                    navigate(`/group/${preview.id}`);
                  }}
                  className="btn-primary w-full"
                >
                  {t.dashboard.alreadyMember}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={joining}
                  onClick={() => void handleConfirmJoin()}
                  className="btn-primary w-full"
                >
                  {t.dashboard.joinBtn}
                </button>
              )}
            </div>
          )}
        </div>
      </ModalSheet>

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        platform={platform}
      />
    </div>
  );
};
