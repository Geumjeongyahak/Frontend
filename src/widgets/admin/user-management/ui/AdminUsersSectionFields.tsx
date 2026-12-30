import type { Dispatch, SetStateAction } from "react";
import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type { DepartmentListItemDto } from "@fsd/entities/organization/department";
import { Label, TextInput } from "@fsd/shared/ui/admin-controls";
import { openDatePicker, formatPhoneNumber } from "@fsd/shared/lib";
import type { UserFormState } from "../model/userFormTypes";
import { getClassroomLabelFromForm } from "../model/userSectionDisplay";
import { ReadOnlyField, FieldHint, UserSelect, PasswordInput } from "./AdminUsersSection.styles";

type UserFieldsProps = {
  form: UserFormState;
  departments: DepartmentListItemDto[];
  classrooms: ClassroomListItemDto[];
  disabled: boolean;
  includePassword?: boolean;
  isClassroomReadOnly?: boolean;
  showClassroomReadOnlyHint?: boolean;
  setUserForm: Dispatch<SetStateAction<UserFormState>>;
};

export function UserFields({
  form,
  departments,
  classrooms,
  disabled,
  includePassword = false,
  isClassroomReadOnly = false,
  showClassroomReadOnlyHint = false,
  setUserForm,
}: UserFieldsProps) {
  const passwordMatchState =
    form.confirmPassword.length === 0
      ? "idle"
      : form.password === form.confirmPassword
        ? "matched"
        : "mismatched";
  return (
    <>
      <Label>
        이름
        <TextInput
          value={form.name}
          disabled={disabled}
          onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))}
          required
        />
      </Label>
      <Label>
        이메일
        <TextInput
          type="email"
          value={form.email}
          disabled={disabled}
          onChange={(event) =>
            setUserForm((current) => ({ ...current, email: event.target.value }))
          }
          required
        />
      </Label>
      {includePassword ? (
        <>
          <Label>
            비밀번호
            <PasswordInput
              type="password"
              value={form.password}
              disabled={disabled}
              onChange={(event) =>
                setUserForm((current) => ({ ...current, password: event.target.value }))
              }
              required
              minLength={8}
              $matchState={passwordMatchState}
            />
          </Label>
          <Label>
            비밀번호 확인
            <PasswordInput
              type="password"
              value={form.confirmPassword}
              disabled={disabled}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  confirmPassword: event.target.value,
                }))
              }
              required
              minLength={8}
              $matchState={passwordMatchState}
            />
          </Label>
        </>
      ) : null}
      <Label>
        전화번호
        <TextInput
          value={form.phoneNumber}
          disabled={disabled}
          onChange={(event) =>
            setUserForm((current) => ({
              ...current,
              phoneNumber: formatPhoneNumber(event.target.value),
            }))
          }
        />
      </Label>
      <Label>
        생년월일
        <TextInput
          type="date"
          value={form.birthDate}
          disabled={disabled}
          required
          onClick={(event) => openDatePicker(event.currentTarget)}
          onChange={(event) =>
            setUserForm((current) => ({
              ...current,
              birthDate: event.target.value,
            }))
          }
        />
      </Label>
      <Label>
        역할
        <UserSelect
          value={form.role}
          disabled={disabled}
          onChange={(event) => {
            const role = event.target.value;

            setUserForm((current) => ({
              ...current,
              role,
              departmentId: role === "GUEST" ? "" : current.departmentId,
              classroomId: isClassroomReadOnly || role === "VOLUNTEER" ? current.classroomId : "",
            }));
          }}
        >
          <option value="ADMIN">ADMIN</option>
          <option value="MANAGER">MANAGER</option>
          <option value="VOLUNTEER">VOLUNTEER</option>
          <option value="GUEST">GUEST</option>
        </UserSelect>
      </Label>
      <Label>
        부서
        <UserSelect
          value={form.departmentId}
          disabled={disabled}
          onChange={(event) =>
            setUserForm((current) => ({
              ...current,
              departmentId: event.target.value,
              role: event.target.value && current.role === "GUEST" ? "VOLUNTEER" : current.role,
            }))
          }
        >
          <option value="">부서 없음</option>
          {departments
            .filter((department) => typeof department.id === "number")
            .map((department) => (
              <option key={department.id} value={String(department.id)}>
                {department.name ?? `부서 ${department.id}`}
              </option>
            ))}
        </UserSelect>
      </Label>
      <Label>
        분반
        {isClassroomReadOnly ? (
          <>
            <ReadOnlyField aria-readonly="true">
              {getClassroomLabelFromForm(form.classroomId, classrooms)}
            </ReadOnlyField>
            {showClassroomReadOnlyHint ? (
              <FieldHint>* 분반은 &quot;수업 관리&quot; 섹션에서 수정 가능합니다.</FieldHint>
            ) : null}
          </>
        ) : (
          <UserSelect
            value={form.classroomId}
            disabled={disabled}
            onChange={(event) =>
              setUserForm((current) => ({
                ...current,
                classroomId: event.target.value,
                role: event.target.value ? "VOLUNTEER" : current.role,
              }))
            }
          >
            <option value="">분반 없음</option>
            {classrooms
              .filter((classroom) => typeof classroom.id === "number")
              .map((classroom) => (
                <option key={classroom.id} value={String(classroom.id)}>
                  {classroom.name ?? `분반 ${classroom.id}`}
                </option>
              ))}
          </UserSelect>
        )}
      </Label>
    </>
  );
}
