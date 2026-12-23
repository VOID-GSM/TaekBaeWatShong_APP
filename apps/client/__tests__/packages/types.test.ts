import {
  adminReportListResponseSchema,
  chatPartnerSchema,
  notificationSettingSchema,
  parcelListResponseSchema,
  reportSchema,
} from '@taekbae/types';

const parcel = {
  id: 1,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  ownerName: '홍길동',
  status: 'ARRIVED',
  arrivedAt: '2026-07-06T15:30:00.123456',
  claimedAt: null,
  unclaimedDays: 2,
  createdAt: '2026-07-05T09:00:00',
};

describe('parcelListResponseSchema', () => {
  it('서버 응답을 파싱한다 (소수 초, null 필드 포함)', () => {
    expect(parcelListResponseSchema.parse({ parcels: [parcel] }).parcels[0]).toEqual(parcel);
  });

  it('선택 필드가 빠져 있어도 파싱한다', () => {
    const { ownerName: _o, arrivedAt: _a, claimedAt: _c, ...required } = parcel;
    expect(parcelListResponseSchema.safeParse({ parcels: [required] }).success).toBe(true);
  });

  it('서버가 아직 보내는 보관 구역(zone)은 쓰지 않아 버린다', () => {
    const [parsed] = parcelListResponseSchema.parse({
      parcels: [{ ...parcel, zone: 'A' }],
    }).parcels;
    expect(parsed).toEqual(parcel);
  });

  it('화면이 쓰지 않는 필드는 새 값·null 이어도 파싱한다', () => {
    const value = { ...parcel, status: 'LOST', unclaimedDays: null, createdAt: null };
    expect(parcelListResponseSchema.safeParse({ parcels: [value] }).success).toBe(true);
  });

  it.each([
    ['id', { ...parcel, id: '1' }],
    ['invoiceNumber', { ...parcel, invoiceNumber: null }],
    ['alias', { ...parcel, alias: undefined }],
  ])('화면이 쓰는 %s 가 스펙과 다르면 실패한다', (_field, value) => {
    expect(parcelListResponseSchema.safeParse({ parcels: [value] }).success).toBe(false);
  });
});

describe('reportSchema', () => {
  const report = {
    id: 3,
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    lostEstimatedAt: '2026-07-06T15:30:00',
    content: '현관 앞에 없어요',
    progress: 'RECEIVED',
    createdAt: '2026-07-06T16:00:00.5',
  };

  it('ReportCreateResponse 를 파싱한다', () => {
    expect(reportSchema.parse(report)).toEqual(report);
  });

  it('progress 가 스펙과 다르면 실패한다', () => {
    expect(reportSchema.safeParse({ ...report, progress: 'CLOSED' }).success).toBe(false);
  });
});

describe('adminReportListResponseSchema', () => {
  const report = {
    id: 1,
    reporterName: '김민준',
    alias: '겨울 패딩',
    invoiceNumber: '604122378890',
    lostEstimatedAt: '2026-07-06T15:30:00',
    progress: 'RECEIVED',
    createdAt: '2026-07-06T16:00:00',
  };

  it('모르는 진행 상태나 다른 형식의 시각이 섞여도 목록 전체를 파싱한다', () => {
    const odd = {
      ...report,
      id: 2,
      progress: 'REJECTED',
      lostEstimatedAt: '2026-07-06T15:30:00+09:00',
    };

    expect(adminReportListResponseSchema.parse({ reports: [report, odd] }).reports).toHaveLength(2);
  });
});

describe('chatPartnerSchema', () => {
  const partner = { id: 4, name: '탈퇴한 사용자', role: 'ADMIN', studentNumber: null };

  it('withdrawn 을 그대로 읽는다', () => {
    expect(chatPartnerSchema.parse({ ...partner, withdrawn: true }).withdrawn).toBe(true);
  });

  it('withdrawn 이 없는 구버전 응답은 false 로 본다', () => {
    expect(chatPartnerSchema.parse(partner).withdrawn).toBe(false);
  });

  it('withdrawn 이 boolean 이 아니면 실패한다', () => {
    expect(chatPartnerSchema.safeParse({ ...partner, withdrawn: 'Y' }).success).toBe(false);
  });
});

describe('notificationSettingSchema', () => {
  it('pushEnabled 를 읽는다', () => {
    expect(notificationSettingSchema.parse({ pushEnabled: false })).toEqual({ pushEnabled: false });
  });

  it('pushEnabled 가 없으면 실패한다', () => {
    expect(notificationSettingSchema.safeParse({}).success).toBe(false);
  });
});
