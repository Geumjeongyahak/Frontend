import type { Dispatch, SetStateAction } from "react";
import { Label, TextInput } from "@fsd/shared/ui/admin-controls";
import type { DepartmentFormState } from "../model/departmentSectionDisplay";
import {} from "./AdminDepartmentsSection.styles";

type DepartmentFieldsProps = {
  form: DepartmentFormState;
  disabled: boolean;
  setDepartmentForm: Dispatch<SetStateAction<DepartmentFormState>>;
};

export function DepartmentFields({ form, disabled, setDepartmentForm }: DepartmentFieldsProps) {
  return (
    <>
      <Label>
        이름
        <TextInput
          value={form.name}
          disabled={disabled}
          onChange={(event) =>
            setDepartmentForm((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
      </Label>
      <Label>
        설명
        <TextInput
          value={form.description}
          disabled={disabled}
          onChange={(event) =>
            setDepartmentForm((current) => ({ ...current, description: event.target.value }))
          }
          required
        />
      </Label>
    </>
  );
}
