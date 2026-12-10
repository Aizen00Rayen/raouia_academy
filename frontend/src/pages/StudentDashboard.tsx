import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    UserCircle, BookOpen, Video, Award, ChevronLeft, ChevronRight,
    CheckCircle2, Circle, Download, PlayCircle, Search, ShoppingBag, GraduationCap, MessageCircle,
    Maximize, Minimize, Receipt
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Course, VideoLesson } from "./Courses";
import { currentUserId } from "@/lib/auth";
import { useUrlTab } from "@/lib/useUrlTab";

import { BRAND } from "@/config/brand";
import LessonList, { orderLessons } from "@/components/student/LessonList";
import CourseFiles from "@/components/student/CourseFiles";
import PurchaseHistory from "@/components/student/PurchaseHistory";
import StudentInbox, { useInboxUnread } from "@/components/student/StudentInbox";
const STUDENT_TABS = ["courses", "catalogue", "purchases", "messages", "profile"] as const;

/* ─────────────────────── Types ─────────────────────── */
interface Enrollment {
    id: number;
    course: number;
    course_details: Course;
    is_approved: boolean;
    enrolled_at: string;
}

interface Profile {
    username: string;
    full_name: string;
    email: string;
    phone: string;
    certificate_name: string;
}

/* ─────────────────── Secure Video Player ─────────────────── */
const SecureVideoPlayer = ({
    video,
    token,
    username,
    onEnded,
    onAlmostDone,
}: {
    video: VideoLesson;
    token: string;
    username: string;
    onEnded: () => void;
    /** Called once when 90% of the video has been watched. */
    onAlmostDone?: () => void;
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const almostDoneSent = useRef(false);
    const lastSave = useRef(0);
    // Resume position, remembered per user and per video in this browser.
    const resumeKey = `ra_resume_${username}_${video.id}`;

    const handleLoadedMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
        almostDoneSent.current = false;
        try {
            const saved = Number(localStorage.getItem(resumeKey));
            const el = e.currentTarget;
            if (saved > 5 && Number.isFinite(el.duration) && saved < el.duration - 10) el.currentTime = saved;
        } catch { /* storage unavailable */ }
    };

    const handleTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
        const el = e.currentTarget;
        if (!Number.isFinite(el.duration) || el.duration <= 0) return;
        const now = Date.now();
        if (now - lastSave.current > 5000) {
            lastSave.current = now;
            try { localStorage.setItem(resumeKey, String(Math.floor(el.currentTime))); } catch { /* ignore */ }
        }
        if (!almostDoneSent.current && el.currentTime / el.duration >= 0.9) {
            almostDoneSent.current = true;
            onAlmostDone?.();
        }
    };

    const handleEnded = () => {
        try { localStorage.removeItem(resumeKey); } catch { /* ignore */ }
        onEnded();
    };
    const { t } = useTranslation();
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const onFullscreenChange = () => {
            const isFull = Boolean(
                document.fullscreenElement ||
                (document as any).webkitFullscreenElement ||
                (document as any).mozFullScreenElement ||
                (document as any).msFullscreenElement
            );
            setIsFullscreen(isFull);
        };

        document.addEventListener("fullscreenchange", onFullscreenChange);
        document.addEventListener("webkitfullscreenchange", onFullscreenChange);
        document.addEventListener("mozfullscreenchange", onFullscreenChange);
        document.addEventListener("MSFullscreenChange", onFullscreenChange);

        return () => {
            document.removeEventListener("fullscreenchange", onFullscreenChange);
            document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
            document.removeEventListener("mozfullscreenchange", onFullscreenChange);
            document.removeEventListener("MSFullscreenChange", onFullscreenChange);
        };
    }, []);

    const toggleFullscreen = () => {
        const el = containerRef.current;
        if (!el) return;

        const isCurrentlyFull = Boolean(
            document.fullscreenElement ||
            (document as any).webkitFullscreenElement ||
            (document as any).mozFullScreenElement ||
            (document as any).msFullscreenElement
        );

        if (!isCurrentlyFull) {
            if (el.requestFullscreen) {
                el.requestFullscreen();
            } else if ((el as any).webkitRequestFullscreen) {
                (el as any).webkitRequestFullscreen();
            } else if ((el as any).mozRequestFullScreen) {
                (el as any).mozRequestFullScreen();
            } else if ((el as any).msRequestFullscreen) {
                (el as any).msRequestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if ((document as any).webkitExitFullscreen) {
                (document as any).webkitExitFullscreen();
            } else if ((document as any).mozCancelFullScreen) {
                (document as any).mozCancelFullScreen();
            } else if ((document as any).msExitFullscreen) {
                (document as any).msExitFullscreen();
            }
        }
    };

    // Intercept PrintScreen key — dim video briefly; 'f' toggles fullscreen
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "PrintScreen") {
                const el = containerRef.current;
                if (el) {
                    el.style.opacity = "0";
                    setTimeout(() => (el.style.opacity = "1"), 400);
                }
            } else if (e.key === "f" || e.key === "F") {
                const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
                if (tag !== "input" && tag !== "textarea") {
                    e.preventDefault();
                    toggleFullscreen();
                }
            }
        };
        window.addEventListener("keyup", handleKey);
        return () => window.removeEventListener("keyup", handleKey);
    }, []);

    return (
        <div
            ref={containerRef}
            className={`relative w-full select-none ${isFullscreen ? "h-screen bg-black flex items-center justify-center" : ""}`}
            style={{ transition: "opacity 0.2s" }}
            onContextMenu={(e) => e.preventDefault()}
        >
            <video
                key={video.id}
                className={`w-full bg-black rounded-lg ${isFullscreen ? "h-full max-h-screen object-contain rounded-none" : ""}`}
                controls
                controlsList="nodownload noremoteplayback"
                disablePictureInPicture
                src={video.stream_url /* signed, short-lived URL from the API */}
                preload="metadata"
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onEnded={handleEnded}
                style={{ pointerEvents: "auto" }}
            />

            {/* Fullscreen toggle button */}
            <button
                type="button"
                onClick={toggleFullscreen}
                className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white text-xs font-semibold backdrop-blur-md border border-white/20 shadow-lg transition-all hover:scale-105 cursor-pointer"
                title={isFullscreen ? t("studentDashboard.player.exitFullscreen") : t("studentDashboard.player.fullscreen")}
            >
                {isFullscreen ? (
                    <>
                        <Minimize className="w-4 h-4" />
                        <span>{t("studentDashboard.player.exitFullscreenShort")}</span>
                    </>
                ) : (
                    <>
                        <Maximize className="w-4 h-4" />
                        <span>{t("studentDashboard.player.fullscreen")}</span>
                    </>
                )}
            </button>

            {/* Watermark overlay */}
            <div
                className="absolute inset-0 pointer-events-none flex items-end justify-end p-4"
                style={{ zIndex: 10 }}
            >
                <span
                    className="text-white/20 text-xs font-mono select-none"
                    style={{ userSelect: "none", WebkitUserSelect: "none" }}
                >
                    {username}
                </span>
            </div>
            {/* Top-left watermark */}
            <div
                className="absolute top-3 left-3 pointer-events-none"
                style={{ zIndex: 10 }}
            >
                <span
                    className="text-white/15 text-xs font-mono select-none"
                    style={{ userSelect: "none" }}
                >
                    {t("studentDashboard.player.watermarkBrand", { username })}
                </span>
            </div>
        </div>
    );
};

