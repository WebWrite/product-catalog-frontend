import {
  MdOutlineInventory,
  MdOutlinePendingActions,
  MdAttachMoney,
  MdWarningAmber,
} from "react-icons/md";
import { lazy, Suspense, useEffect } from "react";
import StatCard from "../components/statCard";
import InventoryDonut from "../components/inventoryDonut";
import { money } from "../../../shared/utils/currency";
import {
  useSellerDashboard,
  useSellerInventoryHealth,
  useSellerMonthlySales,
} from "../hooks/useSellerDashboard";
import { notification, Skeleton, Spin } from "antd";
import DeferredRender from "../../../shared/components/deferredRender";

const SellerSalesChart = lazy(() => import("../components/sellerSalesChart"));
const PriorityQueueTable = lazy(
  () => import("../components/priorityQueueTable"),
);

function DashboardLoader({ className = "" }) {
  return (
    <div
      className={`flex items-center justify-center rounded-2xl border border-slate-800 p-4 ${className}`}
    >
      <Spin size="large" />
    </div>
  );
}

function SellerDashboard() {
  const dashboardQuery = useSellerDashboard();
  const monthlySalesQuery = useSellerMonthlySales();
  const inventoryHealthQuery = useSellerInventoryHealth();

  const dashboard = dashboardQuery.data ?? {};
  const chartData = (monthlySalesQuery.data ?? []).map((item) => ({
    ...item,
    name: `${item.month} ${item.year}`,
  }));
  const hasError =
    dashboardQuery.isError ||
    monthlySalesQuery.isError ||
    inventoryHealthQuery.isError;
  useEffect(() => {
    if (hasError) {
      notification.error({
        key: "seller-dashboard-error",
        title: "Could not load data",
        description: "Failed to load the data, please refresh.",
        placement: "bottomRight",
        showProgress: true,
        pauseOnHover: true,
      });
    }
  }, [hasError]);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1600px] flex-col gap-4 overflow-hidden p-3 sm:gap-5 sm:p-5 lg:gap-6 lg:p-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4">
        <div className="w-full md:w-auto min-w-0">
          <h1 className="text-[20px] sm:text-[22px] md:text-[24px] lg:text-[28px] xl:text-[32px] font-bold text-slate-100 m-0 tracking-tight">
            Welcome back, Seller
          </h1>
        </div>
      </header>
      <section
        aria-label="Seller performance summary"
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 w-full min-w-0"
      >
        <StatCard
          title="Total Cataloged"
          value={
            dashboardQuery.isLoading
              ? "..."
              : (dashboard.totalCatalogedProducts ?? 0)
          }
          subtext="Products"
          icon={<MdOutlineInventory size={20} />}
        />
        <StatCard
          title="Total Orders"
          value={
            dashboardQuery.isLoading ? "..." : (dashboard.totalOrders ?? 0)
          }
          icon={<MdOutlinePendingActions size={20} />}
        />
        <StatCard
          title="Total Sales "
          value={
            dashboardQuery.isLoading ? "..." : money(dashboard.totalSales ?? 0)
          }
          icon={<MdAttachMoney size={20} />}
        />
        <StatCard
          title="Low Stock Critical"
          value={
            dashboardQuery.isLoading
              ? "..."
              : (dashboard.lowStockCriticalItemCount ?? 0)
          }
          subtext="Items"
          isAlert={true}
          icon={<MdWarningAmber size={20} />}
        />
      </section>
      <section
        aria-label="Sales and inventory analytics"
        className="flex flex-col lg:flex-row gap-4 md:gap-5 w-full min-w-0"
      >
        <DeferredRender
          rootMargin="0px"
          className="w-full min-w-0 lg:flex-[2]"
          fallback={<DashboardLoader className="min-h-[360px] w-full" />}
        >
          <Suspense
            fallback={<DashboardLoader className="min-h-[360px] w-full" />}
          >
            <div className="min-w-0 w-full">
              <SellerSalesChart
                data={chartData}
                isLoading={monthlySalesQuery.isLoading}
                isError={monthlySalesQuery.isError}
              />
            </div>
          </Suspense>
        </DeferredRender>

        <InventoryDonut
          data={inventoryHealthQuery.data}
          isLoading={inventoryHealthQuery.isLoading}
        />
      </section>
      <DeferredRender
        rootMargin="-100px 0px"
        fallback={
          <div className="mt-2 w-full rounded-2xl border border-slate-800 p-5">
            <Skeleton active title paragraph={{ rows: 5 }} />
          </div>
        }
      >
        <Suspense
          fallback={
            <div className="mt-2 w-full rounded-2xl border border-slate-800 p-5">
              <Skeleton active title paragraph={{ rows: 5 }} />
            </div>
          }
        >
          <PriorityQueueTable />
        </Suspense>
      </DeferredRender>
    </div>
  );
}

export default SellerDashboard;
