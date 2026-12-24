/**
 * 등록 화면에서 고를 수 있는 택배사. 값은 백엔드 `deliveryCompany` 로 그대로 보내며,
 * 백엔드(`KnownDeliveryCompany`)가 이름으로 택배사를 인식한다. 서버가 인식하는 택배사가 늘면 여기도 함께 늘린다.
 */
const COURIER_CARRIERS = ['CJ대한통운', '한진', '롯데', '우체국', '로젠'] as const;

/** 편의점 택배. 서버의 대표 이름(`GS25편의점`, `CU편의점`)을 그대로 보낸다. */
const CONVENIENCE_STORE_CARRIERS = ['GS25편의점', 'CU편의점'] as const;

export const PARCEL_CARRIERS = [...COURIER_CARRIERS, ...CONVENIENCE_STORE_CARRIERS] as const;

export type ParcelCarrier = (typeof PARCEL_CARRIERS)[number];

/** 등록 화면에서 줄을 나눠 보여 줄 묶음. 택배사와 편의점 택배를 한 줄에 섞지 않는다. */
export const PARCEL_CARRIER_GROUPS: readonly (readonly ParcelCarrier[])[] = [
  COURIER_CARRIERS,
  CONVENIENCE_STORE_CARRIERS,
];
