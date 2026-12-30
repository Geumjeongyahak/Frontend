export {
  getHistories,
  createHistory,
  updateHistory,
  deleteHistory,
  getDepartmentInfos,
  createDepartmentInfo,
  updateDepartmentInfo,
  deleteDepartmentInfo,
  getClassInfos,
  createClassInfo,
  updateClassInfo,
  deleteClassInfo,
} from "./api/siteContent.api";
export type {
  SiteHistoryLinkRequestDto,
  SiteHistoryLinkResponseDto,
  SiteHistoryPhotoRequestDto,
  SiteHistoryPhotoResponseDto,
  SiteHistoryResponseDto,
  SiteHistoriesResponseDto,
  UpsertSiteHistoryRequestDto,
  SiteContentDepartmentResponseDto,
  SiteContentDepartmentsResponseDto,
  UpsertSiteContentDepartmentRequestDto,
  SiteContentClassResponseDto,
  SiteContentClassesResponseDto,
  UpsertSiteContentClassRequestDto,
  SiteHistoryPathParamsDto,
  SiteContentDepartmentPathParamsDto,
  SiteContentClassPathParamsDto,
} from "./api/siteContent.dto";
export { siteContentQueryKeys } from "./api/siteContent.queryKeys";
export { uploadSiteContentImage } from "./api/siteContent.api";
