import { strings } from '@/shared/lib/strings';
import { useMemo, useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, type TextInputInstance } from 'react-native';
import { Check } from 'lucide-react-native';
import type { Category, CategoryIcon, Tag } from '@/types';
import { CATEGORY_ICON_MAP, CATEGORY_ICONS } from '@/shared/constants/categoryIcons';
import { PALETTE_COLORS } from '@/shared/constants/palette';
import { createLabelModalStyles } from '@/features/tasks/components/form/labelModalStyles';
import SheetFrame from '@/shared/ui/SheetFrame';
import { useTheme } from '@/shared/providers/ThemeContext';
import { useAutoFocus } from '@/shared/lib/useAutoFocus';
import { logger } from '@/shared/lib/logger';

type BaseProps = {
  visible: boolean;
  onClose: () => void;
};

export type LabelModalProps =
  | (BaseProps & {
      kind: 'category';
      item?: Category | null;
      onSave: (name: string, color: string, icon: CategoryIcon) => void | Promise<void>;
    })
  | (BaseProps & {
      kind: 'tag';
      item?: Tag | null;
      onSave: (name: string, color: string) => void | Promise<void>;
    });

interface KindConfig {
  addTitle: string;
  editTitle: string;
  placeholder: string;
  maxLength: number;
  defaultColor: string;
  hasIcon: boolean;
  autoCapitalize?: 'none';
  validate: (value: string) => string;
}

const CONFIG: Record<LabelModalProps['kind'], KindConfig> = {
  category: {
    addTitle: strings.label.addCategoryTitle,
    editTitle: strings.label.editCategoryTitle,
    placeholder: strings.label.categoryPlaceholder,
    maxLength: 15,
    defaultColor: PALETTE_COLORS[0],
    hasIcon: true,
    validate: (value) => {
      if (!value.trim()) return strings.label.nameRequired;
      if (value.length > 15) return strings.label.categoryNameTooLong;
      if (!/^[\p{L}\p{N}\s\-]+$/u.test(value.trim())) {
        return strings.label.categoryNameChars;
      }
      return '';
    },
  },
  tag: {
    addTitle: strings.label.addTagTitle,
    editTitle: strings.label.editTagTitle,
    placeholder: strings.label.tagPlaceholder,
    maxLength: 30,
    defaultColor: '#64748b',
    hasIcon: false,
    autoCapitalize: 'none',
    validate: (value) => {
      if (!value.trim()) return strings.label.nameRequired;
      if (value.startsWith('#')) return strings.label.tagNameHash;
      if (/\s/.test(value)) return strings.label.tagNameSpaces;
      if (value.length > 30) return strings.label.tagNameTooLong;
      if (!/^[\p{L}\p{N}_\-]+$/u.test(value.trim())) {
        return strings.label.tagNameChars;
      }
      return '';
    },
  },
};

export default function LabelModal(props: LabelModalProps) {
  const { visible, onClose, kind } = props;
  const item = props.item ?? null;
  const cfg = CONFIG[kind];

  const { colors } = useTheme();
  const styles = useMemo(() => createLabelModalStyles(colors), [colors]);

  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(cfg.defaultColor);
  const [selectedIcon, setSelectedIcon] = useState<CategoryIcon>(CATEGORY_ICONS[0]);
  const [nameError, setNameError] = useState('');
  const nameRef = useRef<TextInputInstance>(null);
  useAutoFocus(nameRef, visible);

  // Load the edited item while rendering whenever the modal opens or the item/kind changes
  // (also when mounted open).
  const [prevInputs, setPrevInputs] = useState<{
    visible: boolean;
    item: typeof item;
    kind: typeof kind;
  } | null>(null);
  if (
    !prevInputs ||
    prevInputs.visible !== visible ||
    prevInputs.item !== item ||
    prevInputs.kind !== kind
  ) {
    setPrevInputs({ visible, item, kind });
    if (visible) {
      setName(item?.name ?? '');
      setSelectedColor(item?.color ?? cfg.defaultColor);
      if (kind === 'category') {
        setSelectedIcon(((item as Category | null)?.icon as CategoryIcon) || CATEGORY_ICONS[0]);
      }
      setNameError('');
    }
  }

  const handleSave = async () => {
    const error = cfg.validate(name);
    if (error) {
      setNameError(error);
      return;
    }
    try {
      if (props.kind === 'category') {
        await props.onSave(name.trim(), selectedColor, selectedIcon);
      } else {
        await props.onSave(name.trim(), selectedColor);
      }
      onClose();
    } catch (err) {
      logger.warn(`Failed to save ${kind}:`, err);
      setNameError(strings.label.saveFailed(kind));
    }
  };

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      title={item ? cfg.editTitle : cfg.addTitle}
      keyboardAvoiding
      cardStyle={styles.card}
    >
      <ScrollView
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inputGroup}>
          <Text style={styles.label}>{strings.common.name}</Text>
          <TextInput
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (nameError) setNameError(cfg.validate(value));
            }}
            placeholder={cfg.placeholder}
            placeholderTextColor={colors.textMuted}
            maxLength={cfg.maxLength}
            autoCapitalize={cfg.autoCapitalize}
            style={[styles.input, nameError ? styles.inputError : null]}
            ref={nameRef}
          />
          {!!nameError && <Text style={styles.inputErrorMsg}>{nameError}</Text>}
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>{strings.label.color}</Text>
          <View style={styles.colorGrid}>
            {PALETTE_COLORS.map((color) => {
              const selected = selectedColor === color;
              return (
                <Pressable
                  key={color}
                  onPress={() => setSelectedColor(color)}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    selected && styles.colorSelected,
                  ]}
                >
                  {selected ? <Check size={14} color="#fff" strokeWidth={3} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {cfg.hasIcon && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{strings.label.icon}</Text>
            <View style={styles.iconGrid}>
              {CATEGORY_ICONS.map((iconKey) => {
                const Icon = CATEGORY_ICON_MAP[iconKey];
                const selected = selectedIcon === iconKey;
                return (
                  <Pressable
                    key={iconKey}
                    onPress={() => setSelectedIcon(iconKey)}
                    style={[
                      styles.iconOption,
                      selected && {
                        borderColor: selectedColor,
                        backgroundColor: `${selectedColor}22`,
                      },
                    ]}
                  >
                    <Icon
                      size={20}
                      color={selected ? selectedColor : colors.textSecondary}
                      strokeWidth={2}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Pressable
            onPress={onClose}
            style={({ pressed, hovered }) => [
              styles.btn,
              styles.cancel,
              (hovered || pressed) && styles.cancelPressed,
            ]}
          >
            <Text style={styles.cancelText}>{strings.common.cancel}</Text>
          </Pressable>
          <Pressable
            onPress={handleSave}
            style={({ pressed, hovered }) => [
              styles.btn,
              styles.save,
              (hovered || pressed) && styles.savePressed,
            ]}
          >
            <Text style={styles.saveText}>{strings.common.save}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SheetFrame>
  );
}
