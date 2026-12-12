import React, { useEffect, useMemo, useState } from 'react';
import { Reorder, useDragControls, motion } from 'framer-motion';
import { CheckCircle2, GripVertical, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import type { StartupView } from '@shared/types';
import { useI18n } from '../../lib/i18nContext';
import { BrandLogoView } from '../shared/BrandLogoView';
import { sfx } from '../../lib/audio';

interface RankBallotProps {
  mode: 'brand' | 'pitch';
  startups: StartupView[];
  hasSubmitted: boolean;
  onSubmit: (orderedStartupIds: string[]) => Promise<void>;
}

interface RankedRowProps {
  startup: StartupView;
  rankIndex: number;
  totalRanked: number;
  mode: 'brand' | 'pitch';
  sectorLabel: string;
  removeLabel: string;
  dragHint: string;
  onRemove: (id: string) => void;
  onMoveByKeyboard: (fromIdx: number, delta: -1 | 1) => void;
}

const RankedRow: React.FC<RankedRowProps> = ({
  startup,
  rankIndex,
  totalRanked,
  mode,
  sectorLabel,
  removeLabel,
  dragHint,
  onRemove,
  onMoveByKeyboard,
}) => {
  const dragControls = useDragControls();

  const badgeStyle =
    rankIndex === 0
      ? 'bg-[#c8963e] text-[#1c1917] shadow-[0_6px_14px_-6px_rgba(200,150,62,0.75)]'
      : rankIndex === 1
        ? 'bg-[#1c1917] text-white'
        : rankIndex === 2
          ? 'bg-[#c04d24] text-white'
          : 'bg-[#ebe6dc] text-[#4a443d]';

  return (
    <Reorder.Item
      value={startup.id}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{
        scale: 1.02,
        boxShadow: '0 18px 34px -14px rgba(28, 25, 23, 0.28)',
        zIndex: 30,
      }}
      transition={{ duration: 0.2 }}
      className="relative bg-[#ffffff] border border-[rgba(28,25,23,0.12)] rounded-2xl p-2.5 flex items-center gap-2 select-none"
    >
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          dragControls.start(e);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' && rankIndex > 0) {
            e.preventDefault();
            onMoveByKeyboard(rankIndex, -1);
          } else if (e.key === 'ArrowDown' && rankIndex < totalRanked - 1) {
            e.preventDefault();
            onMoveByKeyboard(rankIndex, 1);
          }
        }}
        style={{ touchAction: 'none' }}
        aria-label={`${startup.name} (#${rankIndex + 1}) — ${dragHint}`}
        title={dragHint}
        className="w-10 h-11 rounded-xl bg-[#f3efe8] hover:bg-[#ebe6dc] text-[#5e5850] flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical aria-hidden="true" className="w-4 h-4" />
      </button>

      <div
        className={`w-8 h-8 rounded-xl font-mono-tabular font-bold text-xs flex items-center justify-center shrink-0 ${badgeStyle}`}
      >
        #{rankIndex + 1}
      </div>

      <BrandLogoView src={startup.logoDataUrl} alt={startup.name} className="w-12 h-10 shrink-0" />

      <div className="min-w-0 flex-1">
        <p className="font-bold text-sm text-[#1c1917] truncate">{startup.name}</p>
        <p className="text-[11px] text-[#5e5850] truncate">
          {sectorLabel}
          {mode === 'pitch' && startup.founderName ? ` · ${startup.founderName}` : ''}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onRemove(startup.id)}
        aria-label={`${startup.name} ${removeLabel}`}
        title={removeLabel}
        className="w-10 h-10 rounded-xl hover:bg-[#f3efe8] text-[#5e5850] hover:text-[#1c1917] flex items-center justify-center shrink-0 cursor-pointer transition"
      >
        <X aria-hidden="true" className="w-4 h-4" />
      </button>
    </Reorder.Item>
  );
};

