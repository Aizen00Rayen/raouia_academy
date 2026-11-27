// Admin dashboard section "orders": CCP details + payment orders to review.
import { Receipt } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import OrdersReview from "@/components/orders/OrdersReview";
import CcpDetailsForm from "@/components/orders/CcpDetailsForm";
import { useAdminCtx } from "../useAdminDashboard";

export default function OrdersTab() {
    const { t, setPendingOrders } = useAdminCtx();
    return (
        <TabsContent value="orders" className="mt-0">
            <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" /> {t("orders.title")}
            </h2>
            <p className="text-sm text-muted-foreground mb-6">{t("orders.desc")}</p>
            <CcpDetailsForm />
            <OrdersReview onCountChange={setPendingOrders} />
        </TabsContent>
    );
}
