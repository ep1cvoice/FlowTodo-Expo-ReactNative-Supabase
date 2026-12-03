import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { logger } from '@/shared/lib/logger';
import { isOnlineNow, resolveOnline } from '@/shared/lib/netState';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock('@/shared/lib/logger', () => ({
  logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

const fetchState = NetInfo.fetch as jest.Mock;
const state = (isConnected: boolean | null, isInternetReachable: boolean | null) =>
  ({ isConnected, isInternetReachable }) as NetInfoState;

afterEach(() => jest.useRealTimers());

describe('resolveOnline', () => {
  it('is offline only when NetInfo says so', () => {
    expect(resolveOnline(state(false, null))).toBe(false);
    // Connected to Wi-Fi, but the internet is not reachable.
    expect(resolveOnline(state(true, false))).toBe(false);
    expect(resolveOnline(state(true, true))).toBe(true);
  });

  it('treats unknown connectivity as online, so nothing is blocked by a missing signal', () => {
    expect(resolveOnline(state(null, null))).toBe(true);
    // Reachability is still being checked.
    expect(resolveOnline(state(true, null))).toBe(true);
  });
});

describe('isOnlineNow', () => {
  it('reports offline from NetInfo', async () => {
    fetchState.mockResolvedValue(state(false, false));
    await expect(isOnlineNow()).resolves.toBe(false);
  });

  it('assumes online when NetInfo is slow or fails, so startup never waits on it', async () => {
    jest.useFakeTimers();
    fetchState.mockReturnValue(new Promise(() => {}));
    const slow = isOnlineNow(1500);
    await jest.advanceTimersByTimeAsync(1500);
    await expect(slow).resolves.toBe(true);

    fetchState.mockRejectedValue(new Error('NetInfo unavailable'));
    await expect(isOnlineNow()).resolves.toBe(true);
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), 'NetInfo unavailable');
  });
});
