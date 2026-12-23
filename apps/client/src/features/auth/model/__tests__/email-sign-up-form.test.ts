import { utf8ByteLength } from '../email-form-rules';
import { emailSignUpFormSchema, type EmailSignUpFormValues } from '../email-sign-up-form';
import { emailLoginFormSchema } from '../use-email-login';

const valid: EmailSignUpFormValues = {
  email: 's25048@gsm.hs.kr',
  code: '123456',
  name: '홍길동',
  role: 'STUDENT',
  studentNumber: '2104',
  password: 'password1',
  passwordConfirm: 'password1',
};

function issuesFor(values: Partial<EmailSignUpFormValues>, field: keyof EmailSignUpFormValues) {
  const result = emailSignUpFormSchema.safeParse({ ...valid, ...values });
  return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === field);
}

describe('utf8ByteLength', () => {
  it('counts UTF-8 bytes', () => {
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('한글')).toBe(6);
    expect(utf8ByteLength('é')).toBe(2);
    expect(utf8ByteLength('😀')).toBe(4);
  });
});

describe('emailSignUpFormSchema', () => {
  it('accepts valid values and trims text fields', () => {
    const parsed = emailSignUpFormSchema.parse({
      ...valid,
      email: ' s25048@gsm.hs.kr ',
      name: ' 홍길동 ',
    });
    expect(parsed).toMatchObject({ email: 's25048@gsm.hs.kr', name: '홍길동' });
  });

  it.each(['', 'no-at', 'a@b', 'a b@c.d', `${'a'.repeat(250)}@gsm.hs.kr`])(
    'rejects the email %j',
    (email) => {
      expect(issuesFor({ email }, 'email')).not.toHaveLength(0);
    },
  );

  it.each(['12345', '1234567', 'abcdef'])('rejects the code %j', (code) => {
    expect(issuesFor({ code }, 'code')).not.toHaveLength(0);
  });

  it('checks the password length in characters and UTF-8 bytes', () => {
    expect(
      issuesFor({ password: 'short1', passwordConfirm: 'short1' }, 'password'),
    ).not.toHaveLength(0);
    const ascii72 = 'a'.repeat(72);
    expect(issuesFor({ password: ascii72, passwordConfirm: ascii72 }, 'password')).toHaveLength(0);
    const ascii73 = 'a'.repeat(73);
    expect(
      issuesFor({ password: ascii73, passwordConfirm: ascii73 }, 'password')[0]?.message,
    ).toContain('너무 길어요');
    // 한글 25자 = 75바이트
    const korean25 = '가'.repeat(25);
    expect(
      issuesFor({ password: korean25, passwordConfirm: korean25 }, 'password'),
    ).not.toHaveLength(0);
  });

  it('requires a 4-digit student number only for a student', () => {
    expect(issuesFor({ studentNumber: '' }, 'studentNumber')).not.toHaveLength(0);
    expect(issuesFor({ studentNumber: '21045' }, 'studentNumber')).not.toHaveLength(0);
    expect(issuesFor({ role: 'TEACHER', studentNumber: '' }, 'studentNumber')).toHaveLength(0);
  });

  it('requires the password confirmation to match, even with other errors', () => {
    expect(
      issuesFor({ passwordConfirm: 'password2', name: '' }, 'passwordConfirm')[0]?.message,
    ).toBe('비밀번호가 서로 달라요.');
    expect(issuesFor({ passwordConfirm: '' }, 'passwordConfirm')[0]?.message).toBe(
      '비밀번호를 한 번 더 입력해 주세요.',
    );
  });
});

describe('emailLoginFormSchema', () => {
  it('does not check the password length on login', () => {
    expect(emailLoginFormSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(emailLoginFormSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
