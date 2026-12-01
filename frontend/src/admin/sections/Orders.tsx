import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import OrdersReview from "@/components/orders/OrdersReview";
import { SectionHeader } from "../ui";

const Orders = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return (
    <div>
      <SectionHeader title={t("admin.orders.title")} help={t("admin.orders.help")} />
      <OrdersReview onCountChange={() => qc.invalidateQueries({ queryKey: ["admin", "dashboard"] })} />
    </div>
  );
};

export default Orders;
