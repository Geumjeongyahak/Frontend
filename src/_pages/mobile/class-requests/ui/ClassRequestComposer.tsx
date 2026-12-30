import { useRef, type Dispatch, type SetStateAction, type FormEventHandler } from "react";
import dayjs from "dayjs";
import { IconCalendarMonth } from "@tabler/icons-react";
import { openDatePicker } from "@fsd/shared/lib";
import {
  ComposerPanel,
  PanelTitle,
  Form,
  FieldGroup,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
  ReadOnlyInput,
  DateFieldRow,
  DateDisplayInput,
  HiddenNativeDateInput,
  DatePickerButton,
  TwoColumn,
  PrimaryButton,
} from "./classRequests.styles";

function formatIsoDateToShort(value?: string) {
  if (!value) {
    return "";
  }

  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YY.MM.DD") : "";
}

type ExchangeForm = {
  title: string;
  className: string;
  lessonDate: string;
  expiresOn: string;
  content: string;
};
type AbsenceForm = { title: string; className: string; lessonDate: string; reason: string };
type Props = {
  activeTab: "exchange" | "absence";
  assignmentClassNames: string[];
  exchangeForm: ExchangeForm;
  setExchangeForm: Dispatch<SetStateAction<ExchangeForm>>;
  absenceForm: AbsenceForm;
  setAbsenceForm: Dispatch<SetStateAction<AbsenceForm>>;
  resolvedExchangeClassName: string;
  resolvedAbsenceClassName: string;
  handleExchangeLessonDateChange: (value: string) => void;
  submitExchange: FormEventHandler<HTMLFormElement>;
  submitAbsence: FormEventHandler<HTMLFormElement>;
  canSubmitExchange: boolean;
  canSubmitAbsence: boolean;
  exchangePending: boolean;
  absencePending: boolean;
};
export function ClassRequestComposer({
  activeTab,
  assignmentClassNames,
  exchangeForm,
  setExchangeForm,
  absenceForm,
  setAbsenceForm,
  resolvedExchangeClassName,
  resolvedAbsenceClassName,
  handleExchangeLessonDateChange,
  submitExchange,
  submitAbsence,
  canSubmitExchange,
  canSubmitAbsence,
  exchangePending,
  absencePending,
}: Props) {
  const exchangeLessonDateInputRef = useRef<HTMLInputElement>(null);
  const exchangeExpireDateInputRef = useRef<HTMLInputElement>(null);
  const absenceLessonDateInputRef = useRef<HTMLInputElement>(null);
  return (
    <ComposerPanel>
      <PanelTitle>{activeTab === "exchange" ? "새 교환 신청서" : "새 결강 신청서"}</PanelTitle>

      {activeTab === "exchange" ? (
        <Form onSubmit={submitExchange}>
          <FieldGroup>
            <FieldLabel htmlFor="mobile-exchange-title">제목</FieldLabel>
            <TextInput
              id="mobile-exchange-title"
              placeholder="예: 7월 둘째 주 수업 교환 요청"
              value={exchangeForm.title}
              onChange={(event) =>
                setExchangeForm((current) => ({ ...current, title: event.target.value }))
              }
            />
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-exchange-class">반 이름</FieldLabel>
            {assignmentClassNames.length > 1 ? (
              <Select
                id="mobile-exchange-class"
                value={exchangeForm.className || assignmentClassNames[0] || ""}
                onChange={(event) =>
                  setExchangeForm((current) => ({
                    ...current,
                    className: event.target.value,
                  }))
                }
              >
                {assignmentClassNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            ) : (
              <ReadOnlyInput
                id="mobile-exchange-class"
                value={resolvedExchangeClassName}
                readOnly
              />
            )}
          </FieldGroup>

          <TwoColumn>
            <FieldGroup>
              <FieldLabel htmlFor="mobile-exchange-lesson-date">수업 일자</FieldLabel>
              <DateFieldRow>
                <DateDisplayInput
                  id="mobile-exchange-lesson-date"
                  type="text"
                  inputMode="none"
                  placeholder="선택해 주세요"
                  value={formatIsoDateToShort(exchangeForm.lessonDate)}
                  readOnly
                  onClick={() => openDatePicker(exchangeLessonDateInputRef.current)}
                />
                <HiddenNativeDateInput
                  ref={exchangeLessonDateInputRef}
                  type="date"
                  value={exchangeForm.lessonDate}
                  onChange={(event) => handleExchangeLessonDateChange(event.target.value)}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <DatePickerButton
                  type="button"
                  aria-label="수업 일자 달력 열기"
                  onClick={() => openDatePicker(exchangeLessonDateInputRef.current)}
                >
                  <IconCalendarMonth size={18} stroke={2} />
                </DatePickerButton>
              </DateFieldRow>
            </FieldGroup>

            <FieldGroup>
              <FieldLabel htmlFor="mobile-exchange-expire-date">만료일</FieldLabel>
              <DateFieldRow>
                <DateDisplayInput
                  id="mobile-exchange-expire-date"
                  type="text"
                  inputMode="none"
                  placeholder="선택해 주세요"
                  value={formatIsoDateToShort(exchangeForm.expiresOn)}
                  readOnly
                  onClick={() => openDatePicker(exchangeExpireDateInputRef.current)}
                />
                <HiddenNativeDateInput
                  ref={exchangeExpireDateInputRef}
                  type="date"
                  value={exchangeForm.expiresOn}
                  max={exchangeForm.lessonDate ? exchangeForm.lessonDate : undefined}
                  onChange={(event) =>
                    setExchangeForm((current) => ({
                      ...current,
                      expiresOn: event.target.value,
                    }))
                  }
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <DatePickerButton
                  type="button"
                  aria-label="만료일 달력 열기"
                  onClick={() => openDatePicker(exchangeExpireDateInputRef.current)}
                >
                  <IconCalendarMonth size={18} stroke={2} />
                </DatePickerButton>
              </DateFieldRow>
            </FieldGroup>
          </TwoColumn>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-exchange-content">교환 사유</FieldLabel>
            <TextArea
              id="mobile-exchange-content"
              placeholder="교환 신청 사유와 필요한 전달 사항을 적어 주세요."
              value={exchangeForm.content}
              onChange={(event) =>
                setExchangeForm((current) => ({ ...current, content: event.target.value }))
              }
            />
          </FieldGroup>

          <PrimaryButton type="submit" disabled={!canSubmitExchange}>
            {exchangePending ? "제출 중..." : "교환 신청서 제출"}
          </PrimaryButton>
        </Form>
      ) : (
        <Form onSubmit={submitAbsence}>
          <FieldGroup>
            <FieldLabel htmlFor="mobile-absence-title">제목</FieldLabel>
            <TextInput
              id="mobile-absence-title"
              placeholder="예: 개인 일정으로 인한 결강 신청"
              value={absenceForm.title}
              onChange={(event) =>
                setAbsenceForm((current) => ({ ...current, title: event.target.value }))
              }
            />
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-absence-class">반 이름</FieldLabel>
            {assignmentClassNames.length > 1 ? (
              <Select
                id="mobile-absence-class"
                value={absenceForm.className || assignmentClassNames[0] || ""}
                onChange={(event) =>
                  setAbsenceForm((current) => ({
                    ...current,
                    className: event.target.value,
                  }))
                }
              >
                {assignmentClassNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            ) : (
              <ReadOnlyInput id="mobile-absence-class" value={resolvedAbsenceClassName} readOnly />
            )}
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-absence-lesson-date">수업 일자</FieldLabel>
            <DateFieldRow>
              <DateDisplayInput
                id="mobile-absence-lesson-date"
                type="text"
                inputMode="none"
                placeholder="선택해 주세요"
                value={formatIsoDateToShort(absenceForm.lessonDate)}
                readOnly
                onClick={() => openDatePicker(absenceLessonDateInputRef.current)}
              />
              <HiddenNativeDateInput
                ref={absenceLessonDateInputRef}
                type="date"
                value={absenceForm.lessonDate}
                onChange={(event) =>
                  setAbsenceForm((current) => ({
                    ...current,
                    lessonDate: event.target.value,
                  }))
                }
                aria-hidden="true"
                tabIndex={-1}
              />
              <DatePickerButton
                type="button"
                aria-label="수업 일자 달력 열기"
                onClick={() => openDatePicker(absenceLessonDateInputRef.current)}
              >
                <IconCalendarMonth size={18} stroke={2} />
              </DatePickerButton>
            </DateFieldRow>
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-absence-reason">결강 사유</FieldLabel>
            <TextArea
              id="mobile-absence-reason"
              placeholder="결강이 필요한 이유를 적어 주세요."
              value={absenceForm.reason}
              onChange={(event) =>
                setAbsenceForm((current) => ({ ...current, reason: event.target.value }))
              }
            />
          </FieldGroup>

          <PrimaryButton type="submit" disabled={!canSubmitAbsence}>
            {absencePending ? "제출 중..." : "결강 신청서 제출"}
          </PrimaryButton>
        </Form>
      )}
    </ComposerPanel>
  );
}
