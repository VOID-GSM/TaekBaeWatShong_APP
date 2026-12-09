import { redirectSystemPath } from '../routes/+native-intent';

const CALLBACK = 'taekbaewatshong-admin://oauth2/redirect?error=%EC%9C%A0%ED%9A%A8';

describe('redirectSystemPath', () => {
  it('앱이 떠 있을 때 OAuth 콜백은 이동하지 않아 지금 화면(초대 코드 화면 등)을 유지한다', () => {
    expect(redirectSystemPath({ path: CALLBACK, initial: false })).toBeNull();
  });

  it('OAuth 콜백으로 앱이 새로 열리면 홈으로 보낸다', () => {
    expect(redirectSystemPath({ path: CALLBACK, initial: true })).toBe('/');
  });

  it('다른 딥링크는 그대로 둔다', () => {
    expect(redirectSystemPath({ path: '/notifications', initial: false })).toBe('/notifications');
  });
});
