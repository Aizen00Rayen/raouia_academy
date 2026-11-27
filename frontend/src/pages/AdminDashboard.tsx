// Admin dashboard shell: layout, navigation and dialogs. Sections live in ./admin/tabs,
// state and actions in ./admin/useAdminDashboard.
import { Users, BookOpen, LayoutDashboard, Phone, Mail, Award, ShoppingBag } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import AdminSidebar from "@/components/admin/AdminSidebar";
import { Course } from "./admin/shared";
import { AdminContext, useAdminDashboard } from "./admin/useAdminDashboard";
import OverviewTab from "./admin/tabs/OverviewTab";
import ApprovalsTab from "./admin/tabs/ApprovalsTab";
import ValidationsTab from "./admin/tabs/ValidationsTab";
import UsersTab from "./admin/tabs/UsersTab";
import PaymentsTab from "./admin/tabs/PaymentsTab";
import StatsSection from "./admin/tabs/StatsSection";
import CoursesTab from "./admin/tabs/CoursesTab";
import BooksTab from "./admin/tabs/BooksTab";
import CouponsTab from "./admin/tabs/CouponsTab";
import BrandTab from "./admin/tabs/BrandTab";
import ComplaintsTab from "./admin/tabs/ComplaintsTab";
import CommentsTab from "./admin/tabs/CommentsTab";

