import {
  adminReportListResponseSchema,
  chatPartnerSchema,
  notificationSettingSchema,
  parcelListResponseSchema,
  parcelZoneAssignResponseSchema,
  parcelZoneGroupResponseSchema,
  reportSchema,
  zoneSchema,
} from '@taekbae/types';

const parcel = {
  id: 1,
  deliveryCompany: 'CJ대한통운',
  invoiceNumber: '604122378890',
  alias: '겨울 패딩',
  ownerName: '홍길동',
  zone: 'A',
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
    const { ownerName: _o, zone: _z, arrivedAt: _a, claimedAt: _c, ...required } = parcel;
    expect(parcelListResponseSchema.safeParse({ parcels: [required] }).success).toBe(true);
  });

  it('화면이 쓰지 않는 필드는 새 값·null 이어도 파싱한다', () => {
    const value = { ...parcel, status: 'LOST', zone: 'Z', unclaimedDays: null, createdAt: null };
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

describe('zoneSchema', () => {
  it('A~F 만 통과시킨다', () => {
    expect(zoneSchema.safeParse('A').success).toBe(true);
    expect(zoneSchema.safeParse('F').success).toBe(true);
    expect(zoneSchema.safeParse('G').success).toBe(false);
  });
});

describe('parcelZoneGroupResponseSchema', () => {
  const zoneParcel = {
    id: 1,
    invoiceNumber: '604122378890',
    alias: '겨울 패딩',
    ownerName: '홍길동',
    arrivedAt: '2026-07-07T09:48:00.123',
    unclaimedDays: 2,
  };

  it('구역 묶음과 미배정(null) 묶음을 파싱한다', () => {
    const value = {
      zones: [
        { zone: 'A', count: 1, parcels: [zoneParcel] },
        { zone: null, count: 1, parcels: [{ ...zoneParcel, id: 2, arrivedAt: null }] },
      ],
    };
    expect(parcelZoneGroupResponseSchema.parse(value)).toEqual(value);
  });

  it.each([
    ['zone 누락', { count: 0, parcels: [] }],
    ['count 문자열', { zone: 'A', count: '1', parcels: [] }],
    ['ownerName null', { zone: 'A', count: 1, parcels: [{ ...zoneParcel, ownerName: null }] }],
  ])('%s 이면 실패한다', (_case, group) => {
    expect(parcelZoneGroupResponseSchema.safeParse({ zones: [group] }).success).toBe(false);
  });
});

describe('parcelZoneAssignResponseSchema', () => {
  it('구역 배정 결과를 파싱한다 (도착 전이면 arrivedAt null)', () => {
    const value = {
      id: 7,
      invoiceNumber: '604122378890',
      zone: 'B',
      status: 'PENDING',
      arrivedAt: null,
    };
    expect(parcelZoneAssignResponseSchema.parse(value)).toEqual(value);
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