export const RankBallot: React.FC<RankBallotProps> = ({
  mode,
  startups,
  hasSubmitted,
  onSubmit,
}) => {
  const { t, locale } = useI18n();
  const eligible = useMemo(() => startups.filter((s) => !s.isOwn), [startups]);
  const [rankedIds, setRankedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Drop any IDs that are no longer in the eligible list
  useEffect(() => {
    const validSet = new Set(eligible.map((s) => s.id));
    setRankedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [eligible]);

  const startupMap = useMemo(() => new Map(eligible.map((s) => [s.id, s])), [eligible]);
  const rankedSet = useMemo(() => new Set(rankedIds), [rankedIds]);
  const unranked = useMemo(
    () => eligible.filter((s) => !rankedSet.has(s.id)),
    [eligible, rankedSet],
  );

  const minRequired = Math.min(3, eligible.length);
  const canSubmit = rankedIds.length >= minRequired && eligible.length > 0;
  const nextRankNum = rankedIds.length + 1;

  const pickStartup = (id: string) => {
    if (rankedSet.has(id)) return;
    sfx.tick();
    const st = startupMap.get(id);
    const nextRank = rankedIds.length + 1;
    setRankedIds((prev) => [...prev, id]);
    if (st) {
      setAnnouncement(
        locale === 'ko' ? `${st.name} ${nextRank}위로 선택됨` : `${st.name} ranked #${nextRank}`,
      );
    }
  };

  const removeStartup = (id: string) => {
    sfx.tick();
    const st = startupMap.get(id);
    setRankedIds((prev) => prev.filter((x) => x !== id));
    if (st) {
      setAnnouncement(
        locale === 'ko' ? `${st.name} 순위에서 제거됨` : `${st.name} removed from ranking`,
      );
    }
  };

  const moveByKeyboard = (fromIdx: number, delta: -1 | 1) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= rankedIds.length) return;
    sfx.tick();
    const moved = startupMap.get(rankedIds[fromIdx]);
    setRankedIds((prev) => {
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
    if (moved) {
      setAnnouncement(
        locale === 'ko' ? `${moved.name} ${toIdx + 1}위로 이동됨` : `${moved.name} moved to #${toIdx + 1}`,
      );
    }
  };

  const handleReorder = (nextOrder: string[]) => {
    setRankedIds(nextOrder);
  };

  if (hasSubmitted) {
    return (
      <div className="bg-[#ffffff] border border-[rgba(28,25,23,0.1)] rounded-2xl p-6 text-center space-y-2.5">
        <CheckCircle2 aria-hidden="true" className="w-10 h-10 text-[#b84b24] mx-auto" />
        <h3 className="font-editorial text-lg font-extrabold text-[#1c1917]">
          {t.ranking.ballotSubmitted}
        </h3>
        <p className="text-xs text-[#5e5850]">{t.common.waitingOthers}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      {/* Top guide banner */}
      <div className="bg-[#ebe6dc] rounded-2xl px-3.5 py-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1c1917]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-[#a8411d] shrink-0" />
            {locale === 'ko'
              ? '마음에 드는 순서대로 톡! 톡! 눌러 순위를 뽑으세요'
              : 'Tap startups in order — 1st tap becomes #1!'}
          </span>
          <span className="font-mono-tabular font-bold text-[#a8411d] shrink-0">
            {rankedIds.length} / {eligible.length}
          </span>
        </div>
        <p className="text-[11px] text-[#5e5850]">
          {t.ranking.ownExcludedNote} ·{' '}
          {locale === 'ko'
            ? '뽑은 뒤 ≡ 손잡이를 끌어(또는 ↑/↓ 키) 순서를 바꿀 수 있어요'
            : 'Drag ≡ (or use ↑/↓ keys) anytime to reorder'}
        </p>
      </div>

      {/* Selected ranking list (drag-to-reorder enabled) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <p className="text-xs font-bold text-[#1c1917]">
            {locale === 'ko' ? '내 투자 순위표' : 'My Ranking'}
            {rankedIds.length >= 2 && (
              <span className="ml-1.5 font-normal text-[11px] text-[#5e5850]">
                {locale === 'ko' ? '(≡ 끌어 순서 변경)' : '(drag ≡ to reorder)'}
              </span>
            )}
          </p>
          {rankedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                setRankedIds([]);
                setAnnouncement(locale === 'ko' ? '순위표가 초기화되었습니다' : 'Ranking cleared');
              }}
              className="inline-flex items-center gap-1 min-h-[32px] px-2 rounded-lg text-[11px] font-semibold text-[#5e5850] hover:text-[#1c1917] cursor-pointer"
            >
              <RotateCcw aria-hidden="true" className="w-3 h-3" />
              {locale === 'ko' ? '다시 뽑기' : 'Reset'}
            </button>
          )}
        </div>

        {rankedIds.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[rgba(28,25,23,0.16)] bg-white/60 px-4 py-5 text-center space-y-1">
            <p className="text-sm font-bold text-[#1c1917]">
              {locale === 'ko' ? '🥇 먼저 1위 스타트업을 눌러 주세요!' : '🥇 Tap your #1 startup below!'}
            </p>
            <p className="text-[11.5px] text-[#5e5850]">
              {locale === 'ko'
                ? '누르는 순서대로 1위, 2위, 3위… 자동 정렬됩니다.'
                : 'Each tap locks the next rank automatically.'}
            </p>
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={rankedIds}
            onReorder={handleReorder}
            className="space-y-2"
          >
            {rankedIds.map((sid, idx) => {
              const st = startupMap.get(sid);
              if (!st) return null;
              return (
                <RankedRow
                  key={sid}
                  startup={st}
                  rankIndex={idx}
                  totalRanked={rankedIds.length}
                  mode={mode}
                  sectorLabel={t.sectors[st.sector]}
                  removeLabel={locale === 'ko' ? '순위에서 빼기' : 'Remove from rank'}
                  dragHint={locale === 'ko' ? '끌어서 또는 위아래 방향키로 순서 바꾸기' : 'Drag or press Up/Down arrows to reorder'}
                  onRemove={removeStartup}
                  onMoveByKeyboard={moveByKeyboard}
                />
              );
            })}
          </Reorder.Group>
        )}
      </div>

      {/* Unranked pool — big 1-tap cards */}
      {unranked.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <p className="text-xs font-bold text-[#4a443d]">
              {locale === 'ko' ? '아직 안 고른 스타트업' : 'Remaining Startups'}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#c04d24]/12 text-[#a8411d] px-2.5 py-0.5 text-[11px] font-bold">
              {locale === 'ko' ? `다음 터치 → ` : `Next tap → `}
              <span className="font-mono-tabular">#{nextRankNum}</span>
            </span>
          </div>

          <div className="space-y-2">
            {unranked.map((st) => (
              <motion.button
                key={st.id}
                type="button"
                layout
                whileTap={{ scale: 0.985 }}
                onClick={() => pickStartup(st.id)}
                className="w-full text-left bg-[#ffffff] hover:bg-[#faf8f5] active:bg-[#f3efe8] border border-[rgba(28,25,23,0.12)] hover:border-[#c04d24]/50 rounded-2xl p-2.5 flex items-center gap-3 cursor-pointer transition shadow-[0_4px_12px_-10px_rgba(28,25,23,0.2)]"
              >
                <BrandLogoView src={st.logoDataUrl} alt={st.name} className="w-12 h-10 shrink-0" />

                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#1c1917] truncate">{st.name}</p>
                  <p className="text-[11px] text-[#5e5850] truncate">
                    {t.sectors[st.sector]}
                    {mode === 'pitch' && st.founderName ? ` · ${st.founderName}` : ''}
                    {st.tagline ? ` — ${st.tagline}` : ''}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 rounded-xl bg-[#f3efe8] border border-[rgba(28,25,23,0.1)] px-2.5 py-2 text-xs font-bold text-[#b84b24] shrink-0">
                  <Plus aria-hidden="true" className="w-3.5 h-3.5" />
                  <span className="font-mono-tabular">#{nextRankNum}</span>
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Sticky Submit Footer */}
      <div className="sticky bottom-3 pt-2">
        <button
          id={`submit-${mode}-ballot-btn`}
          type="button"
          disabled={submitting || !canSubmit}
          onClick={async () => {
            setSubmitting(true);
            sfx.tick();
            try {
              // Locked top picks first, followed by any remaining unranked startups
              const finalOrder = [...rankedIds, ...unranked.map((s) => s.id)];
              await onSubmit(finalOrder);
            } finally {
              setSubmitting(false);
            }
          }}
          className="btn-terracotta touch-target w-full py-3.5 px-5 text-sm cursor-pointer"
        >
          {!canSubmit
            ? locale === 'ko'
              ? `최소 ${minRequired}위까지 먼저 눌러 주세요 (${rankedIds.length}/${minRequired})`
              : `Tap at least your top ${minRequired} (${rankedIds.length}/${minRequired})`
            : unranked.length > 0
              ? locale === 'ko'
                ? `순위표 제출하기 (상위 ${rankedIds.length}개 확정 · 나머지 자동)`
                : `Submit Ballot (Top ${rankedIds.length} locked · rest auto)`
              : t.ranking.submitBallot}
        </button>
      </div>
    </div>
  );
};
