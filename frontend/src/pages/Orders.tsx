// Order review page for managers (admins use the "Orders" tab of their dashboard).
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import OrdersReview from "@/components/orders/OrdersReview";

const Orders = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const role = localStorage.getItem("user_role");
  const allowed = role === "manager" || role === "admin";

  useEffect(() => {
    if (!localStorage.getItem("access_token")) navigate("/login");
    else if (!allowed) navigate("/");
  }, [allowed, navigate]);

  if (!allowed) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pt-28 pb-16">
        <div className="container max-w-5xl">
          <h1 className="text-3xl md:text-4xl font-semibold text-foreground">{t("orders.title")}</h1>
          <p className="mt-2 mb-8 text-muted-foreground">{t("orders.desc")}</p>
          <OrdersReview />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Orders;
