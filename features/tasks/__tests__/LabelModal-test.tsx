import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import LabelModal from '@/features/tasks/components/form/LabelModal';
import { PALETTE_COLORS } from '@/shared/constants/palette';
import { strings } from '@/shared/lib/strings';
import type { Category, Tag } from '@/types';

jest.mock('@/shared/providers/ThemeContext', () => {
  const { lightColors } = jest.requireActual<typeof import('@/shared/constants/theme')>(
    '@/shared/constants/theme'
  );
  return { useTheme: () => ({ colors: lightColors, isDark: false }) };
});

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const Icon = () => <View />;
  return new Proxy({}, { get: () => Icon });
});

// Renders the title so the test can check it.
jest.mock('@/shared/ui/SheetFrame', () => {
  const { Text, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: ({
      visible,
      title,
      children,
    }: {
      visible: boolean;
      title: string;
      children: React.ReactNode;
    }) =>
      visible ? (
        <View>
          <Text>{title}</Text>
          {children}
        </View>
      ) : null,
  };
});

const category: Category = { id: 3, name: 'Home', color: PALETTE_COLORS[2], icon: 'Home' };
const tag: Tag = { id: 7, name: 'urgent', color: PALETTE_COLORS[1] };

describe('LabelModal', () => {
  it('starts empty with the "add" title when there is no item', async () => {
    await render(<LabelModal kind="category" visible onClose={jest.fn()} onSave={jest.fn()} />);

    expect(screen.getByText('Add Category')).toBeTruthy();
    expect(screen.getByPlaceholderText(strings.label.categoryPlaceholder).props.value).toBe('');
  });

  it('prefills an edited category and saves the changed name with its color and icon', async () => {
    const onSave = jest.fn();
    const onClose = jest.fn();
    await render(
      <LabelModal kind="category" item={category} visible onClose={onClose} onSave={onSave} />
    );

    expect(screen.getByText('Edit Category')).toBeTruthy();
    const input = screen.getByPlaceholderText(strings.label.categoryPlaceholder);
    expect(input.props.value).toBe('Home');

    await fireEvent.changeText(input, 'House');
    await fireEvent.press(screen.getByText(strings.common.save));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith('House', PALETTE_COLORS[2], 'Home'));
    expect(onClose).toHaveBeenCalled();
  });

  it('prefills an edited tag and saves it with its color', async () => {
    const onSave = jest.fn();
    await render(<LabelModal kind="tag" item={tag} visible onClose={jest.fn()} onSave={onSave} />);

    expect(screen.getByText('Edit Tag')).toBeTruthy();
    await fireEvent.press(screen.getByText(strings.common.save));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith('urgent', PALETTE_COLORS[1]));
  });
});
