import StudentContactSection from "./StudentContactSection";
import TeacherContactSection from "./TeacherContactSection";
import { PhoneBookPageSection, PageTitle } from "./PhoneBookPage.styles";

export function PhoneBookPage() {
  return (
    <PhoneBookPageSection>
      <PageTitle>연락망</PageTitle>

      <TeacherContactSection />
      <StudentContactSection />
    </PhoneBookPageSection>
  );
}
