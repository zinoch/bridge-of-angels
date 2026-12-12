import React from 'react';
import { useI18n } from '../../lib/i18nContext';

interface LegalFooterProps {
  variant?: 'compact' | 'detailed';
  className?: string;
}

export const LegalFooter: React.FC<LegalFooterProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { locale } = useI18n();

  if (variant === 'detailed') {
    return (
      <div
        className={`pt-4 border-t border-[rgba(28,25,23,0.08)] text-[11px] text-[#5e5850] leading-relaxed space-y-1.5 ${className}`}
      >
        <p className="font-semibold text-[#4a443d]">
          {locale === 'ko'
            ? '© 2026 정진호 (Jin Ho Chung) · Bridge of Angels (독립 비상업 무료 프로젝트) · 소스코드: MIT · 게임 콘텐츠/규칙: CC BY-NC-SA 4.0'
            : '© 2026 Jin Ho Chung (@zinoch) · Bridge of Angels (Independent non-commercial, free-to-play project) · Code: MIT · Content: CC BY-NC-SA 4.0'}
        </p>
        <p>
          {locale === 'ko'
            ? '게임 내 언급된 기업·인물 명칭은 역사적 비유 및 패러디 목적이며 각 권리자에게 귀속됩니다. 어떠한 제휴나 공식 보증도 의미하지 않습니다.'
            : 'Mentioned company or personal names are used strictly as historical/parody references and belong to their respective owners; no affiliation or endorsement is implied.'}
        </p>
        <p>
          {locale === 'ko'
            ? '프라이버시 & 오픈소스: 별도 DB나 추적 쿠키 없이 서버 메모리에만 임시 보관되며 게임 종료 또는 2시간 후 자동 삭제됩니다. 폰트: Pretendard · JetBrains Mono (SIL OFL 1.1).'
            : 'Privacy & Open Source: Zero external DB or tracking cookies; room data lives ephemerally in memory and expires automatically. Fonts: Pretendard & JetBrains Mono (SIL OFL 1.1).'}
        </p>
      </div>
    );
  }

  return (
    <footer
      className={`w-full px-4 py-2.5 text-center text-[10.5px] text-[#5e5850] leading-relaxed ${className}`}
    >
      {locale === 'ko' ? (
        <span>
          © 2026 정진호 (Jin Ho Chung) · Bridge of Angels (비상업 무료) · 코드 MIT / 콘텐츠 CC BY-NC-SA 4.0 · 데이터 임시 보관(Zero-DB)
        </span>
      ) : (
        <span>
          © 2026 Jin Ho Chung · Bridge of Angels (Non-commercial) · Code MIT / Content CC BY-NC-SA 4.0 · Ephemeral Zero-DB
        </span>
      )}
    </footer>
  );
};
