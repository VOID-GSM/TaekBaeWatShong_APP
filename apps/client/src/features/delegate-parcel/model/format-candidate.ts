import type { ParcelDelegateCandidate } from '@taekbae/types';

/** 이름이 같은 사람을 구분할 정보. `2학년 1반`, `선생님`. 학년·반을 모르는 학생은 `학생`. */
export function formatCandidateInfo({
  role,
  grade,
  classNumber,
}: Pick<ParcelDelegateCandidate, 'role' | 'grade' | 'classNumber'>): string {
  if (role === 'TEACHER') return '선생님';
  return grade != null && classNumber != null ? `${grade}학년 ${classNumber}반` : '학생';
}
