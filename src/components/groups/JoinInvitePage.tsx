import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { joinGroupWithCode, previewInviteCode } from '../../lib/dataService';
import type { InviteGroupPreview } from '../../types/models';
import { Avatar } from '../common/Avatar';

export const JoinInvitePage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const { profile, isDemo } = useAuth();
  const { t, formatText } = useI18n();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<InviteGroupPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!profile || !code) return;
      setLoading(true);
      try {
        const res = await previewInviteCode(code, profile.id, isDemo);
        if (active) {
          setPreview(res);
          if (!res) setError(t.dashboard.invalidInvite);
        }
      } catch {
        if (active) setError(t.dashboard.invalidInvite);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [code, profile, isDemo, t.dashboard.invalidInvite]);

  const handleJoin = async () => {
    if (!profile || !code) return;
    setJoining(true);
    try {
      const groupId = await joinGroupWithCode(code, profile.id, isDemo);
      navigate(`/group/${groupId}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.dashboard.invalidInvite);
      setJoining(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto px-4 py-12">
      <div className="card p-6 text-center space-y-4">
        {loading ? (
          <p className="text-xs text-fg-muted">…</p>
        ) : error || !preview ? (
          <>
            <h1 className="text-base font-semibold text-fg">{t.dashboard.joinGroupTitle}</h1>
            <p className="text-xs text-negative">{error ?? t.dashboard.invalidInvite}</p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-secondary w-full"
            >
              {t.group.backToGroups}
            </button>
          </>
        ) : (
          <>
            <Avatar name={preview.name} shape="square" size="lg" className="mx-auto" />
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-fg">{preview.name}</h1>
              {preview.description && (
                <p className="text-xs text-fg-muted">{preview.description}</p>
              )}
              <p className="text-xs text-fg-subtle pt-1">
                {formatText(t.dashboard.membersCount, { count: preview.member_count })} ·{' '}
                {preview.base_currency}
              </p>
            </div>
            <button
              type="button"
              disabled={joining}
              onClick={() =>
                preview.already_member
                  ? navigate(`/group/${preview.id}`, { replace: true })
                  : void handleJoin()
              }
              className="btn-primary w-full"
            >
              {preview.already_member ? t.dashboard.alreadyMember : t.dashboard.joinBtn}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
