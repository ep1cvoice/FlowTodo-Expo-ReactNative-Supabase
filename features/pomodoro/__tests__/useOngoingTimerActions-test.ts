import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  subscribeOngoingTimerActions,
  takeOngoingTimerActions,
} from '@/features/pomodoro/lib/ongoingTimer';
import { useOngoingTimerActions } from '@/features/pomodoro/lib/useOngoingTimerActions';

jest.mock('@/features/pomodoro/lib/ongoingTimer', () => ({
  subscribeOngoingTimerActions: jest.fn(() => () => {}),
  takeOngoingTimerActions: jest.fn(),
}));
const mockActions = {
  pausePomo: jest.fn().mockResolvedValue(undefined),
  resumePomo: jest.fn().mockResolvedValue(undefined),
  endPomo: jest.fn().mockResolvedValue(undefined),
};
let mockLoading = false;
jest.mock('@/features/pomodoro/PomodoroContext', () => ({
  usePomodoroState: () => ({ activePomo: { id: 1, taskId: 7 }, loading: mockLoading }),
  usePomodoroActions: () => mockActions,
}));
jest.mock('@/features/tasks/TasksContext', () => ({
  useTasksState: () => ({ activeTasks: [{ id: 7, title: 'Write report' }], loading: false }),
}));

const take = takeOngoingTimerActions as jest.Mock;
const subscribe = subscribeOngoingTimerActions as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockLoading = false;
  take.mockResolvedValue([]);
});

it('applies taps made while the app was away, with their time', async () => {
  take.mockResolvedValueOnce([
    { action: 'pause', sessionId: 1, at: 10 },
    { action: 'resume', sessionId: 1, at: 20 },
    { action: 'stop', sessionId: 1, at: 30 },
  ]);
  await renderHook(() => useOngoingTimerActions());
  await waitFor(() => expect(mockActions.endPomo).toHaveBeenCalledWith('Write report', 30));
  expect(mockActions.pausePomo).toHaveBeenCalledWith(10);
  expect(mockActions.resumePomo).toHaveBeenCalledWith(20);
});

it('applies a tap made while the app is running', async () => {
  await renderHook(() => useOngoingTimerActions());
  take.mockResolvedValueOnce([{ action: 'pause', sessionId: 1, at: 10 }]);
  await act(async () => subscribe.mock.calls[0][0]());
  expect(mockActions.pausePomo).toHaveBeenCalledWith(10);
});

it('ignores taps for another session', async () => {
  take.mockResolvedValueOnce([{ action: 'stop', sessionId: 99, at: 10 }]);
  await renderHook(() => useOngoingTimerActions());
  await waitFor(() => expect(take).toHaveBeenCalled());
  expect(mockActions.endPomo).not.toHaveBeenCalled();
});

it('keeps the taps until the session is loaded', async () => {
  mockLoading = true;
  await renderHook(() => useOngoingTimerActions());
  expect(take).not.toHaveBeenCalled();
});
