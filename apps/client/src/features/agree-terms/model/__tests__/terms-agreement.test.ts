import * as SecureStore from 'expo-secure-store';

import { TERMS_VERSION } from '../../config/terms';
import {
  agreeToTerms,
  loadTermsAgreement,
  resetTermsAgreement,
  useTermsAgreementStore,
} from '../terms-agreement';

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
}));

const getItemAsync = jest.mocked(SecureStore.getItemAsync);
const setItemAsync = jest.mocked(SecureStore.setItemAsync);

const KEY = 'taekbaewatshong.terms.agreedVersion.7';

beforeEach(() => {
  jest.resetAllMocks();
  resetTermsAgreement();
});

describe('loadTermsAgreement', () => {
  it('저장된 동의가 없으면 동의가 필요하다', async () => {
    getItemAsync.mockResolvedValue(null);

    await loadTermsAgreement(7);

    expect(getItemAsync).toHaveBeenCalledWith(KEY);
    expect(useTermsAgreementStore.getState()).toEqual({ status: 'required', userId: 7 });
  });

  it('현재 버전에 동의했으면 agreed 다', async () => {
    getItemAsync.mockResolvedValue(TERMS_VERSION);

    await loadTermsAgreement(7);

    expect(useTermsAgreementStore.getState().status).toBe('agreed');
  });

  it('예전 버전에 동의했으면 다시 동의를 받는다', async () => {
    getItemAsync.mockResolvedValue('2000-01-01');

    await loadTermsAgreement(7);

    expect(useTermsAgreementStore.getState().status).toBe('required');
  });

  it('저장소를 읽지 못하면 다시 동의를 받는다', async () => {
    getItemAsync.mockRejectedValue(new Error('locked'));

    await loadTermsAgreement(7);

    expect(useTermsAgreementStore.getState().status).toBe('required');
  });

  it('읽는 사이 로그아웃하면 늦게 온 결과를 버린다', async () => {
    let resolve: (value: string | null) => void = () => {};
    getItemAsync.mockReturnValue(new Promise((r) => (resolve = r)));

    const loading = loadTermsAgreement(7);
    resetTermsAgreement();
    resolve(TERMS_VERSION);
    await loading;

    expect(useTermsAgreementStore.getState()).toEqual({ status: 'unknown', userId: null });
  });
});

describe('agreeToTerms', () => {
  it('현재 버전을 사용자별로 저장하고 agreed 로 바꾼다', async () => {
    getItemAsync.mockResolvedValue(null);
    await loadTermsAgreement(7);

    await agreeToTerms();

    expect(setItemAsync).toHaveBeenCalledWith(KEY, TERMS_VERSION);
    expect(useTermsAgreementStore.getState().status).toBe('agreed');
  });

  it('저장에 실패하면 상태를 바꾸지 않고 에러를 던진다', async () => {
    getItemAsync.mockResolvedValue(null);
    await loadTermsAgreement(7);
    setItemAsync.mockRejectedValue(new Error('fail'));

    await expect(agreeToTerms()).rejects.toThrow('fail');
    expect(useTermsAgreementStore.getState().status).toBe('required');
  });

  it('로그인한 사용자가 없으면 저장하지 않는다', async () => {
    await expect(agreeToTerms()).rejects.toThrow();
    expect(setItemAsync).not.toHaveBeenCalled();
  });
});
