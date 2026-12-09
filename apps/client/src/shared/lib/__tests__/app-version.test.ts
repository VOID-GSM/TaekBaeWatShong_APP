import Constants from 'expo-constants';

import { getAppVersion } from '../app-version';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: null } }));

const constants = Constants as { expoConfig: { version?: string } | null };

describe('getAppVersion', () => {
  it('app.config 의 version 을 돌려준다', () => {
    constants.expoConfig = { version: '1.2.3' };
    expect(getAppVersion()).toBe('1.2.3');
  });

  it('읽을 수 없으면 알 수 없음', () => {
    constants.expoConfig = null;
    expect(getAppVersion()).toBe('알 수 없음');
    constants.expoConfig = {};
    expect(getAppVersion()).toBe('알 수 없음');
  });
});
