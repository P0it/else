/** Font candidates for the wordmark / UI comparison in the gallery. All OFL-1.1, self-hosted from npm. */
export type FontCandidate = {
   id: 'geist' | 'inter' | 'pretendard' | 'noto';
   label: string;
   fontFamily: string;
   role: 'latin' | 'korean';
   source: string;
   license: 'OFL-1.1';
};

export const WORDMARK_CANDIDATES: FontCandidate[] = [
   { id: 'geist', label: 'Geist', fontFamily: "'Geist Variable'", role: 'latin', source: 'npm geist@1.9.2', license: 'OFL-1.1' },
   { id: 'inter', label: 'Inter', fontFamily: "'Inter Variable'", role: 'latin', source: 'npm @fontsource-variable/inter@5.3.0', license: 'OFL-1.1' },
   { id: 'pretendard', label: 'Pretendard', fontFamily: "'Pretendard Variable'", role: 'korean', source: 'npm pretendard@1.3.9', license: 'OFL-1.1' },
   { id: 'noto', label: 'Noto Sans KR', fontFamily: "'Noto Sans KR'", role: 'korean', source: 'local system font (Windows)', license: 'OFL-1.1' },
];
