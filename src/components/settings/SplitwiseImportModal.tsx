import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { CheckIcon, UploadFileIcon } from '../../icons/Icons';
import { fetchDashboardGroups, importSplitwiseBatch } from '../../lib/dataService';
import type { GroupWithSummary } from '../../types/models';
import {
  fetchExchangeRate,
  formatCurrency,
  SUPPORTED_CURRENCIES,
} from '../../utils/currency';
import {
  parseSplitwiseCsv,
  type SplitwiseParseResult,
} from '../../utils/splitwiseImporter';
import { ModalSheet } from '../common/ModalSheet';
import { SegmentedControl } from '../common/SegmentedControl';

const SAMPLE_SPLITWISE_CSV = `Date,Description,Category,Cost,Currency,Alex Rivera,Giulia Conti,Luca Moretti
2026-09-12,Osteria del Tempo Perso,Dining out,126.00,EUR,84.00,-42.00,-42.00
2026-09-13,Treno Frecciarossa Firenze,Bus/train,99.00,EUR,-33.00,66.00,-33.00
2026-09-14,Spesa Conad colazione,Groceries,45.60,EUR,-15.20,-15.20,30.40
2026-09-15,Biglietti Museo Uffizi,Entertainment,75.00,EUR,50.00,-25.00,-25.00
2026-09-16,Luca Moretti paid Alex Rivera,Payment,29.80,EUR,-29.80,0.00,29.80
2026-09-16,Total balance, , ,EUR,56.00,-16.20,-39.80
`;

interface SplitwiseImportModalProps {
  open: boolean;
  onClose: () => void;
}

