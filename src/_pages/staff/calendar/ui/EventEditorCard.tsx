import { Button } from "@fsd/shared/ui";
import { EventFormValues, emojiOptions, isEventFormValid } from "../model/calendarEvents";
import {
  EditorCard,
  EditorEmojiRow,
  EditorEmojiButton,
  EditorEmoji,
  EditorHeaderRow,
  TimeRow,
  PeriodGrid,
  EditorField,
  EditorLabel,
  EditorInput,
  EditorTextarea,
  EmojiPickerWrap,
  EmojiPickerPanel,
  EmojiOption,
  EditorActions,
} from "./calendar.styles";
type EventEditorCardProps = {
  draft: EventFormValues;
  submitLabel: string;
  isSubmitting: boolean;
  onChange: (field: keyof EventFormValues, value: string) => void;
  onSubmit: () => void;
  onEmojiToggle: () => void;
  emojiPickerOpen: boolean;
  onEmojiSelect: (emoji: string) => void;
  onCancel?: () => void;
};

export function EventEditorCard({
  draft,
  submitLabel,
  isSubmitting,
  onChange,
  onSubmit,
  onEmojiToggle,
  emojiPickerOpen,
  onEmojiSelect,
  onCancel,
}: EventEditorCardProps) {
  return (
    <EditorCard>
      <EditorEmojiRow>
        <EditorEmojiButton type="button" onClick={onEmojiToggle} aria-label="이모지 선택">
          <EditorEmoji>{draft.emoji}</EditorEmoji>
        </EditorEmojiButton>
      </EditorEmojiRow>

      <EditorHeaderRow>
        <PeriodGrid>
          <EditorField>
            <EditorLabel>시작일</EditorLabel>
            <EditorInput
              type="date"
              value={draft.date}
              onChange={(event) => onChange("date", event.target.value)}
            />
          </EditorField>

          <EditorField>
            <EditorLabel>종료일</EditorLabel>
            <EditorInput
              type="date"
              value={draft.date}
              onChange={(event) => onChange("date", event.target.value)}
            />
          </EditorField>
        </PeriodGrid>

        <EmojiPickerWrap>
          {emojiPickerOpen ? (
            <EmojiPickerPanel>
              {emojiOptions.map((emoji) => (
                <EmojiOption
                  key={emoji}
                  type="button"
                  onClick={() => onEmojiSelect(emoji)}
                  aria-label={`${emoji} 선택`}
                >
                  {emoji}
                </EmojiOption>
              ))}
            </EmojiPickerPanel>
          ) : null}
        </EmojiPickerWrap>
      </EditorHeaderRow>

      <TimeRow>
        <EditorField>
          <EditorLabel>시작 시간</EditorLabel>
          <EditorInput
            type="time"
            value={draft.startTime}
            onChange={(event) => onChange("startTime", event.target.value)}
          />
        </EditorField>
        <EditorField>
          <EditorLabel>종료 시간</EditorLabel>
          <EditorInput
            type="time"
            value={draft.endTime}
            onChange={(event) => onChange("endTime", event.target.value)}
          />
        </EditorField>
      </TimeRow>

      <EditorField>
        <EditorLabel>제목</EditorLabel>
        <EditorInput
          type="text"
          value={draft.title}
          onChange={(event) => onChange("title", event.target.value)}
          placeholder="일정 제목을 입력하세요."
        />
      </EditorField>

      <EditorField>
        <EditorLabel>내용</EditorLabel>
        <EditorTextarea
          value={draft.description}
          onChange={(event) => onChange("description", event.target.value)}
          placeholder="일정 내용을 입력하세요."
        />
      </EditorField>

      <EditorActions>
        {onCancel ? (
          <Button type="button" $variant="neutral" onClick={onCancel} disabled={isSubmitting}>
            취소
          </Button>
        ) : null}
        <Button
          type="button"
          $variant="edit"
          onClick={onSubmit}
          disabled={!isEventFormValid(draft) || isSubmitting}
        >
          {submitLabel}
        </Button>
      </EditorActions>
    </EditorCard>
  );
}
