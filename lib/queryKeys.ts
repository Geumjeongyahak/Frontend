import { channelQueryKeys } from "@fsd/entities/content/channel";
import { postQueryKeys, commentQueryKeys } from "@fsd/entities/content/post";
import { purchaseRequestQueryKeys } from "@fsd/entities/requests/purchase-request";
import { vendorQueryKeys } from "@fsd/entities/vendor";
import { lessonExchangeQueryKeys } from "@fsd/entities/requests/lesson-exchange";
import { absenceRequestQueryKeys } from "@fsd/entities/requests/absence-request";
import { studentQueryKeys } from "@fsd/entities/organization/student";
import { userQueryKeys } from "@fsd/entities/organization/user";
import { lessonQueryKeys } from "@fsd/entities/learning/lesson";
import { subjectQueryKeys } from "@fsd/entities/learning/subject";
import { classroomQueryKeys } from "@fsd/entities/organization/classroom";
import { departmentQueryKeys } from "@fsd/entities/organization/department";

export const queryKeys = {
  posts: {
    noticeTop12: postQueryKeys.noticeTop12,
    eventChannels: postQueryKeys.eventChannels,
    eventHomePhotos: postQueryKeys.eventHomePhotos,
    boardList: postQueryKeys.boardList,
    boardDetail: postQueryKeys.boardDetail,
  },
  comments: commentQueryKeys,
  lessons: lessonQueryKeys,
  events: {
    monthly: (from: string, to: string) => ["events", "monthly", { from, to }] as const,
    weekly: (from: string, to: string) => ["events", "weekly", { from, to }] as const,
  },
  user: userQueryKeys.user,
  classrooms: classroomQueryKeys,
  vendors: vendorQueryKeys,
  students: studentQueryKeys,
  teachers: {
    contactList: () => ["teachers", "contact-list"] as const,
  },
  teacherApplications: {
    my: () => ["teacher-applications", "me"] as const,
    availableSchedules: () => ["teacher-applications", "available-schedules"] as const,
    adminList: (params?: { keyword?: string; status?: string; page?: number; size?: number }) =>
      ["admin", "teacher-applications", "list", params ?? {}] as const,
    adminDetail: (applicationId: number) =>
      ["admin", "teacher-applications", "detail", applicationId] as const,
  },
  meetingRecords: {
    list: (params: { page: number; size: number; keyword?: string; mineOnly?: boolean }) =>
      ["meeting-records", "list", params] as const,
    detail: (recordId: number) => ["meeting-records", "detail", recordId] as const,
  },
  requests: {
    lessonExchangeList: lessonExchangeQueryKeys.list,
    lessonExchangeDetail: lessonExchangeQueryKeys.detail,
    lessonExchangeProposals: lessonExchangeQueryKeys.proposals,
    absenceList: absenceRequestQueryKeys.list,
    absenceDetail: absenceRequestQueryKeys.detail,
    purchaseList: purchaseRequestQueryKeys.list,
    purchaseDetail: purchaseRequestQueryKeys.detail,
  },
  siteContent: {
    history: () => ["site-content", "history"] as const,
    departments: () => ["site-content", "departments"] as const,
    classes: () => ["site-content", "classes"] as const,
  },
  admin: {
    users: userQueryKeys.admin.users,
    userDetail: userQueryKeys.admin.userDetail,
    userPermissions: userQueryKeys.admin.userPermissions,
    permissionRegistry: userQueryKeys.admin.permissionRegistry,
    channels: channelQueryKeys.admin.list,
    channelDetail: channelQueryKeys.admin.detail,
    posts: postQueryKeys.admin.list,
    postDetail: postQueryKeys.admin.detail,
    departments: departmentQueryKeys.admin.list,
    departmentDetail: departmentQueryKeys.admin.detail,
    classrooms: classroomQueryKeys.admin.classrooms,
    classroomDetail: classroomQueryKeys.admin.classroomDetail,
    subjects: subjectQueryKeys.admin.subjects,
    activeAssignableTeachers: userQueryKeys.admin.activeAssignableTeachers,
    purchaseRequests: purchaseRequestQueryKeys.admin.list,
    purchaseRequestDetail: purchaseRequestQueryKeys.admin.detail,
  },
};
