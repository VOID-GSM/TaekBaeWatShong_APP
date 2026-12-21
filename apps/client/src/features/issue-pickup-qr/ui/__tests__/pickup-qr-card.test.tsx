import { fireEvent, render, screen } from '@testing-library/react-native';

import { PickupQrCard } from '../pickup-qr-card';

const QR = 'data:image/png;base64,AAAA';

describe('PickupQrCard', () => {
  it('QR 카드를 누르면 크게 보기 화면을 열고, 닫기를 누르면 닫는다', async () => {
    await render(<PickupQrCard name="홍길동" qrImageUrl={QR} />);
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: '홍길동님의 택배 수령 QR 코드' }));
    expect(screen.getByRole('button', { name: '닫기' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  });

  it('크게 보기 화면은 아무 곳이나 눌러도 닫힌다', async () => {
    await render(<PickupQrCard name="홍길동" qrImageUrl={QR} />);
    await fireEvent.press(screen.getByRole('button', { name: '홍길동님의 택배 수령 QR 코드' }));

    await fireEvent.press(screen.getByTestId('pickup-qr-zoom-backdrop'));
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  });

  it('QR 은 문구·버튼을 뺀 남은 자리의 짧은 변에 맞춘다 (가로 화면에서 잘리지 않게)', async () => {
    await render(<PickupQrCard name="홍길동" qrImageUrl={QR} />);
    await fireEvent.press(screen.getByRole('button', { name: '홍길동님의 택배 수령 QR 코드' }));

    await fireEvent(screen.getByTestId('pickup-qr-zoom-area'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 700, height: 180 } },
    });

    expect(screen.getByTestId('pickup-qr-zoom-image')).toHaveStyle({ width: 180, height: 180 });
  });
});
