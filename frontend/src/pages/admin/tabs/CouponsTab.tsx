// Admin dashboard section "coupons" (extracted from AdminDashboard.tsx).
import { Trash2, Plus, X, Ticket, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function CouponsTab() {
    const { coupons, isAddingCoupon, setIsAddingCoupon, newCoupon, setNewCoupon, t, handleAddCoupon, deleteCoupon, toggleCoupon } = useAdminCtx();
    return (
        <TabsContent value="coupons" className="mt-0 space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    <Ticket className="h-5 w-5 text-primary" /> {t("adminDashboard.coupons.heading")}
                </h2>
                <Button size="sm" onClick={() => setIsAddingCoupon(!isAddingCoupon)} className="gradient-primary text-white border-0 gap-2">
                    {isAddingCoupon ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {isAddingCoupon ? t("adminDashboard.coupons.cancel") : t("adminDashboard.coupons.newCoupon")}
                </Button>
            </div>

            {isAddingCoupon && (
                <div className="grid gap-3 p-4 border border-border rounded-xl bg-card max-w-lg">
                    <div className="grid grid-cols-2 gap-3">
                        <Input autoFocus placeholder={t("adminDashboard.coupons.codePlaceholder")} value={newCoupon.code} onChange={e => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="font-mono uppercase" />
                        <Input placeholder={t("adminDashboard.coupons.discountPlaceholder")} type="number" min="1" max="100" value={newCoupon.discount_percent} onChange={e => setNewCoupon({ ...newCoupon, discount_percent: e.target.value })} />
                    </div>
                    <Input placeholder={t("adminDashboard.coupons.descriptionPlaceholder")} value={newCoupon.description} onChange={e => setNewCoupon({ ...newCoupon, description: e.target.value })} />
                    <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={newCoupon.scope} onChange={e => setNewCoupon({ ...newCoupon, scope: e.target.value })}>
                        <option value="all">{t("adminDashboard.coupons.scopeAll")}</option>
                        <option value="course">{t("adminDashboard.coupons.scopeCourse")}</option>
                        <option value="book">{t("adminDashboard.coupons.scopeBook")}</option>
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground">{t("adminDashboard.coupons.validFromLabel")}</span>
                            <Input type="datetime-local" value={newCoupon.valid_from} onChange={e => setNewCoupon({ ...newCoupon, valid_from: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground">{t("adminDashboard.coupons.validUntilLabel")}</span>
                            <Input type="datetime-local" value={newCoupon.valid_until} onChange={e => setNewCoupon({ ...newCoupon, valid_until: e.target.value })} />
                        </div>
                    </div>
                    <Input placeholder={t("adminDashboard.coupons.maxUsesPlaceholder")} type="number" min="0" value={newCoupon.max_uses} onChange={e => setNewCoupon({ ...newCoupon, max_uses: e.target.value })} />
                    <Button size="sm" onClick={handleAddCoupon} disabled={!newCoupon.code || !newCoupon.discount_percent || !newCoupon.valid_from || !newCoupon.valid_until} className="w-full gradient-primary text-white border-0">
                        {t("adminDashboard.coupons.createCoupon")}
                    </Button>
                </div>
            )}

            {coupons.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                    <Ticket className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-lg font-medium">{t("adminDashboard.coupons.empty")}</p>
                    <p className="text-muted-foreground text-sm">{t("adminDashboard.coupons.emptyDesc")}</p>
                </div>
            ) : (
                <div className="grid gap-3">
                    {coupons.map(coupon => (
                        <div key={coupon.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition-colors ${!coupon.is_active || coupon.is_expired ? 'border-border bg-muted/30 opacity-60' : 'border-border bg-background/50'
                            }`}>
                            <div className="flex items-center gap-4">
                                <div className={`flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-lg ${!coupon.is_active || coupon.is_expired ? 'bg-muted text-muted-foreground' : 'bg-red-500/10 text-red-600'
                                    }`}>
                                    <Flame className="h-4 w-4" /> -{coupon.discount_percent}%
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-sm tracking-widest">{coupon.code}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded-full border ${coupon.is_expired ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                                            coupon.is_active ? 'bg-green-500/10 text-green-600 border-green-500/20' :
                                                'bg-muted text-muted-foreground border-border'
                                            }`}>{coupon.is_expired ? t("adminDashboard.coupons.expiredBadge") : coupon.is_active ? t("adminDashboard.coupons.activeBadge") : t("adminDashboard.coupons.inactiveBadge")}</span>
                                        <span className="text-xs border border-border px-2 py-0.5 rounded-full text-muted-foreground">
                                            {coupon.scope === 'all' ? t("adminDashboard.coupons.scopeAllBadge") : coupon.scope === 'course' ? t("adminDashboard.coupons.scopeCourseBadge") : t("adminDashboard.coupons.scopeBookBadge")}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {coupon.description && <span>{coupon.description} • </span>}
                                        {t("adminDashboard.coupons.usedCount", { count: coupon.used_count })} {coupon.max_uses > 0 ? t("adminDashboard.coupons.usedOfMax", { max: coupon.max_uses }) : t("adminDashboard.coupons.unlimited")} •
                                        {t("adminDashboard.coupons.expiresOn", { date: new Date(coupon.valid_until).toLocaleDateString('fr-FR') })}
                                    </p>
                                </div>
                            </div>
                            <div className="flex gap-2 shrink-0">
                                <Button variant="outline" size="sm" onClick={() => toggleCoupon(coupon)}>
                                    {coupon.is_active ? t("adminDashboard.coupons.deactivate") : t("adminDashboard.coupons.activate")}
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => deleteCoupon(coupon.id)} className="h-8 w-8 text-muted-foreground hover:text-red-500">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </TabsContent>
    );
}
