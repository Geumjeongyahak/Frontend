import {
  createJournal,
  updateJournal,
  type CreateDailyScheduleJournalRequestDto,
  type UpdateDailyScheduleJournalRequestDto,
} from "@fsd/entities/learning/daily-schedule";

type JournalRequest =
  | { body: CreateDailyScheduleJournalRequestDto }
  | { dailyScheduleId: number; body: UpdateDailyScheduleJournalRequestDto };

export function saveJournal(request: JournalRequest) {
  return "dailyScheduleId" in request
    ? updateJournal({ dailyScheduleId: request.dailyScheduleId }, request.body)
    : createJournal(request.body);
}
