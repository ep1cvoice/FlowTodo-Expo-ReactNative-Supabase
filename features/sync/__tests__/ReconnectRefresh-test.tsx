import { render } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import ReconnectRefresh from '@/features/sync/ReconnectRefresh';

const mockStore = { localFirst: true, requestSync: jest.fn() };
// A getter, because the (hoisted) import runs before `mockStore` is initialised.
jest.mock('@/features/tasks/lib/store', () => ({
  get taskStore() {
    return mockStore;
  },
}));
const mockRefetchTasks = jest.fn();
const mockRefetchPomodoro = jest.fn();
jest.mock('@/features/tasks/TasksContext', () => ({
  useTasksActions: () => ({ refetch: mockRefetchTasks }),
}));
jest.mock('@/features/pomodoro/PomodoroContext', () => ({
  usePomodoroActions: () => ({ refetch: mockRefetchPomodoro }),
}));
jest.mock('@/core/auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

let mockReconnect: () => void = () => {};
jest.mock('@/shared/providers/NetworkContext', () => ({
  useOnReconnect: (callback: () => void) => {
    mockReconnect = callback;
  },
}));

let mockAuthListener: (event: string) => void = () => {};
jest.mock('@/core/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: (event: string) => void) => {
        mockAuthListener = listener;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  },
}));

let appStateListener: (state: AppStateStatus) => void = () => {};

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.localFirst = true;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: () => {} } as never;
  });
});

afterEach(() => jest.useRealTimers());

it('syncs local changes when the connection returns', async () => {
  await render(<ReconnectRefresh />);
  mockReconnect();
  expect(mockStore.requestSync).toHaveBeenCalledWith('u1');
  expect(mockRefetchPomodoro).toHaveBeenCalled();
  expect(mockRefetchTasks).not.toHaveBeenCalled();
});

it('re-fetches the tasks instead when the store is online-only', async () => {
  mockStore.localFirst = false;
  await render(<ReconnectRefresh />);
  mockReconnect();
  expect(mockRefetchTasks).toHaveBeenCalled();
  expect(mockStore.requestSync).not.toHaveBeenCalled();
});

it('syncs when the app comes back to the foreground', async () => {
  await render(<ReconnectRefresh />);
  appStateListener('background');
  expect(mockStore.requestSync).not.toHaveBeenCalled();
  appStateListener('active');
  expect(mockStore.requestSync).toHaveBeenCalledWith('u1');
});

it('syncs once a session is created or refreshed, outside the auth callback', async () => {
  jest.useFakeTimers();
  await render(<ReconnectRefresh />);

  mockAuthListener('SIGNED_OUT');
  mockAuthListener('TOKEN_REFRESHED');
  // Deferred: calling supabase-js from inside its own callback can deadlock.
  expect(mockStore.requestSync).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(mockStore.requestSync).toHaveBeenCalledTimes(1);

  mockAuthListener('SIGNED_IN');
  jest.runOnlyPendingTimers();
  expect(mockStore.requestSync).toHaveBeenCalledTimes(2);
  expect(mockStore.requestSync).toHaveBeenCalledWith('u1');
});
