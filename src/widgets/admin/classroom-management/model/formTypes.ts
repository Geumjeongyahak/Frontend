import type { ClassroomType } from "@fsd/entities/organization/classroom";

export type ClassroomFormState = {
  name: string;
  type: ClassroomType;
  description: string;
};

export type StudentCreateFormState = {
  name: string;
  phoneNumber: string;
  description: string;
};
