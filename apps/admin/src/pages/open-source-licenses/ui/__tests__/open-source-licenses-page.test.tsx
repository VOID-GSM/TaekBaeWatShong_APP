import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { Linking } from 'react-native';

import { OpenSourceLicenseDetailPage } from '../open-source-license-detail-page';
import { OpenSourceLicensesPage } from '../open-source-licenses-page';

jest.mock('@/shared/constants', () => {
  const licenses = [
    {
      id: '@scope/pkg@1.0.0',
      name: '@scope/pkg',
      version: '1.0.0',
      license: 'MIT',
      repository: 'https://github.com/scope/pkg',
      text: 'MIT License\n\nCopyright (c) scope',
    },
    {
      id: 'no-text@2.0.0',
      name: 'no-text',
      version: '2.0.0',
      license: 'Apache-2.0',
      repository: null,
      text: null,
    },
  ];
  return {
    OSS_LICENSES: licenses,
    findOssLicense: (id: string) => licenses.find((license) => license.id === id),
  };
});

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return { router, useRouter: () => router, useLocalSearchParams: jest.fn() };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return {
    SafeAreaView: View,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

const { router } = jest.requireMock<{ router: { push: jest.Mock; back: jest.Mock } }>(
  'expo-router',
);

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

describe('OpenSourceLicensesPage', () => {
  beforeEach(() => router.push.mockClear());

  it('패키지 목록을 보여주고 누르면 상세로 이동한다', async () => {
    await render(<OpenSourceLicensesPage />);

    expect(screen.getByText('1.0.0 · MIT')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: '@scope/pkg' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/settings/licenses/[licenseId]',
      params: { licenseId: '@scope/pkg@1.0.0' },
    });
  });
});

describe('OpenSourceLicenseDetailPage', () => {
  beforeEach(() => router.back.mockClear());

  it('라이선스 전문과 저장소를 보여주고, 저장소를 누르면 연다', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    jest.mocked(useLocalSearchParams).mockReturnValue({ licenseId: '@scope/pkg@1.0.0' });
    await render(<OpenSourceLicenseDetailPage />);

    expect(screen.getByText(/Copyright \(c\) scope/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: '저장소' }));
    expect(openURL).toHaveBeenCalledWith('https://github.com/scope/pkg');
  });

  it('전문 파일이 없으면 라이선스 종류를 안내하고 저장소 행을 숨긴다', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ licenseId: 'no-text@2.0.0' });
    await render(<OpenSourceLicenseDetailPage />);

    expect(screen.getByText(/라이선스 전문 파일이 없어요/)).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: '저장소' })).toBeNull();
  });

  it('없는 패키지면 안내와 뒤로 가기를 보여준다', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ licenseId: 'missing@0.0.0' });
    await render(<OpenSourceLicenseDetailPage />);

    expect(screen.getByRole('alert')).toHaveTextContent('라이선스를 찾을 수 없어요.');
    await fireEvent.press(screen.getByText('뒤로 가기'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
