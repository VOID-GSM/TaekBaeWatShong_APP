import { termsDocuments } from '@taekbae/legal';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';

import { LegalDocumentPage } from '../legal-document-page';

jest.mock('expo-router', () => {
  const router = { back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return { router, useRouter: () => router, useLocalSearchParams: jest.fn() };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const { router } = jest.requireMock<{ router: { back: jest.Mock } }>('expo-router');

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

describe('LegalDocumentPage', () => {
  beforeEach(() => router.back.mockClear());

  it.each(termsDocuments.map((document) => [document.id, document] as const))(
    '%s 약관의 제목과 조항을 보여준다',
    async (id, document) => {
      jest.mocked(useLocalSearchParams).mockReturnValue({ documentId: id });
      await render(<LegalDocumentPage />);

      expect(screen.getByRole('header', { name: document.title })).toBeOnTheScreen();
      const firstLine = document.sections[0]!.lines[0]!;
      expect(screen.getByText(firstLine)).toBeOnTheScreen();
    },
  );

  it('없는 약관이면 안내와 뒤로 가기를 보여준다', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ documentId: 'unknown' });
    await render(<LegalDocumentPage />);

    expect(screen.getByRole('alert')).toHaveTextContent('약관을 찾을 수 없어요.');
    await fireEvent.press(screen.getByText('뒤로 가기'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
