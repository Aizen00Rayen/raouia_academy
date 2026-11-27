// Admin dashboard section "courses" (extracted from AdminDashboard.tsx).
import { BookOpen, Trash2, Plus, Tags, X, ChevronDown, ChevronUp, Video, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";
import { AdminCategoryItem, renderCategoryOptions } from "../shared";
import { useAdminCtx } from "../useAdminDashboard";
import CourseStructureEditor from "@/components/admin/CourseStructureEditor";

export default function CoursesTab() {
    const { courses, setCourses, categories, teachers, isAddingCourse, setIsAddingCourse, newCourse, setNewCourse, setCourseCoverFile, isAddingCategory, setIsAddingCategory, newCategoryName, setNewCategoryName, newCategoryParentId, setNewCategoryParentId, editingCourseId, setEditingCourseId, editCourseData, setEditCourseData, setEditCourseCoverFile, expandedCourseId, setExpandedCourseId, isUploadingVideo, newVideo, setNewVideo, videoFile, setVideoFile, draggedVideoId, setDraggedVideoId, t, handleAddCategory, deleteCategory, handleAddCourse, deleteCourse, handleEditClick, handleUpdateCourse, handleUploadVideo, deleteVideo, approveVideo, rejectVideo, setPreviewVideo, handleVideoDrop, formatDuration } = useAdminCtx();
    return (
        <TabsContent value="courses" className="mt-0 space-y-10">

            {/* Courses Sub-section */}
            <section>
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2">
                        <BookOpen className="h-5 w-5 text-primary" /> {t("adminDashboard.courses.heading")}
                    </h2>
                    <Button size="sm" onClick={() => setIsAddingCourse(!isAddingCourse)} className="gradient-primary text-white border-0 gap-2">
                        {isAddingCourse ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        {isAddingCourse ? t("adminDashboard.courses.cancel") : t("adminDashboard.courses.addCourse")}
                    </Button>
                </div>
                {isAddingCourse && (
                    <div className="grid gap-3 mb-6 p-4 border border-border rounded-lg bg-card max-w-lg">
                        <Input autoFocus placeholder={t("adminDashboard.courses.titlePlaceholder")} value={newCourse.title} onChange={e => setNewCourse({ ...newCourse, title: e.target.value })} />
                        <Input placeholder={t("adminDashboard.courses.pricePlaceholder")} type="number" value={newCourse.price} onChange={e => setNewCourse({ ...newCourse, price: e.target.value })} />
                        <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                            value={newCourse.category}
                            onChange={e => setNewCourse({ ...newCourse, category: e.target.value })}
                        >
                            <option value="">{t("adminDashboard.courses.categoryDefaultOption")}</option>
                            {renderCategoryOptions(categories)}
                        </select>
                        <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                            value={newCourse.teacher}
                            onChange={e => setNewCourse({ ...newCourse, teacher: e.target.value })}
                        >
                            <option value="">{t("adminDashboard.courses.teacherDefaultOption")}</option>
                            {teachers.map(t => (
                                <option key={t.user_id} value={t.user_id}>
                                    {[t.first_name, t.last_name].filter(Boolean).join(" ") || t.username}
                                    {t.speciality ? ` — ${t.speciality}` : ""}
                                </option>
                            ))}
                        </select>
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.certificateNameLabel")}</span>
                            <Input placeholder={t("adminDashboard.courses.certificateNamePlaceholder")} value={newCourse.certificate_title} onChange={e => setNewCourse({ ...newCourse, certificate_title: e.target.value })} />
                        </div>
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.coverImageLabel")}</span>
                            <Input type="file" accept="image/*" onChange={e => setCourseCoverFile(e.target.files?.[0] || null)} />
                        </div>
                        <Button size="sm" onClick={handleAddCourse} disabled={!newCourse.title || !newCourse.price} className="w-full">{t("adminDashboard.courses.saveCourse")}</Button>
                    </div>
                )}
                {courses.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">{t("adminDashboard.courses.empty")}</p>
                ) : (
                    <div className="grid gap-4">
                        {courses.map(course => (
                            <div key={course.id} className="border border-border rounded-lg bg-background/50 overflow-hidden transition-all">
                                <div
                                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                                    onClick={() => setExpandedCourseId(expandedCourseId === course.id ? null : course.id)}
                                >
                                    <div className="flex-1">
                                        <div className="font-medium text-lg flex items-center gap-2">
                                            {course.title}
                                            <span className="text-xs font-normal px-2 py-0.5 bg-accent/10 text-accent rounded-full border border-accent/20">
                                                {course.videos?.length || 0} {t("adminDashboard.courses.videosCountSuffix")}
                                            </span>
                                        </div>
                                        <div className="text-xs text-muted-foreground mt-1">
                                            {t("adminDashboard.courses.categoryLabel")}{course.category_details ? course.category_details.name : t("adminDashboard.common.notDefined")}
                                            {course.teacher_details && (
                                                <span className="ml-3">• {t("adminDashboard.courses.teacherLabel")}<span className="text-primary font-medium">{course.teacher_details.name}</span></span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="flex flex-col items-end">
                                            {(course.discount_percent > 0 || (course.admin_discount_percent && course.admin_discount_percent > 0)) ? (
                                                <>
                                                    <div className="text-accent font-semibold whitespace-nowrap">{course.discounted_price || course.price_dzd} DZD</div>
                                                    <div className="text-xs text-muted-foreground line-through">{course.price_dzd} DZD</div>
                                                    <div className="flex gap-1 mt-1">
                                                        {course.discount_percent > 0 && <span className="text-[10px] bg-blue-500/10 text-blue-600 px-1.5 py-0.5 rounded border border-blue-500/20">{t("adminDashboard.courses.expertDiscountBadge", { percent: course.discount_percent })}</span>}
                                                        {course.admin_discount_percent && course.admin_discount_percent > 0 ? <span className="text-[10px] bg-red-500/10 text-red-600 px-1.5 py-0.5 rounded border border-red-500/20">{t("adminDashboard.courses.adminDiscountBadge", { percent: course.admin_discount_percent })}</span> : null}
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="text-accent font-semibold whitespace-nowrap">{course.price_dzd} DZD</div>
                                            )}
                                        </div>
                                        <div className="flex items-center">
                                            <Button variant="ghost" size="sm" onClick={(e) => handleEditClick(e, course)} className="text-muted-foreground hover:text-primary hover:bg-primary/10">
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); deleteCourse(course.id); }} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                            <Button variant="ghost" size="sm">
                                                {expandedCourseId === course.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                {/* EXPANDED CONTENT: EDIT COURSE FORM */}
                                {editingCourseId === course.id && (
                                    <div className="p-4 border-t border-border bg-card/50">
                                        <h4 className="font-semibold text-sm mb-4">{t("adminDashboard.courses.editHeading")}</h4>
                                        <div className="grid gap-3 max-w-lg">
                                            <Input autoFocus placeholder={t("adminDashboard.courses.titlePlaceholder")} value={editCourseData.title} onChange={e => setEditCourseData({ ...editCourseData, title: e.target.value })} />
                                            <div className="grid grid-cols-2 gap-3 mt-3">
                                                <Input placeholder={t("adminDashboard.courses.priceLabel")} type="number" value={editCourseData.price} onChange={e => setEditCourseData({ ...editCourseData, price: e.target.value })} />
                                            </div>
                                            <div className="grid grid-cols-2 gap-3 mt-3">
                                                <div className="space-y-1">
                                                    <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.expertDiscountLabel")}</span>
                                                    <Input placeholder="0" type="number" min="0" max="100" value={editCourseData.discount} onChange={e => setEditCourseData({ ...editCourseData, discount: e.target.value })} />
                                                </div>
                                                <div className="space-y-1">
                                                    <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.adminDiscountLabel")}</span>
                                                    <Input placeholder="0" type="number" min="0" max="100" value={editCourseData.admin_discount} onChange={e => setEditCourseData({ ...editCourseData, admin_discount: e.target.value })} />
                                                </div>
                                            </div>
                                            <select
                                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                                                value={editCourseData.category}
                                                onChange={e => setEditCourseData({ ...editCourseData, category: e.target.value })}
                                            >
                                                <option value="">{t("adminDashboard.courses.categoryDefaultOption")}</option>
                                                {renderCategoryOptions(categories)}
                                            </select>
                                            <div className="space-y-1">
                                                <label className="text-xs text-muted-foreground ml-1 font-medium">{t("adminDashboard.courses.assignedTeacherLabel")}</label>
                                                <select
                                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                                                    value={editCourseData.teacher}
                                                    onChange={e => setEditCourseData({ ...editCourseData, teacher: e.target.value })}
                                                >
                                                    <option value="">{t("adminDashboard.courses.noTeacherOption")}</option>
                                                    {teachers.map(t => (
                                                        <option key={t.user_id} value={t.user_id}>
                                                            {[t.first_name, t.last_name].filter(Boolean).join(" ") || t.username}
                                                            {t.speciality ? ` — ${t.speciality}` : ""}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-1">
                                                <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.certificateNameLabel")}</span>
                                                <Input placeholder={t("adminDashboard.courses.certificateNamePlaceholder")} value={editCourseData.certificate_title} onChange={e => setEditCourseData({ ...editCourseData, certificate_title: e.target.value })} />
                                            </div>
                                            <div className="space-y-1">
                                                <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.courses.newCoverImageLabel")}</span>
                                                <Input type="file" accept="image/*" onChange={e => setEditCourseCoverFile(e.target.files?.[0] || null)} />
                                            </div>
                                            <div className="flex gap-2 justify-end mt-2">
                                                <Button size="sm" variant="outline" onClick={() => setEditingCourseId(null)}>{t("adminDashboard.courses.cancel")}</Button>
                                                <Button size="sm" onClick={handleUpdateCourse} disabled={!editCourseData.title || !editCourseData.price}>{t("adminDashboard.courses.saveChanges")}</Button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* EXPANDED CONTENT: VIDEOS DASHBOARD */}
                                {expandedCourseId === course.id && editingCourseId !== course.id && (
                                    <div className="p-4 border-t border-border bg-card/30">
                                        <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                                            <Video className="w-4 h-4" /> {t("adminDashboard.courses.contentHeading")}
                                        </h4>

                                        <CourseStructureEditor
                                            course={course}
                                            onCourseUpdated={(fresh) => setCourses(prev => prev.map(c => c.id === fresh.id ? { ...c, ...fresh } : c))}
                                        />

                                        <div className="space-y-2 mb-6">
                                            {course.videos && course.videos.length > 0 ? [...course.videos].sort((a, b) => a.order - b.order).map(video => (
                                                <div
                                                    key={video.id}
                                                    draggable
                                                    onDragStart={() => setDraggedVideoId(video.id)}
                                                    onDragOver={(e) => e.preventDefault()}
                                                    onDrop={(e) => handleVideoDrop(e, video.id, course.id)}
                                                    className={`flex justify-between items-center bg-background rounded-lg p-3 border border-border shadow-sm cursor-grab active:cursor-grabbing transition-transform ${draggedVideoId === video.id ? 'opacity-50 scale-[0.98]' : 'hover:border-primary/50'}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                                                            {video.order}
                                                        </div>
                                                        <div className="flex-1">
                                                            <span className="text-sm font-medium block">{video.title}</span>
                                                            <div className="flex items-center gap-2 mt-0.5 mb-2 flex-wrap">
                                                                <span className="text-xs text-accent bg-accent/10 px-1.5 rounded">{formatDuration(video.duration_seconds)}</span>
                                                                {video.status && (
                                                                    <span className={`text-xs px-2 py-0.5 rounded-full border ${video.status === 'approved' ? 'bg-green-500/10 text-green-600 border-green-500/20' : video.status === 'rejected' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20'}`}>{video.status === 'approved' ? t("adminDashboard.courses.videoApproved") : video.status === 'rejected' ? t("adminDashboard.courses.videoRejected") : t("adminDashboard.courses.videoPending")}</span>
                                                                )}
                                                                {video.is_free_preview && (
                                                                    <span className="text-xs px-2 py-0.5 rounded-full border bg-orange-500/10 text-orange-500 border-orange-500/20">{t("adminDashboard.courses.freePreviewBadge")}</span>
                                                                )}
                                                                {video.description && <p className="text-xs text-muted-foreground line-clamp-1">{video.description}</p>}
                                                            </div>
                                                            <div className="flex gap-2 mb-3 flex-wrap">
                                                                {video.status !== 'approved' && <Button size="sm" variant="outline" className="text-green-600 border-green-500/30 hover:bg-green-500/10 px-2 py-1 h-auto text-xs" onClick={() => approveVideo(video.id, course.id)}>{t("adminDashboard.courses.approve")}</Button>}
                                                                {video.status !== 'rejected' && <Button size="sm" variant="outline" className="text-red-500 border-red-500/30 hover:bg-red-500/10 px-2 py-1 h-auto text-xs" onClick={() => rejectVideo(video.id, course.id)}>{t("adminDashboard.courses.reject")}</Button>}
                                                                {video.is_free_preview ? (
                                                                    <Button size="sm" variant="outline" className="text-orange-500 border-orange-500/30 hover:bg-orange-500/10 px-2 py-1 h-auto text-xs" onClick={() => setPreviewVideo(video.id, course.id, false)}>{t("adminDashboard.courses.previewActiveRemove")}</Button>
                                                                ) : (
                                                                    <Button size="sm" variant="outline" className="text-blue-500 border-blue-500/30 hover:bg-blue-500/10 px-2 py-1 h-auto text-xs" onClick={() => setPreviewVideo(video.id, course.id, true)}>{t("adminDashboard.courses.setAsPreview")}</Button>
                                                                )}
                                                            </div>
                                                            <video
                                                                className="w-full max-w-sm rounded-md border border-border bg-black"
                                                                controls
                                                                controlsList="nodownload"
                                                                src={video.stream_url}
                                                                preload="metadata"
                                                            />
                                                        </div>
                                                    </div>
                                                    <Button variant="ghost" size="icon" onClick={() => deleteVideo(video.id, course.id)}>
                                                        <Trash2 className="h-4 w-4 text-destructive" />
                                                    </Button>
                                                </div>
                                            )) : (
                                                <p className="text-sm text-muted-foreground italic bg-background p-3 rounded-lg border border-border">{t("adminDashboard.courses.noVideos")}</p>
                                            )}
                                        </div>

                                        <div className="p-5 border border-dashed border-border rounded-xl bg-background/50">
                                            <h5 className="font-medium text-sm mb-4">{t("adminDashboard.courses.addVideoHeading")}</h5>
                                            <div className="grid gap-3">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    <Input placeholder={t("adminDashboard.courses.videoTitlePlaceholder")} value={newVideo.title} onChange={e => setNewVideo({ ...newVideo, title: e.target.value })} />
                                                    <Input placeholder={t("adminDashboard.courses.videoDescPlaceholder")} value={newVideo.description} onChange={e => setNewVideo({ ...newVideo, description: e.target.value })} />
                                                </div>
                                                <div className="flex gap-3">
                                                    <div className="w-24 shrink-0">
                                                        <Input type="number" placeholder={t("adminDashboard.courses.orderPlaceholder")} title={t("adminDashboard.courses.orderTitle")} value={newVideo.order} onChange={e => setNewVideo({ ...newVideo, order: parseInt(e.target.value) || 0 })} />
                                                    </div>
                                                    <Input type="file" accept="video/mp4,video/x-m4v,video/*" onChange={e => setVideoFile(e.target.files?.[0] || null)} className="flex-1 cursor-pointer file:cursor-pointer" />
                                                </div>
                                                <Button
                                                    className="w-full mt-2"
                                                    onClick={() => handleUploadVideo(course.id)}
                                                    disabled={!newVideo.title || !videoFile || isUploadingVideo}
                                                >
                                                    {isUploadingVideo ? (
                                                        <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> {t("adminDashboard.courses.uploading")}</span>
                                                    ) : (
                                                        <span className="flex items-center gap-2"><Video className="w-4 h-4" /> {t("adminDashboard.courses.uploadVideoButton")}</span>
                                                    )}
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* Categories Sub-section */}
            <section className="pt-6 border-t border-border">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2">
                        <Tags className="h-5 w-5 text-orange-500" /> {t("adminDashboard.categories.heading")}
                    </h2>
                    <Button size="sm" variant="outline" onClick={() => setIsAddingCategory(!isAddingCategory)} className="gap-2">
                        {isAddingCategory ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        {isAddingCategory ? t("adminDashboard.categories.cancel") : t("adminDashboard.categories.addCategory")}
                    </Button>
                </div>
                {isAddingCategory && (
                    <div className="flex flex-col sm:flex-row items-center gap-3 mb-4 p-4 border border-border rounded-lg bg-card">
                        <Input autoFocus placeholder={t("adminDashboard.categories.namePlaceholder")} value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} className="w-full sm:max-w-xs" />
                        <select
                            className="flex h-10 w-full sm:max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                            value={newCategoryParentId}
                            onChange={e => setNewCategoryParentId(e.target.value)}
                        >
                            <option value="">{t("adminDashboard.categories.rootOption")}</option>
                            {renderCategoryOptions(categories)}
                        </select>
                        <Button size="sm" onClick={handleAddCategory} disabled={!newCategoryName} className="w-full sm:w-auto">{t("adminDashboard.categories.save")}</Button>
                    </div>
                )}
                {categories.length === 0 ? (
                    <p className="text-muted-foreground text-sm italic">{t("adminDashboard.categories.empty")}</p>
                ) : (
                    <div className="flex flex-col gap-4 w-full">
                        {categories.map(cat => (
                            <AdminCategoryItem key={cat.id} cat={cat} deleteCategory={deleteCategory} />
                        ))}
                    </div>
                )}
            </section>

        </TabsContent>
    );
}
