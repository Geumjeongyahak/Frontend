import type { Dispatch, SetStateAction } from "react";
import type { ClassroomType } from "@fsd/entities/organization/classroom";
import { Label, TextInput, TextArea } from "@fsd/shared/ui/admin-controls";
import { formatPhoneNumber } from "@fsd/shared/lib";
import type { ClassroomFormState, StudentCreateFormState } from "../model/formTypes";
import { ClassroomSelect } from "./AdminClassroomsSection.styles";

type ClassroomFieldsProps = {
  form: ClassroomFormState;
  disabled: boolean;
  setClassroomForm: Dispatch<SetStateAction<ClassroomFormState>>;
};

export function ClassroomFields({ form, disabled, setClassroomForm }: ClassroomFieldsProps) {
  return (
    <>
      <Label>
        이름
        <TextInput
          value={form.name}
          disabled={disabled}
          onChange={(event) =>
            setClassroomForm((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
      </Label>
      <Label>
        유형
        <ClassroomSelect
          value={form.type}
          disabled={disabled}
          onChange={(event) =>
            setClassroomForm((current) => ({
              ...current,
              type: event.target.value as ClassroomType,
            }))
          }
        >
          <option value="WEEKDAY">평일</option>
          <option value="WEEKEND">주말</option>
        </ClassroomSelect>
      </Label>
      <Label>
        설명
        <TextInput
          value={form.description}
          disabled={disabled}
          onChange={(event) =>
            setClassroomForm((current) => ({ ...current, description: event.target.value }))
          }
        />
      </Label>
    </>
  );
}

type StudentCreateFieldsProps = {
  form: StudentCreateFormState;
  disabled: boolean;
  setStudentCreateForm: Dispatch<SetStateAction<StudentCreateFormState>>;
};

export function StudentCreateFields({
  form,
  disabled,
  setStudentCreateForm,
}: StudentCreateFieldsProps) {
  return (
    <>
      <Label>
        이름
        <TextInput
          autoFocus
          value={form.name}
          disabled={disabled}
          onChange={(event) =>
            setStudentCreateForm((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
      </Label>
      <Label>
        연락처
        <TextInput
          value={form.phoneNumber}
          disabled={disabled}
          placeholder="010-0000-0000"
          onChange={(event) =>
            setStudentCreateForm((current) => ({
              ...current,
              phoneNumber: formatPhoneNumber(event.target.value),
            }))
          }
        />
      </Label>
      <Label>
        비고
        <TextArea
          value={form.description}
          disabled={disabled}
          onChange={(event) =>
            setStudentCreateForm((current) => ({
              ...current,
              description: event.target.value,
            }))
          }
        />
      </Label>
    </>
  );
}
