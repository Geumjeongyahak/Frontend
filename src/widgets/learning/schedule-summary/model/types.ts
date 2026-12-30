export type WeeklyScheduleItem = {
  id?: number;
  type?: "event" | "lesson";
  time: string;
  title: string;
  emoji?: string;
  date?: string;
  classroomName?: string;
  periods?: Array<{
    period: number;
    subjectName: string;
    startTime?: string;
    endTime?: string;
    status?: string;
  }>;
};

export type WeeklyScheduleDay = {
  day: string;
  items: WeeklyScheduleItem[];
};