export const SplitwiseImportModal: React.FC<SplitwiseImportModalProps> = ({
  open,
  onClose,
}) => {
  const { profile, isDemo } = useAuth();
  const { t, language, formatText } = useI18n();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const locale = language === 'it' ? 'it-IT' : 'en-US';

  const [groups, setGroups] = useState<GroupWithSummary[]>([]);
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<SplitwiseParseResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Destination state
  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('existing');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupCurrency, setNewGroupCurrency] = useState('EUR');

  // Column index -> userId ('' means excluded)
  const [columnMapping, setColumnMapping] = useState<Record<number, string>>({});

  // Execution & result state
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [completedResult, setCompletedResult] = useState<{
    groupId: string;
    importedExpenses: number;
    importedSettlements: number;
  } | null>(null);

  // Load user's existing groups when modal opens
  useEffect(() => {
    if (!open || !profile) return;
    setFileName('');
    setParsed(null);
    setParseError(null);
    setImporting(false);
    setProgress(null);
    setCompletedResult(null);

    void fetchDashboardGroups(profile.id, isDemo).then((loaded) => {
      setGroups(loaded);
      if (loaded.length > 0) {
        setTargetMode('existing');
        setSelectedGroupId(loaded[0].id);
      } else {
        setTargetMode('new');
      }
    });
  }, [open, profile, isDemo]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? null,
    [groups, selectedGroupId]
  );

  // Auto-match CSV member columns whenever parsed CSV or target group changes
  useEffect(() => {
    if (!parsed || !profile) return;

    const availableMembers =
      targetMode === 'existing' && selectedGroup
        ? selectedGroup.members.map((m) => ({
            userId: m.user_id,
            name: (m.profile?.full_name ?? '').replace(/\(.*?\)/g, '').trim(),
          }))
        : [
            {
              userId: profile.id,
              name: profile.full_name.replace(/\(.*?\)/g, '').trim(),
            },
          ];

    const nextMap: Record<number, string> = {};
    parsed.memberColumns.forEach((colName, idx) => {
      const normCol = colName.trim().toLowerCase();
      const exactOrPartial = availableMembers.find((mem) => {
        const normMem = mem.name.toLowerCase();
        if (!normMem) return false;
        if (normMem === normCol) return true;
        const firstCol = normCol.split(/\s+/)[0];
        const firstMem = normMem.split(/\s+/)[0];
        return firstCol.length >= 3 && firstCol === firstMem;
      });

      if (exactOrPartial) {
        nextMap[idx] = exactOrPartial.userId;
      } else if (availableMembers[idx]) {
        nextMap[idx] = availableMembers[idx].userId;
      } else {
        nextMap[idx] = availableMembers[0]?.userId ?? '';
      }
    });

    setColumnMapping(nextMap);
  }, [parsed, targetMode, selectedGroup, profile]);

  const applyCsvContent = (text: string, suggestedName: string) => {
    setParseError(null);
    setCompletedResult(null);
    try {
      const result = parseSplitwiseCsv(text);
      setParsed(result);
      setFileName(suggestedName);
      const cleanGroupTitle = suggestedName
        .replace(/\.csv$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      setNewGroupName(cleanGroupTitle || 'Splitwise');
      if (SUPPORTED_CURRENCIES.some((c) => c.code === result.dominantCurrency)) {
        setNewGroupCurrency(result.dominantCurrency);
      }
    } catch (err) {
      setParsed(null);
      const code = err instanceof Error ? err.message : '';
      if (code === 'CSV_NO_VALID_ROWS') {
        setParseError(t.splitwise.errNoRows);
      } else {
        setParseError(t.splitwise.errInvalidCsv);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyCsvContent(text, file.name);
    e.target.value = '';
  };

  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed || !profile) return;
    setParseError(null);

    const autoDemo = isDemo && targetMode === 'new';
    const hasAtLeastOneMapped =
      autoDemo || Object.values(columnMapping).some((uid) => Boolean(uid));

    if (!hasAtLeastOneMapped) {
      setParseError(t.splitwise.errNoMappedMembers);
      return;
    }

    const baseCurrency =
      targetMode === 'existing'
        ? selectedGroup?.base_currency ?? 'EUR'
        : newGroupCurrency;

    setImporting(true);
    try {
      // Resolve exchange rates for all distinct currencies in the CSV
      const ratesToBase: Record<string, number> = { [baseCurrency]: 1 };
      for (const cur of parsed.detectedCurrencies) {
        if (cur !== baseCurrency) {
          const res = await fetchExchangeRate(cur, baseCurrency);
          ratesToBase[cur] = res.rate;
        }
      }

      const summary = await importSplitwiseBatch(
        {
          target:
            targetMode === 'existing' && selectedGroup
              ? {
                  mode: 'existing',
                  groupId: selectedGroup.id,
                  baseCurrency,
                }
              : {
                  mode: 'new',
                  name: newGroupName.trim() || 'Splitwise',
                  baseCurrency,
                  autoCreateDemoMembers: autoDemo,
                },
          currentUserId: profile.id,
          currentUserName: profile.full_name,
          parsed,
          columnToUserId: columnMapping,
          ratesToBase,
          onProgress: (done, total) => setProgress({ done, total }),
        },
        isDemo
      );

      setCompletedResult(summary);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : t.splitwise.errInvalidCsv);
    } finally {
      setImporting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.splitwise.modalTitle}
      subtitle={t.splitwise.howToExport}
      maxWidthClass="sm:max-w-lg"
    >
      {completedResult ? (
        <div className="py-4 text-center space-y-4">
          <div className="w-10 h-10 rounded-full bg-positive-bg text-positive flex items-center justify-center mx-auto">
            <CheckIcon size={20} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-fg">{t.splitwise.successTitle}</h3>
            <p className="text-xs text-fg-muted">
              {formatText(t.splitwise.successDesc, {
                expenses: completedResult.importedExpenses,
                settlements: completedResult.importedSettlements,
              })}
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t.group.close}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/group/${completedResult.groupId}`);
              }}
              className="btn-primary"
            >
              {t.splitwise.openGroupBtn}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleRunImport(e)} className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {/* File Selector Box */}
          <div className="card-muted p-4 flex flex-col items-center justify-center text-center gap-2 border border-dashed border-border-strong">
            <UploadFileIcon size={20} className="text-fg-muted" />
            {fileName && parsed ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-fg font-mono">{fileName}</p>
                <p className="text-xs text-positive font-medium">
                  {formatText(t.splitwise.summaryDetected, {
                    expenses: parsed.expenseCount,
                    settlements: parsed.settlementCount,
                  })}
                </p>
              </div>
            ) : (
              <p className="text-xs text-fg-muted">{t.settings.splitwiseDesc}</p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary h-8 text-xs"
              >
                {parsed ? t.splitwise.changeFile : t.splitwise.chooseFile}
              </button>

              {!parsed && (
                <button
                  type="button"
                  onClick={() =>
                    applyCsvContent(SAMPLE_SPLITWISE_CSV, 'Weekend_Firenze_Splitwise.csv')
                  }
                  className="btn-ghost h-8 text-xs"
                >
                  {t.splitwise.loadSample}
                </button>
              )}
            </div>
          </div>

          {parseError && (
            <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
              {parseError}
            </div>
          )}

          {parsed && (
            <>
              {/* Quick 3-Row Preview */}
              <div className="card list-divide overflow-hidden tabular-nums">
                {parsed.rows.slice(0, 3).map((r) => (
                  <div
                    key={r.rowNumber}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="text-fg-subtle shrink-0">{r.date}</span>
                      <span className="text-fg font-medium truncate">{r.title}</span>
                    </div>
                    <span className="font-semibold text-fg shrink-0">
                      {formatCurrency(r.amount, r.currency, locale)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Target Destination */}
              <div className="space-y-2.5">
                <label className="field-label mb-0">{t.splitwise.targetLabel}</label>
                {groups.length > 0 && (
                  <SegmentedControl<'existing' | 'new'>
                    size="sm"
                    value={targetMode}
                    onChange={setTargetMode}
                    options={[
                      { value: 'existing', label: t.splitwise.targetExisting },
                      { value: 'new', label: t.splitwise.targetNew },
                    ]}
                  />
                )}

                {targetMode === 'existing' && groups.length > 0 ? (
                  <div>
                    <label className="field-label">{t.splitwise.selectGroupLabel}</label>
                    <select
                      value={selectedGroupId}
                      onChange={(e) => setSelectedGroupId(e.target.value)}
                      className="input-field"
                    >
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.base_currency})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-8">
                      <label className="field-label">{t.splitwise.newGroupNameLabel}</label>
                      <input
                        type="text"
                        required
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="field-label">{t.splitwise.baseCurrencyLabel}</label>
                      <select
                        value={newGroupCurrency}
                        onChange={(e) => setNewGroupCurrency(e.target.value)}
                        className="input-field"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Participant Mapping */}
              {isDemo && targetMode === 'new' ? (
                <p className="text-xs text-fg-muted leading-relaxed px-0.5">
                  {formatText(t.splitwise.autoDemoMembersNote, {
                    count: parsed.memberColumns.length,
                  })}
                </p>
              ) : (
                <div className="space-y-2">
                  <div>
                    <span className="field-label mb-0">{t.splitwise.memberMappingTitle}</span>
                    <p className="text-[11px] text-fg-muted mt-0.5">
                      {targetMode === 'new'
                        ? t.splitwise.singleMemberWarning
                        : t.splitwise.memberMappingHint}
                    </p>
                  </div>

                  <div className="card list-divide overflow-hidden">
                    {parsed.memberColumns.map((colName, idx) => {
                      const memberChoices =
                        targetMode === 'existing' && selectedGroup
                          ? selectedGroup.members
                          : profile
                          ? [
                              {
                                id: 'self',
                                group_id: '',
                                user_id: profile.id,
                                role: 'owner' as const,
                                joined_at: '',
                                profile,
                              },
                            ]
                          : [];

                      return (
                        <div
                          key={`${colName}-${idx}`}
                          className="px-3 py-2 flex items-center justify-between gap-3"
                        >
                          <span className="text-xs font-medium text-fg truncate">
                            {colName}
                          </span>
                          <select
                            value={columnMapping[idx] ?? ''}
                            onChange={(e) =>
                              setColumnMapping((prev) => ({
                                ...prev,
                                [idx]: e.target.value,
                              }))
                            }
                            className="input-field w-44 h-8 text-xs py-0"
                          >
                            {memberChoices.map((m) => (
                              <option key={m.user_id} value={m.user_id}>
                                {(m.profile?.full_name ?? m.user_id)
                                  .replace(/\(.*?\)/g, '')
                                  .trim()}
                              </option>
                            ))}
                            <option value="">{t.splitwise.excludeColumn}</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Submit Action */}
              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={onClose}
                  className="btn-secondary"
                >
                  {t.group.cancel}
                </button>
                <button type="submit" disabled={importing} className="btn-primary">
                  {importing && progress
                    ? formatText(t.splitwise.importingProgress, {
                        done: progress.done,
                        total: progress.total,
                      })
                    : formatText(t.splitwise.importConfirmBtn, {
                        count: parsed.rows.length,
                      })}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </ModalSheet>
  );
};