/* ─────────────────────── Main Component ─────────────────────── */
const StudentDashboard = () => {
    const navigate = useNavigate();
    const myUserId = currentUserId();

    // Shows the API's own message (validation, rate limit "429", ...) instead of failing silently.
    const toastApiError = async (res: Response) => {
        let description: string | undefined;
        try {
            const data = await res.json();
            description = data.error || data.detail || (Array.isArray(data.content) ? data.content[0] : undefined);
        } catch { /* non-JSON body */ }
        toast({ variant: "destructive", title: t("studentDashboard.toast.errorTitle"), description });
    };
    const { t } = useTranslation();
    const { toast } = useToast();
    const token = localStorage.getItem("access_token") || "";

    const [profile, setProfile] = useState<Profile>({ username: "", full_name: "", email: "", phone: "", certificate_name: "" });
    const [activeTab, setActiveTab] = useUrlTab("/student-dashboard", "courses", STUDENT_TABS);
    const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
    const [completedVideos, setCompletedVideos] = useState<number[]>([]);
    const [allCourses, setAllCourses] = useState<Course[]>([]);
    const [catalogueSearch, setCatalogueSearch] = useState("");
    const [comments, setComments] = useState<any[]>([]);
    const [newComment, setNewComment] = useState("");

    const unreadTotal = useInboxUnread().data?.unread ?? 0;

    // Player state
    const [activeEnrollmentId, setActiveEnrollmentId] = useState<number | null>(null);
    const [activeVideoId, setActiveVideoId] = useState<number | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(true);

    const authHeaders = { Authorization: `Bearer ${token}` };

    /* ─── Auth ─── */
    useEffect(() => {
        const role = localStorage.getItem("user_role");
        if (!token) { navigate("/login"); return; }
        if (role === "admin") { navigate("/admin-dashboard"); return; }
        if (role === "manager") { navigate("/orders"); return; }
        loadAll();
    }, []);

    const loadAll = async () => {
        await Promise.all([fetchProfile(), fetchEnrollments(), fetchVideoProgress(), fetchAllCourses()]);
    };

    const fetchProfile = async () => {
        try {
            const res = await fetch("/api/users/me/", { headers: authHeaders });
            if (res.status === 401) { navigate("/login"); return; }
            if (res.ok) {
                const d = await res.json();
                setProfile({ username: d.username, full_name: d.full_name || "", email: d.email || "", phone: d.phone || "", certificate_name: d.certificate_name || "" });
            }
        } catch { console.error("Profile fetch failed"); }
    };

    const fetchEnrollments = async () => {
        try {
            const res = await fetch("/api/enrollments/mine/", { headers: authHeaders });
            if (res.ok) setEnrollments(await res.json());
        } catch { console.error("Enrollments fetch failed"); }
    };

    const fetchVideoProgress = async () => {
        try {
            const res = await fetch("/api/video-progress/", { headers: authHeaders });
            if (res.ok) {
                const data = await res.json();
                setCompletedVideos(data.filter((p: any) => p.is_completed).map((p: any) => p.video));
            }
        } catch { console.error("Progress fetch failed"); }
    };

    const fetchAllCourses = async () => {
        try {
            const res = await fetch("/api/courses/");
            if (res.ok) setAllCourses(await res.json());
        } catch { console.error("Courses fetch failed"); }
    };

    const fetchComments = async (courseId: number) => {
        try {
            const res = await fetch(`/api/comments/?course_id=${courseId}`, { headers: authHeaders });
            if (res.ok) setComments(await res.json());
        } catch { }
    };

    /* ─── Actions ─── */
    const toggleVideoComplete = async (videoId: number) => {
        try {
            const res = await fetch("/api/video-progress/toggle/", {
                method: "POST",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ video_id: videoId }),
            });
            if (res.ok) {
                const data = await res.json();
                setCompletedVideos((prev) =>
                    data.is_completed ? [...prev, videoId] : prev.filter((id) => id !== videoId)
                );
            }
        } catch { toast({ variant: "destructive", title: t("studentDashboard.toast.errorTitle"), description: t("studentDashboard.toast.progressUpdateError") }); }
    };

    const downloadCertificate = async (courseId: number) => {
        try {
            const res = await fetch(`/api/courses/${courseId}/certificate/`, { headers: authHeaders });
            if (res.ok) {
                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `certificat_${courseId}.pdf`;
                a.click();
                window.URL.revokeObjectURL(url);
                toast({ title: t("studentDashboard.toast.certificateDownloadedTitle"), description: t("studentDashboard.toast.certificateDownloadedDesc") });
            } else {
                const err = await res.json();
                toast({ variant: "destructive", title: t("studentDashboard.toast.errorTitle"), description: err.error || t("studentDashboard.toast.certificateGenerationError") });
            }
        } catch { toast({ variant: "destructive", title: t("studentDashboard.toast.errorTitle"), description: t("studentDashboard.toast.networkErrorPeriod") }); }
    };

    const handleUpdateProfile = async () => {
        try {
            const res = await fetch("/api/users/me/", {
                method: "PATCH",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify(profile),
            });
            if (res.ok) toast({ title: t("studentDashboard.toast.profileUpdated") });
            else toast({ variant: "destructive", title: t("studentDashboard.toast.errorTitle"), description: t("studentDashboard.toast.profileUpdateGenericError") });
        } catch { toast({ variant: "destructive", title: t("studentDashboard.toast.networkErrorPeriod") }); }
    };



    const handlePostComment = async () => {
        const activeEnrollment = enrollments.find(e => e.id === activeEnrollmentId);
        if (!activeEnrollment || !newComment.trim()) return;
        try {
            const res = await fetch("/api/comments/", {
                method: "POST",
                headers: { ...authHeaders, "Content-Type": "application/json" },
                body: JSON.stringify({ course: activeEnrollment.course_details.id, content: newComment }),
            });
            if (res.ok) {
                setComments([await res.json(), ...comments]);
                setNewComment("");
            } else {
                await toastApiError(res);
            }
        } catch { toast({ variant: "destructive", title: t("studentDashboard.toast.networkErrorPeriod") }); }
    };

    /* ─── Helpers ─── */
    const calcProgress = (course: Course) => {
        if (!course.videos?.length) return 0;
        const done = course.videos.filter((v) => completedVideos.includes(v.id)).length;
        return Math.round((done / course.videos.length) * 100);
    };

    const formatDuration = (sec: number) => {
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        return h > 0 ? `${h}h ${m}m` : `${m} min`;
    };

    const formatPrice = (p: string) => parseFloat(p).toLocaleString("fr-DZ");

    const enrolledCourseIds = new Set(enrollments.map((e) => e.course_details.id));

    const catalogueCourses = allCourses.filter(
        (c) =>
            !enrolledCourseIds.has(c.id) &&
            (catalogueSearch === "" ||
                c.title.toLowerCase().includes(catalogueSearch.toLowerCase()) ||
                c.description?.toLowerCase().includes(catalogueSearch.toLowerCase()))
    );

    const activeEnrollment = enrollments.find((e) => e.id === activeEnrollmentId);
    const activeVideo = activeEnrollment?.course_details.videos?.find((v) => v.id === activeVideoId);

    const openPlayer = (enrollment: Enrollment) => {
        setActiveEnrollmentId(enrollment.id);
        // Continue where the student left off: first unfinished lesson (else the first one).
        const ordered = orderLessons(enrollment.course_details.videos, enrollment.course_details.modules);
        const next = ordered.find((v) => !completedVideos.includes(v.id)) ?? ordered[0];
        setActiveVideoId(next?.id ?? null);
        fetchComments(enrollment.course_details.id);
    };

    const handleVideoEnded = () => {
        if (!activeVideo) return;
        if (!completedVideos.includes(activeVideo.id)) {
            toggleVideoComplete(activeVideo.id);
        }
        // Auto-advance to next video
        const videos = activeEnrollment ? orderLessons(activeEnrollment.course_details.videos, activeEnrollment.course_details.modules) : [];
        const idx = videos.findIndex((v) => v.id === activeVideo.id);
        if (idx < videos.length - 1) {
            setActiveVideoId(videos[idx + 1].id);
        }
    };

    /* ─────────────── Player Screen ─────────────── */
    if (activeEnrollment && activeVideo) {
        const course = activeEnrollment.course_details;
        const sortedVideos = orderLessons(course.videos, course.modules);
        const progress = calcProgress(course);
        const fullName = profile.full_name.trim() || profile.username;

        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Navbar />
                <main id="main-content" tabIndex={-1} className="flex-1 pt-16 flex flex-col">

                    {/* Top bar */}
                    <div className="border-b border-border px-4 py-3 flex items-center gap-4 bg-card/80 backdrop-blur-sm sticky top-16 z-30">
                        <Button variant="ghost" size="sm" onClick={() => { setActiveEnrollmentId(null); setActiveVideoId(null); }} className="gap-2">
                            <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" /> {t("studentDashboard.player.back")}
                        </Button>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate">{course.title}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <div className="h-2 w-16 sm:w-32 bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                            </div>
                            <span className="text-xs font-bold text-muted-foreground w-10">{progress}%</span>
                        </div>
                        {progress === 100 && (
                            <Button size="sm" className="gap-2 gradient-primary text-white border-0" onClick={() => downloadCertificate(course.id)}>
                                <Award className="w-4 h-4" /> {t("studentDashboard.player.certificate")}
                            </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)}>
                            {sidebarOpen ? <ChevronRight className="w-4 h-4 rtl:-scale-x-100" /> : <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" />}
                        </Button>
                    </div>

                    {/* Player + Sidebar */}
                    <div className="flex flex-1 overflow-hidden">
                        {/* Video area */}
                        <div className={`flex-1 min-w-0 flex flex-col overflow-y-auto p-4 md:p-6 gap-6 ${sidebarOpen ? "lg:pe-3" : ""}`}>
                            <SecureVideoPlayer
                                video={activeVideo}
                                token={token}
                                username={fullName || profile.username}
                                onEnded={handleVideoEnded}
                                onAlmostDone={() => {
                                    if (!completedVideos.includes(activeVideo.id)) toggleVideoComplete(activeVideo.id);
                                }}
                            />

                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <h2 className="font-bold text-lg">{sortedVideos.findIndex((v) => v.id === activeVideo.id) + 1}. {activeVideo.title}</h2>
                                    {activeVideo.description && <p className="text-sm text-muted-foreground mt-1">{activeVideo.description}</p>}
                                    <span className="text-xs text-accent bg-accent/10 px-2 py-0.5 rounded mt-2 inline-block" dir="ltr">{formatDuration(activeVideo.duration_seconds)}</span>
                                </div>
                                <Button
                                    size="sm"
                                    variant={completedVideos.includes(activeVideo.id) ? "outline" : "default"}
                                    className={`shrink-0 gap-2 ${completedVideos.includes(activeVideo.id) ? "text-green-500 border-green-500 hover:bg-green-500/10" : ""}`}
                                    onClick={() => toggleVideoComplete(activeVideo.id)}
                                >
                                    {completedVideos.includes(activeVideo.id) ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                                    {completedVideos.includes(activeVideo.id) ? t("studentDashboard.player.completed") : t("studentDashboard.player.markComplete")}
                                </Button>
                            </div>

                            <CourseFiles files={course.attachments} courseId={course.id} />

                            {/* On phones and tablets the lesson list sits under the video. */}
                            <section className="lg:hidden rounded-xl border border-border bg-card overflow-hidden" aria-labelledby="mobile-lessons-title">
                                <h3 id="mobile-lessons-title" className="px-4 pt-4 font-semibold text-base">
                                    {t("studentDashboard.player.modulesProgress", { done: sortedVideos.filter(v => completedVideos.includes(v.id)).length, total: sortedVideos.length })}
                                </h3>
                                <LessonList
                                    lessons={sortedVideos}
                                    modules={course.modules}
                                    completed={completedVideos}
                                    activeId={activeVideo.id}
                                    onSelect={(id) => { setActiveVideoId(id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                                    formatDuration={formatDuration}
                                />
                            </section>

                            {/* Comments */}
                            <div className="pt-6 border-t border-border space-y-6">
                                <h3 className="font-semibold text-base">{t("studentDashboard.player.discussionsTitle")}</h3>
                                <div className="flex gap-3">
                                    <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                                        {profile.full_name ? profile.full_name[0] : profile.username?.[0]?.toUpperCase()}
                                    </div>
                                    <div className="flex-1 flex flex-col gap-2">
                                        <textarea
                                            className="w-full min-h-[72px] p-3 text-sm rounded-lg border border-border bg-background resize-y"
                                            placeholder={t("studentDashboard.player.commentPlaceholder")}
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                        />
                                        <Button size="sm" className="self-end" onClick={handlePostComment}>{t("studentDashboard.player.post")}</Button>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    {comments.length === 0 ? (
                                        <p className="text-sm text-muted-foreground italic text-center py-4">{t("studentDashboard.player.noComments")}</p>
                                    ) : comments.map((c) => (
                                        <div key={c.id} className="flex gap-3">
                                            <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center font-bold text-sm shrink-0">
                                                {c.user_name[0].toUpperCase()}
                                            </div>
                                            <div>
                                                <div className="flex items-baseline gap-2 mb-1">
                                                    <span className="font-semibold text-sm">{c.user_name}</span>
                                                    <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString()}</span>
                                                </div>
                                                <p className="text-sm bg-card border border-border p-3 rounded-lg rounded-tl-none">{c.content}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Module Sidebar */}
                        {sidebarOpen && (
                            <aside className="w-80 shrink-0 border-s border-border bg-card/50 overflow-y-auto hidden lg:flex flex-col">
                                <div className="p-4 border-b border-border">
                                    <h3 className="font-semibold text-sm text-muted-foreground">
                                        {t("studentDashboard.player.modulesProgress", { done: sortedVideos.filter(v => completedVideos.includes(v.id)).length, total: sortedVideos.length })}
                                    </h3>
                                </div>
                                <LessonList
                                    lessons={sortedVideos}
                                    modules={course.modules}
                                    completed={completedVideos}
                                    activeId={activeVideo.id}
                                    onSelect={setActiveVideoId}
                                    formatDuration={formatDuration}
                                />
                            </aside>
                        )}
                    </div>
                </main>
            </div>
        );
    }

    /* ─────────────── Dashboard Screen ─────────────── */
    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Navbar />
            <main className="flex-1 container max-w-7xl mx-auto px-4 py-32">

                <div className="mb-10">
                    <h1 className="text-4xl md:text-5xl font-bold mb-3 tracking-tight">
                        {t("studentDashboard.header.titlePrefix")} <span className="text-accent">{t("studentDashboard.header.titleHighlight")}</span>
                    </h1>
                    <p className="text-muted-foreground text-lg">
                        {t("studentDashboard.header.greeting", { name: profile.full_name || profile.username })}
                    </p>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
                    <TabsList className="bg-muted/50 p-1 rounded-xl border border-border h-auto">
                        <TabsTrigger value="courses" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2 py-2.5">
                            <BookOpen className="w-4 h-4" /> {t("studentDashboard.tabs.courses")}
                            {enrollments.filter(e => e.is_approved).length > 0 && (
                                <Badge className="ml-1 h-5 px-1.5 text-xs">{enrollments.filter(e => e.is_approved).length}</Badge>
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="catalogue" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2 py-2.5">
                            <ShoppingBag className="w-4 h-4" /> {t("studentDashboard.tabs.catalogue")}
                        </TabsTrigger>
                        <TabsTrigger value="purchases" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2 py-2.5">
                            <Receipt className="w-4 h-4" /> {t("studentDashboard.tabs.purchases")}
                        </TabsTrigger>
                        <TabsTrigger value="profile" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2 py-2.5">
                            <UserCircle className="w-4 h-4" /> {t("studentDashboard.tabs.profile")}
                        </TabsTrigger>
                        <TabsTrigger value="messages" className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2 py-2.5">
                            <MessageCircle className="w-4 h-4" /> {t("studentDashboard.tabs.messages")}
                            {unreadTotal > 0 && (
                                <Badge className="ms-1 h-5 px-1.5 text-xs bg-primary text-white">{unreadTotal}</Badge>
                            )}
                        </TabsTrigger>
                    </TabsList>

                    {/* ── MY COURSES TAB ── */}
                    <TabsContent value="courses" className="animate-in fade-in-50 duration-300 space-y-4">
                        {enrollments.length === 0 ? (
                            <div className="text-center py-20 bg-card rounded-2xl border border-border">
                                <BookOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                                <p className="text-xl font-medium mb-2">{t("studentDashboard.courses.emptyTitle")}</p>
                                <p className="text-sm text-muted-foreground mb-6">{t("studentDashboard.courses.emptyDesc")}</p>
                                <Button onClick={() => setActiveTab("catalogue")}>
                                    {t("studentDashboard.courses.viewCatalogue")}
                                </Button>
                            </div>
                        ) : (
                            enrollments.map((enrollment) => {
                                const course = enrollment.course_details;
                                const progress = calcProgress(course);
                                const isComplete = progress === 100 && course.videos && course.videos.length > 0;

                                return (
                                    <div key={enrollment.id} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
                                        <div className="flex flex-col md:flex-row p-5 gap-5 items-center">
                                            {/* Thumbnail */}
                                            <div className="w-full md:w-44 h-28 rounded-xl overflow-hidden bg-muted flex-shrink-0 relative">
                                                {course.cover_image ? (
                                                    <img
                                                        src={course.cover_image.startsWith("http") ? course.cover_image : `${course.cover_image}`}
                                                        alt={course.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-primary/10">
                                                        <BookOpen className="w-9 h-9 text-primary/40" />
                                                    </div>
                                                )}
                                                {!enrollment.is_approved && (
                                                    <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
                                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-center px-2">{t("studentDashboard.courses.pending")}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 min-w-0 space-y-2">
                                                <div className="flex items-start gap-2 flex-wrap">
                                                    <h3 className="font-bold text-lg leading-tight">{course.title}</h3>
                                                    {isComplete && (
                                                        <Badge className="bg-green-500/10 text-green-500 border-green-500/30 shrink-0">
                                                            <Award className="w-3 h-3 mr-1" /> {t("studentDashboard.courses.completed")}
                                                        </Badge>
                                                    )}
                                                    {!enrollment.is_approved && (
                                                        <Badge variant="outline" className="text-orange-500 border-orange-500/30 shrink-0">{t("studentDashboard.courses.pending")}</Badge>
                                                    )}
                                                </div>
                                                <p className="text-sm text-muted-foreground line-clamp-2">{course.description}</p>
                                                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                                    <span className="flex items-center gap-1"><Video className="w-3.5 h-3.5 text-primary" /> {t("studentDashboard.courses.modulesCount", { count: course.videos?.length || 0 })}</span>
                                                    {course.category_details && (
                                                        <Badge variant="outline" className="text-xs">{course.category_details.name}</Badge>
                                                    )}
                                                </div>
                                                {/* Teacher info */}
                                                {course.teacher_details && (
                                                    <div className="flex items-center gap-2 pt-1">
                                                        <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                                                            <GraduationCap className="w-3.5 h-3.5 text-accent" />
                                                        </div>
                                                        <span className="text-xs text-muted-foreground">{t("studentDashboard.courses.teacherLabel")}</span>
                                                        <span className="text-xs font-semibold text-foreground">
                                                            {course.teacher_details.name}
                                                        </span>
                                                        <button
                                                            className="ms-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-primary border border-border hover:border-primary rounded-full px-2 py-0.5 transition-colors"
                                                            onClick={() => setActiveTab("messages")}
                                                        >
                                                            <MessageCircle className="w-3 h-3" /> {t("studentDashboard.courses.contact")}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Right panel */}
                                            <div className="w-full md:w-auto flex flex-col items-end gap-3 shrink-0">
                                                {enrollment.is_approved && (
                                                    <>
                                                        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                                                            <div className="w-32 h-2 bg-secondary rounded-full overflow-hidden">
                                                                <div
                                                                    className={`h-full transition-all duration-500 ${isComplete ? "bg-green-500" : "bg-primary"}`}
                                                                    style={{ width: `${progress}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-xs font-bold text-muted-foreground w-9 text-right">{progress}%</span>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            {isComplete && (
                                                                <Button size="sm" variant="outline" className="gap-2 text-green-500 border-green-500/40 hover:bg-green-500/10" onClick={() => downloadCertificate(course.id)}>
                                                                    <Download className="w-4 h-4" /> {t("studentDashboard.courses.certificate")}
                                                                </Button>
                                                            )}
                                                            <Button
                                                                size="sm"
                                                                className="gradient-primary text-white border-0 gap-2"
                                                                onClick={() => openPlayer(enrollment)}
                                                            >
                                                                <PlayCircle className="w-4 h-4" />
                                                                {progress > 0 ? t("studentDashboard.courses.continue") : t("studentDashboard.courses.start")}
                                                            </Button>
                                                        </div>
                                                    </>
                                                )}
                                                {!enrollment.is_approved && (
                                                    <Button disabled variant="outline" size="sm">{t("studentDashboard.courses.pendingApproval")}</Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </TabsContent>

                    {/* ── PURCHASES TAB ── */}
                    <TabsContent value="purchases" className="animate-in fade-in-50 duration-300">
                        <PurchaseHistory />
                    </TabsContent>

                    {/* ── CATALOGUE TAB ── */}
                    <TabsContent value="catalogue" className="animate-in fade-in-50 duration-300 space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="relative flex-1 max-w-md">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input
                                    className="pl-10"
                                    placeholder={t("studentDashboard.catalogue.searchPlaceholder")}
                                    value={catalogueSearch}
                                    onChange={(e) => setCatalogueSearch(e.target.value)}
                                />
                            </div>
                            <span className="text-sm text-muted-foreground">{t("studentDashboard.catalogue.resultsCount", { count: catalogueCourses.length })}</span>
                        </div>

                        {catalogueCourses.length === 0 ? (
                            <div className="text-center py-16 bg-card rounded-2xl border border-border">
                                <ShoppingBag className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                                <p className="font-medium text-lg">{t("studentDashboard.catalogue.emptyTitle")}</p>
                                <p className="text-sm text-muted-foreground mt-1">{t("studentDashboard.catalogue.emptyDesc")}</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {catalogueCourses.map((course) => (
                                    <div key={course.id} className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col">
                                        <div className="h-40 bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center relative overflow-hidden">
                                            {course.cover_image ? (
                                                <img src={course.cover_image.startsWith("http") ? course.cover_image : `${course.cover_image}`} alt={course.title} className="w-full h-full object-cover" />
                                            ) : (
                                                <BookOpen className="w-12 h-12 text-primary/40" />
                                            )}
                                            {course.category_details && (
                                                <Badge className="absolute top-3 left-3 bg-background/90 backdrop-blur text-foreground border border-border">
                                                    {course.category_details.name}
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="p-5 flex-1 flex flex-col">
                                            <h3 className="font-bold text-base mb-1 line-clamp-2">{course.title}</h3>
                                            <p className="text-sm text-muted-foreground line-clamp-2 flex-1 mb-4">{course.description}</p>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                                                <span className="flex items-center gap-1"><Video className="w-3 h-3 text-primary" /> {t("studentDashboard.courses.modulesCount", { count: course.videos?.length || 0 })}</span>
                                            </div>
                                            <div className="flex items-center justify-between pt-4 border-t border-border">
                                                <span className="font-bold text-lg">{formatPrice(course.price_dzd)} <span className="text-xs font-normal text-muted-foreground">DZD</span></span>
                                                <Button
                                                    size="sm"
                                                    className="gradient-primary text-white border-0"
                                                    onClick={() => navigate("/courses")}
                                                >
                                                    {t("studentDashboard.catalogue.buy")}
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </TabsContent>

                    {/* ── MESSAGES TAB: private conversation with Raouia ── */}
                    <TabsContent value="messages" className="animate-in fade-in-50 duration-300">
                        <StudentInbox />
                    </TabsContent>

                    {/* ── PROFILE TAB ── */}
                    <TabsContent value="profile" className="animate-in fade-in-50 duration-300">
                        <div className="max-w-2xl bg-card border border-border rounded-2xl p-8 shadow-sm">
                            <h2 className="text-2xl font-bold mb-6">{t("studentDashboard.profile.title")}</h2>
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">{t("studentDashboard.profile.fullNameLabel")}</label>
                                    <Input value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} placeholder={t("studentDashboard.profile.fullNamePlaceholder")} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">{t("studentDashboard.profile.usernameLabel")}</label>
                                    <Input value={profile.username} disabled className="bg-muted" />
                                    <p className="text-xs text-muted-foreground">{t("studentDashboard.profile.usernameHint")}</p>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">{t("studentDashboard.profile.emailLabel")}</label>
                                    <Input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder={t("studentDashboard.profile.emailPlaceholder")} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">{t("studentDashboard.profile.phoneLabel")}</label>
                                    <Input type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder={t("studentDashboard.profile.phonePlaceholder")} />
                                </div>
                                <div className="space-y-2 pt-2 border-t border-border">
                                    <label className="text-sm font-medium">{t("studentDashboard.profile.certificateNameLabel")}</label>
                                    <Input value={profile.certificate_name} onChange={(e) => setProfile({ ...profile, certificate_name: e.target.value })} placeholder={t("studentDashboard.profile.certificateNamePlaceholder")} />
                                    <p className="text-xs text-muted-foreground">{t("studentDashboard.profile.certificateNameHint")}</p>
                                </div>
                                <div className="pt-4">
                                    <Button onClick={handleUpdateProfile}>{t("studentDashboard.profile.save")}</Button>
                                </div>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </main>
            <Footer />
        </div>
    );
};

export default StudentDashboard;
