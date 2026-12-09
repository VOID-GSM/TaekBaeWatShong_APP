import { Linking } from 'react-native';

import { buildMailtoUrl, openMail } from '../mail';

describe('buildMailtoUrl', () => {
  it('제목·본문을 인코딩해 붙인다', () => {
    expect(
      buildMailtoUrl({
        to: 'team@example.com',
        subject: '[택배왔숑] 문의',
        body: '이름: 홍길동\n내용',
      }),
    ).toBe(
      'mailto:team@example.com?subject=%5B%ED%83%9D%EB%B0%B0%EC%99%94%EC%88%91%5D%20%EB%AC%B8%EC%9D%98&body=%EC%9D%B4%EB%A6%84%3A%20%ED%99%8D%EA%B8%B8%EB%8F%99%0A%EB%82%B4%EC%9A%A9',
    );
  });

  it('제목·본문이 없으면 주소만 쓴다', () => {
    expect(buildMailtoUrl({ to: 'team@example.com' })).toBe('mailto:team@example.com');
    expect(buildMailtoUrl({ to: 'team@example.com', body: 'a&b' })).toBe(
      'mailto:team@example.com?body=a%26b',
    );
  });
});

describe('openMail', () => {
  afterEach(() => jest.restoreAllMocks());

  it('메일 앱을 열면 true', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

    await expect(openMail({ to: 'team@example.com', subject: '문의' })).resolves.toBe(true);
    expect(openURL).toHaveBeenCalledWith('mailto:team@example.com?subject=%EB%AC%B8%EC%9D%98');
  });

  it('메일 앱을 열지 못하면 던지지 않고 false', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));

    await expect(openMail({ to: 'team@example.com' })).resolves.toBe(false);
  });
});
