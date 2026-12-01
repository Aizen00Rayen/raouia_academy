import { useTranslation } from "react-i18next";
import CcpDetailsForm from "@/components/orders/CcpDetailsForm";
import TwoFactorCard from "@/components/admin/TwoFactorCard";
import { SectionHeader } from "../ui";

const Settings = () => {
  const { t } = useTranslation();
  return (
    <div>
      <SectionHeader title={t("admin.settings.title")} help={t("admin.settings.help")} />
      <div className="max-w-3xl [&_section]:mb-6 [&_section]:rounded-[1.25rem]">
        <TwoFactorCard />
        <CcpDetailsForm />
      </div>
    </div>
  );
};

export default Settings;
