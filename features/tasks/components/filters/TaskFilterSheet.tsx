import { strings } from '@/shared/lib/strings';
import { useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
} from 'react-native';
import type { Category, Tag } from '@/types';
import type { AppColors } from '@/shared/constants/theme';
import { useTheme } from '@/shared/providers/ThemeContext';
import SheetFrame from '@/shared/ui/SheetFrame';
import CategoryIconGlyph from '@/shared/ui/CategoryIconGlyph';
import { webInteractive } from '@/shared/lib/pressableWeb';

interface TaskFilterSheetProps {
  visible: boolean;
  categories: Category[];
  tags: Tag[];
  selectedCategoryIds: number[];
  selectedTagIds: number[];
  maxFilterSelections: number;
  onClearCategories: () => void;
  onToggleCategory: (id: number) => void;
  onClearTags: () => void;
  onToggleTag: (id: number) => void;
  onClear: () => void;
  onClose: () => void;
}

export default function TaskFilterSheet({
  visible,
  categories,
  tags,
  selectedCategoryIds,
  selectedTagIds,
  maxFilterSelections,
  onClearCategories,
  onToggleCategory,
  onClearTags,
  onToggleTag,
  onClear,
  onClose,
}: TaskFilterSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const allCategories = selectedCategoryIds.length === 0;
  const allTags = selectedTagIds.length === 0;
  const hasFilters = !allCategories || !allTags;
  const selectedCount = selectedCategoryIds.length + selectedTagIds.length;
  const atSharedLimit = selectedCount >= maxFilterSelections;

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      title={strings.tasks.filterTasks}
      compactHeader
      cardStyle={styles.card}
      headerRight={
        hasFilters ? (
          <Pressable onPress={onClear} hitSlop={8} style={styles.clearBtn}>
            <Text style={styles.clearText}>{strings.common.clear}</Text>
          </Pressable>
        ) : null
      }>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>{strings.common.categories}</Text>
                <Text style={styles.limitHint}>
                  {selectedCount}/{maxFilterSelections}
                </Text>
              </View>
              <View style={styles.chipWrap}>
                <Pressable
                  onPress={onClearCategories}
                  style={({ pressed, hovered }) => [
                    styles.chip,
                    allCategories && styles.chipSelectedNeutral,
                    hovered && !allCategories && styles.chipHovered,
                    pressed && styles.chipPressed,
                  ]}>
                  <Text
                    style={[styles.chipText, allCategories && styles.chipTextSelectedNeutral]}>
                    {strings.common.all}
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const selected = selectedCategoryIds.includes(cat.id);
                  const atLimit = !selected && atSharedLimit;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => onToggleCategory(cat.id)}
                      style={({ pressed, hovered }) => [
                        styles.chip,
                        { borderColor: cat.color },
                        selected && { backgroundColor: `${cat.color}22` },
                        atLimit && styles.chipDisabled,
                        hovered && !selected && !atLimit && styles.chipHovered,
                        pressed && styles.chipPressed,
                      ]}>
                      <CategoryIconGlyph
                        icon={cat.icon}
                        size={14}
                        strokeWidth={2.2}
                        color={cat.color}
                      />
                      <Text style={[styles.chipText, { color: cat.color }]}>{cat.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>{strings.common.tags}</Text>
              
              </View>
              {tags.length === 0 ? (
                <Text style={styles.emptyHint}>{strings.tasks.noTagsSettings}</Text>
              ) : (
                <View style={styles.chipWrap}>
                  <Pressable
                    onPress={onClearTags}
                    style={({ pressed, hovered }) => [
                      styles.chip,
                      allTags && styles.chipSelectedNeutral,
                      hovered && !allTags && styles.chipHovered,
                      pressed && styles.chipPressed,
                    ]}>
                    <Text style={[styles.chipText, allTags && styles.chipTextSelectedNeutral]}>
                      {strings.common.all}
                    </Text>
                  </Pressable>
                  {tags.map((tag) => {
                    const selected = selectedTagIds.includes(tag.id);
                    const atLimit = !selected && atSharedLimit;
                    return (
                      <Pressable
                        key={tag.id}
                        onPress={() => onToggleTag(tag.id)}
                        style={({ pressed, hovered }) => [
                          styles.chip,
                          { borderColor: tag.color },
                          selected && { backgroundColor: `${tag.color}22` },
                          atLimit && styles.chipDisabled,
                          hovered && !selected && !atLimit && styles.chipHovered,
                          pressed && styles.chipPressed,
                        ]}>
                        <Text style={[styles.chipText, { color: tag.color }]}>#{tag.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed, hovered }) => [
                styles.doneBtn,
                (hovered || pressed) && styles.doneBtnPressed,
              ]}>
              <Text style={styles.doneBtnText}>{strings.common.done}</Text>
            </Pressable>
          </View>
    </SheetFrame>
  );
}

function createStyles(colors: AppColors) {
  return StyleSheet.create({
    card: {
      maxHeight: '85%',
      overflow: 'hidden',
    },
    clearBtn: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 8,
      ...webInteractive,
    },
    clearText: {
      color: colors.primary,
      fontSize: 14,
      fontWeight: '600',
    },
    body: {
      padding: 16,
      gap: 18,
    },
    section: {
      gap: 10,
    },
    sectionLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    sectionLabel: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
    },
    limitHint: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '500',
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.borderColor,
      backgroundColor: colors.bgSurface,
      ...webInteractive,
    },
    chipDisabled: {
      opacity: 0.45,
    },
    chipSelectedNeutral: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipHovered: {
      backgroundColor: colors.todoHighlight,
    },
    chipPressed: {
      opacity: 0.85,
    },
    chipText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    chipTextSelectedNeutral: {
      color: '#fff',
    },
    emptyHint: {
      color: colors.textMuted,
      fontSize: 13,
    },
    footer: {
      padding: 16,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.borderColor,
    },
    doneBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.primary,
      ...webInteractive,
    },
    doneBtnPressed: {
      backgroundColor: colors.primaryHover,
    },
    doneBtnText: {
      color: '#fff',
      fontWeight: '600',
      fontSize: 15,
    },
  });
}
