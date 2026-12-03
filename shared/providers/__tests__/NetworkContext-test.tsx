import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { isKnownOffline, setKnownOnline } from '@/shared/lib/connectivity';
import { logger } from '@/shared/lib/logger';
import { NetworkProvider, useNetwork, useOnReconnect } from '@/shared/providers/NetworkContext';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn(), addEventListener: jest.fn() },
}));
jest.mock('@/shared/lib/logger', () => ({
  logger: { warn: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

const state = (online: boolean) =>
  ({ isConnected: online, isInternetReachable: online }) as NetInfoState;

let emit: (next: NetInfoState) => void = () => {};
const goOffline = () => act(async () => emit(state(false)));
const goOnline = () => act(async () => emit(state(true)));

const wrapper = ({ children }: { children: ReactNode }) => (
  <NetworkProvider>{children}</NetworkProvider>
);

async function renderWithProvider<T>(hook: () => T) {
  const rendered = await renderHook(hook, { wrapper });
  // Let the initial NetInfo.fetch settle before emitting changes.
  await act(async () => {});
  return rendered;
}

beforeEach(() => {
  setKnownOnline(true);
  (NetInfo.fetch as jest.Mock).mockResolvedValue(state(true));
  (NetInfo.addEventListener as jest.Mock).mockImplementation(
    (listener: (next: NetInfoState) => void) => {
      emit = listener;
      return () => {};
    }
  );
});

it('follows NetInfo and shares the state with non-React code (the sync engine)', async () => {
  const { result } = await renderWithProvider(() => useNetwork());
  expect(result.current.isOnline).toBe(true);

  await goOffline();
  expect(result.current.isOnline).toBe(false);
  expect(isKnownOffline()).toBe(true);

  await goOnline();
  expect(result.current.isOnline).toBe(true);
  expect(isKnownOffline()).toBe(false);
});

it('starts offline when the device has no connection at launch', async () => {
  (NetInfo.fetch as jest.Mock).mockResolvedValue(state(false));
  const { result } = await renderWithProvider(() => useNetwork());
  expect(result.current.isOnline).toBe(false);
  expect(isKnownOffline()).toBe(true);
});

it('stays online and logs when NetInfo cannot be read at launch', async () => {
  (NetInfo.fetch as jest.Mock).mockRejectedValue(new Error('NetInfo unavailable'));
  const { result } = await renderWithProvider(() => useNetwork());
  expect(result.current.isOnline).toBe(true);
  expect(isKnownOffline()).toBe(false);
  expect(logger.warn).toHaveBeenCalledWith(expect.any(String), 'NetInfo unavailable');

  // Changes still come through the listener.
  await goOffline();
  expect(result.current.isOnline).toBe(false);
});

it('calls the reconnect callback once each time the connection returns, never on start', async () => {
  const onReconnect = jest.fn();
  await renderWithProvider(() => useOnReconnect(onReconnect));
  expect(onReconnect).not.toHaveBeenCalled();

  await goOffline();
  await goOffline();
  expect(onReconnect).not.toHaveBeenCalled();

  await goOnline();
  await goOnline();
  expect(onReconnect).toHaveBeenCalledTimes(1);

  await goOffline();
  await goOnline();
  expect(onReconnect).toHaveBeenCalledTimes(2);
});
