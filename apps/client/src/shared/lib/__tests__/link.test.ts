import { Linking } from 'react-native';

import { openLink } from '../link';

describe('openLink', () => {
  afterEach(() => jest.restoreAllMocks());

  it('주소를 열면 true', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

    await expect(openLink('https://example.com/')).resolves.toBe(true);
    expect(openURL).toHaveBeenCalledWith('https://example.com/');
  });

  it('열지 못하면 던지지 않고 false', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));

    await expect(openLink('https://example.com/')).resolves.toBe(false);
  });
});
