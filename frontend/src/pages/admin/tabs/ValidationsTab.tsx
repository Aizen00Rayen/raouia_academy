// Admin dashboard section "validations" (extracted from AdminDashboard.tsx).
import { CheckCircle, BookOpen, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function ValidationsTab() {
    const { courses, t, approveCourse, rejectCourse, approveVideo, rejectVideo } = useAdminCtx();
    return (
        <TabsContent value="validations" className="mt-0 space-y-8">
            <div>
                <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-orange-500" />
                    {t("adminDashboard.validations.coursesHeading")}
                </h2>
                {courses.filter(c => c.status === 'pending').length === 0 ? (
                    <div className="text-center py-6 border-2 border-dashed border-border rounded-xl bg-background/50">
                        <CheckCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-30" />
                        <p className="font-medium text-muted-foreground">{t("adminDashboard.validations.coursesEmpty")}</p>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {courses.filter(c => c.status === 'pending').map(course => (
                            <div key={course.id} className="flex flex-col sm:flex-row items-center justify-between p-4 border border-border rounded-xl bg-background/50">
                                <div className="space-y-1 mb-4 sm:mb-0 w-full sm:w-auto">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-lg">{course.title}</span>
                                        <span className="text-xs px-2 py-0.5 rounded-full border border-orange-500/30 text-orange-500 bg-orange-500/10">
                                            {t("adminDashboard.validations.pendingBadge")}
                                        </span>
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                        {course.teacher_details?.name || t("adminDashboard.validations.unknownTeacher")} • {course.submitted_at ? t("adminDashboard.validations.submittedOn", { date: new Date(course.submitted_at).toLocaleDateString() }) : t("adminDashboard.validations.submittedRecently")}
                                    </div>
                                </div>
                                <div className="flex gap-2 w-full sm:w-auto">
                                    <Button variant="outline" size="sm" onClick={() => rejectCourse(course.id)} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">{t("adminDashboard.validations.refuse")}</Button>
                                    <Button size="sm" onClick={() => approveCourse(course.id)} className="gradient-primary text-white border-0 flex-1 sm:flex-none">{t("adminDashboard.validations.approve")}</Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div>
                <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                    <Video className="h-5 w-5 text-orange-500" />
                    {t("adminDashboard.validations.videosHeading")}
                </h2>
                {courses.flatMap(c => (c.videos || []).filter((v: any) => v.status === 'pending').map((v: any) => ({ ...v, courseTitle: c.title, courseId: c.id }))).length === 0 ? (
                    <div className="text-center py-6 border-2 border-dashed border-border rounded-xl bg-background/50">
                        <CheckCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-30" />
                        <p className="font-medium text-muted-foreground">{t("adminDashboard.validations.videosEmpty")}</p>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {courses.flatMap(c => (c.videos || []).filter((v: any) => v.status === 'pending').map((v: any) => ({ ...v, courseTitle: c.title, courseId: c.id }))).map((video: any) => (
                            <div key={video.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-border rounded-xl bg-background/50">
                                <div className="shrink-0 w-full sm:w-48 aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center">
                                    <video src={video.stream_url} controls className="w-full h-full object-contain" />
                                </div>
                                <div className="flex flex-col justify-between flex-1 py-1">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-semibold text-base">{video.title}</span>
                                            <span className="text-xs px-2 py-0.5 rounded-full border border-orange-500/30 text-orange-500 bg-orange-500/10">{t("adminDashboard.validations.toReviewBadge")}</span>
                                        </div>
                                        <p className="text-sm text-muted-foreground line-clamp-2">{video.description || t("adminDashboard.validations.noDescription")}</p>
                                        <p className="text-xs text-muted-foreground mt-2">{t("adminDashboard.validations.courseLabel")}<strong>{video.courseTitle}</strong></p>
                                    </div>
                                    <div className="flex gap-2 justify-end mt-4 sm:mt-0">
                                        <Button variant="outline" size="sm" onClick={() => rejectVideo(video.id, video.courseId)} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">{t("adminDashboard.validations.rejectVideoAction")}</Button>
                                        <Button size="sm" onClick={() => approveVideo(video.id, video.courseId)} className="gradient-primary text-white border-0">{t("adminDashboard.validations.approveVideo")}</Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </TabsContent>
    );
}
