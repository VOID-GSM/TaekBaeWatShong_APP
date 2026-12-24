import { AuthError } from '@taekbae/api';

import { confirmSignUpCode } from '../email-verification';

const API = 'https://api.example.test';
const EMAIL = 's25048@gsm.hs.kr';

const fetchMock = jest.fn((_input: RequestInfo | URL, _init?: RequestInit) =>
  Promise.resolve(new Response(null, { status: 204 })),
);
const originalFetch = globalThis.fetch;

describe('confirmSignUpCode', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    process.env.EXPO_PUBLIC_API_URL = API;
    globalThis.fetch = fetchMock;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  it('returns the sign-up token issued for the confirmed email', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ signUpToken: 'sign-up-token', expiresInSeconds: 1800 }), {
        status: 200,
      }),
    );

    await expect(confirmSignUpCode(EMAIL, '042517')).resolves.toEqual({
      signUpToken: 'sign-up-token',
      expiresInSeconds: 1800,
    });
    const call = fetchMock.mock.calls[0];
    expect(String(call?.[0])).toBe(`${API}/auth/email/verification/confirm`);
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ email: EMAIL, code: '042517' });
  });

  it('rejects a success response without a sign-up token', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(confirmSignUpCode(EMAIL, '042517')).rejects.toBeInstanceOf(AuthError);
  });
});