const AdminDashboard = () => {
    const admin = useAdminDashboard();
    const { activeTab, setActiveTab, stats, courses, brandRequests, payments, complaints, loading, selectedUserId, setSelectedUserId, userDetail, setUserDetail, userDetailLoading, courseComments, sidebarCollapsed, setSidebarCollapsed, collapsedSections, setCollapsedSections, grantCourseId, setGrantCourseId, isGranting, t, grantCourseAccess, pendingUsers } = admin;

    return (
        <AdminContext.Provider value={admin}>
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1 pt-24 pb-16 px-4">
                <div className="container max-w-7xl mx-auto space-y-8 animate-fade-in">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
                            <LayoutDashboard className="h-8 w-8 text-primary" /> {t("adminDashboard.header.title")}
                        </h1>
                        <p className="text-muted-foreground mt-2">{t("adminDashboard.header.subtitle")}</p>
                    </div>

                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <div className="flex flex-col lg:flex-row gap-6 items-start">
                            <AdminSidebar
                                sidebarCollapsed={sidebarCollapsed}
                                onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
                                collapsedSections={collapsedSections}
                                onToggleSection={(key) => setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }))}
                                counts={{
                                    pendingUsers: stats?.pending_users || 0,
                                    validations: courses.filter(c => c.status === 'pending').length + courses.reduce((sum, c) => sum + (c.videos?.filter(v => v.status === 'pending').length || 0), 0),
                                    brand: brandRequests.length,
                                    complaints: complaints.filter(c => !c.is_resolved).length,
                                    comments: courseComments.filter(c => !c.is_read || c.replies.some(r => !r.is_read)).length,
                                    paidPayments: payments.filter(p => p.status === 'paid').length,
                                }}
                            />

                            <div className="flex-1 min-w-0 w-full bg-card border border-border rounded-2xl p-6 shadow-sm min-h-[400px]">
                            {loading ? (
                                <div className="flex justify-center items-center h-64"><p className="text-muted-foreground">{t("adminDashboard.loading")}</p></div>
                            ) : (
                                <>
                                    {/* TAB: OVERVIEW */}
                                    <OverviewTab />

                                    {/* TAB: APPROVALS */}
                                    <ApprovalsTab />

                                    {/* TAB: VALIDATIONS */}
                                    <ValidationsTab />

                                    {/* TAB: USERS */}

                                    <UsersTab />

                                    {/* TAB: PAYMENTS */}
                                    <PaymentsTab />

                                    {/* TAB: STATS */}
                                    <StatsSection />

                                    {/* TAB: COURSES AND CATEGORIES */}
                                    <CoursesTab />

                                    {/* TAB: BOOKS */}
                                    <BooksTab />

                                    {/* TAB: COUPONS */}
                                    <CouponsTab />

                                    {/* TAB: BRAND REQUESTS */}
                                    <BrandTab />

                                    {/* TAB: COMPLAINTS */}
                                    <ComplaintsTab />

                                    {/* TAB: COMMENTS */}
                                    <CommentsTab />

                                </>
                            )}
                            </div>
                        </div>
                    </Tabs>

                </div>
            </main>

            {/* USER DETAIL DIALOG */}
            <Dialog open={selectedUserId !== null} onOpenChange={(open) => { if (!open) { setSelectedUserId(null); setUserDetail(null); setGrantCourseId(""); } }}>
                <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5 text-primary" />
                            {userDetail?.user.full_name || userDetail?.user.username || t("adminDashboard.userDetail.fallbackTitle")}
                        </DialogTitle>
                    </DialogHeader>
                    {userDetailLoading ? (
                        <div className="py-12 text-center text-muted-foreground">{t("adminDashboard.userDetail.loading")}</div>
                    ) : userDetail ? (
                        <div className="space-y-6">
                            {/* Contact info */}
                            <div className="grid sm:grid-cols-3 gap-3">
                                <div className="p-3 border border-border rounded-lg bg-background/50">
                                    <p className="text-xs text-muted-foreground mb-1">{t("adminDashboard.userDetail.fullName")}</p>
                                    <p className="text-sm font-medium">{userDetail.user.full_name || t("adminDashboard.userDetail.dash")}</p>
                                </div>
                                <div className="p-3 border border-border rounded-lg bg-background/50">
                                    <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Mail className="w-3 h-3" /> {t("adminDashboard.userDetail.email")}</p>
                                    <p className="text-sm font-medium break-all">{userDetail.user.email || t("adminDashboard.userDetail.dash")}</p>
                                </div>
                                <div className="p-3 border border-border rounded-lg bg-background/50">
                                    <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Phone className="w-3 h-3" /> {t("adminDashboard.userDetail.phone")}</p>
                                    <p className="text-sm font-medium">{userDetail.user.phone || t("adminDashboard.userDetail.dash")}</p>
                                </div>
                            </div>

                            {/* Course progress */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <BookOpen className="w-4 h-4 text-primary" /> {t("adminDashboard.userDetail.coursesHeading")}
                                </h4>
                                {userDetail.enrollments.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">{t("adminDashboard.userDetail.noCourses")}</p>
                                ) : (
                                    <div className="space-y-2">
                                        {userDetail.enrollments.map(e => (
                                            <div key={e.course_id} className="p-3 border border-border rounded-lg bg-background/50">
                                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                                    <span className="text-sm font-medium">{e.course_title}</span>
                                                    {e.progress_percent === 100 && (
                                                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 border border-green-500/20 flex items-center gap-1 shrink-0">
                                                            <Award className="w-3 h-3" /> {t("adminDashboard.userDetail.completedBadge")}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className="h-1.5 flex-1 bg-secondary rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary" style={{ width: `${e.progress_percent}%` }} />
                                                    </div>
                                                    <span className="text-xs text-muted-foreground w-24 text-right">
                                                        {t("adminDashboard.userDetail.videosProgress", { completed: e.completed_videos, total: e.total_videos, percent: e.progress_percent })}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Grant course access */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <Award className="w-4 h-4 text-primary" /> {t("adminDashboard.userDetail.grantHeading")}
                                </h4>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <select
                                        value={grantCourseId}
                                        onChange={(e) => setGrantCourseId(e.target.value)}
                                        className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm"
                                    >
                                        <option value="">{t("adminDashboard.userDetail.grantSelectPlaceholder")}</option>
                                        {courses
                                            .filter(c => c.status === 'approved' && !userDetail.enrollments.some(e => e.course_id === c.id && e.is_approved))
                                            .map(c => (
                                                <option key={c.id} value={c.id}>{c.title}</option>
                                            ))}
                                    </select>
                                    <Button size="sm" disabled={!grantCourseId || isGranting} onClick={grantCourseAccess}>
                                        {t("adminDashboard.userDetail.grantButton")}
                                    </Button>
                                </div>
                            </div>

                            {/* Purchases */}
                            <div>
                                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <ShoppingBag className="w-4 h-4 text-primary" /> {t("adminDashboard.userDetail.purchasesHeading")}
                                </h4>
                                {userDetail.payments.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">{t("adminDashboard.userDetail.noPurchases")}</p>
                                ) : (
                                    <div className="space-y-1.5">
                                        {userDetail.payments.map(p => (
                                            <div key={p.id} className="flex items-center justify-between text-sm p-2.5 border-b border-border/50">
                                                <span>
                                                    <span className="text-xs px-1.5 py-0.5 rounded bg-secondary/50 mr-2">{p.item_type === 'course' ? t("adminDashboard.userDetail.itemCourse") : p.item_type === 'book' ? t("adminDashboard.userDetail.itemBook") : t("adminDashboard.userDetail.itemOther")}</span>
                                                    #{p.item_id}
                                                </span>
                                                <span className="font-medium">{parseFloat(p.amount).toLocaleString('fr-DZ')} DZD</span>
                                                <span className={`text-xs px-2 py-0.5 rounded-full ${p.status === 'paid' ? 'bg-green-500/10 text-green-600' : 'bg-orange-500/10 text-orange-500'}`}>
                                                    {p.status === 'paid' ? t("adminDashboard.userDetail.paidStatus") : p.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="py-12 text-center text-muted-foreground">{t("adminDashboard.userDetail.loadErrorFallback")}</div>
                    )}
                </DialogContent>
            </Dialog>

            <Footer />
        </div>
        </AdminContext.Provider>
    );
};

export default AdminDashboard;
