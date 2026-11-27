// Extracted from AdminDashboard.tsx: state, data loading and actions.
import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { clearSession } from "@/lib/auth";
import { useUrlTab } from "@/lib/useUrlTab";
import type { DetailedStats } from "@/components/admin/StatsTab";
import { ADMIN_TABS, Book, BrandRequest, Category, Complaint, Coupon, Course, CourseComment, Payment, Stats, Teacher, User, UserDetail } from "./shared";

/** All admin dashboard state and actions, shared with the tab modules via context. */
export function useAdminDashboard() {
  const [activeTab, setActiveTab] = useUrlTab("/admin-dashboard", "overview", ADMIN_TABS);
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [brandRequests, setBrandRequests] = useState<BrandRequest[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [userDetail, setUserDetail] = useState<UserDetail | null>(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);

  const [courseComments, setCourseComments] = useState<CourseComment[]>([]);
  const [commentReplyDrafts, setCommentReplyDrafts] = useState<Record<number, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<number | null>(null);

  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: "", price: "", category: "", teacher: "", discount: "0", certificate_title: "" });
  const [courseCoverFile, setCourseCoverFile] = useState<File | null>(null);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryParentId, setNewCategoryParentId] = useState<string>("");

  const [isAddingBook, setIsAddingBook] = useState(false);
  const [newBook, setNewBook] = useState({ title: "", price: "", category: "", author: "", description: "" });
  const [bookCoverFile, setBookCoverFile] = useState<File | null>(null);
  const [bookPdfFile, setBookPdfFile] = useState<File | null>(null);
  const [editingBookId, setEditingBookId] = useState<number | null>(null);
  const [editBookData, setEditBookData] = useState({ title: "", price: "", category: "", author: "", description: "", discount: "0", admin_discount: "0" });
  const [editBookCoverFile, setEditBookCoverFile] = useState<File | null>(null);
  const [editBookPdfFile, setEditBookPdfFile] = useState<File | null>(null);

  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [editCourseData, setEditCourseData] = useState({ title: "", price: "", category: "", teacher: "", discount: "0", admin_discount: "0", certificate_title: "" });
  const [editCourseCoverFile, setEditCourseCoverFile] = useState<File | null>(null);

  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [newVideo, setNewVideo] = useState({ title: "", description: "", order: 1 });
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [draggedVideoId, setDraggedVideoId] = useState<number | null>(null);

  const [isAddingCoupon, setIsAddingCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
      code: "", description: "", discount_percent: "", scope: "all",
      valid_from: "", valid_until: "", max_uses: "0", is_active: true
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("admin_sidebar_collapsed") === "1");
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(() => {
      try {
          return JSON.parse(localStorage.getItem("admin_sidebar_collapsed_sections") || "{}");
      } catch {
          return {};
      }
  });

  const [grantCourseId, setGrantCourseId] = useState<string>("");
  const [isGranting, setIsGranting] = useState(false);

  const [detailedStats, setDetailedStats] = useState<DetailedStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const getHeaders = () => ({
      "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
      "Content-Type": "application/json"
  });

  useEffect(() => {
      const role = localStorage.getItem("user_role");
      const token = localStorage.getItem("access_token");

      if (!token || role !== "admin") {
          navigate("/admin-login");
          return;
      }
      fetchAllData();
  }, [navigate]);

  useEffect(() => {
      localStorage.setItem("admin_sidebar_collapsed", sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  useEffect(() => {
      localStorage.setItem("admin_sidebar_collapsed_sections", JSON.stringify(collapsedSections));
  }, [collapsedSections]);

  useEffect(() => {
      if (activeTab !== "stats" || detailedStats) return;
      const fetchStats = async () => {
          setStatsLoading(true);
          try {
              const res = await fetch("/api/admin/stats/detailed/", { headers: getHeaders() });
              if (handleAuthError(res)) return;
              if (res.ok) setDetailedStats(await res.json());
          } finally {
              setStatsLoading(false);
          }
      };
      fetchStats();
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, detailedStats]);

  const handleAuthError = (res: Response) => {
      if (res.status === 401) {
          clearSession();
          toast({ variant: "destructive", title: t("adminDashboard.toasts.sessionExpiredTitle"), description: t("adminDashboard.toasts.sessionExpiredDesc") });
          navigate("/admin-login");
          return true;
      }
      return false;
  };

  const fetchAllData = async () => {
      setLoading(true);
      try {
          const getRes = async (url: string) => {
              try {
                  const res = await fetch(url, { headers: getHeaders() });
                  if (handleAuthError(res)) return null;
                  if (res.ok) return await res.json();
              } catch (e) {
                  console.error("Failed to fetch", url, e);
              }
              return null;
          };

          const [statsData, usersData, coursesData, catsData, brandData, paymentsData, teachersData, booksData, couponsData, complaintsData] = await Promise.all([
              getRes("/api/stats/"),
              getRes("/api/users/"),
              getRes("/api/courses/"),
              getRes("/api/categories/"),
              getRes("/api/admin/brand-requests/"),
              getRes("/api/payment/admin-payments/"),
              getRes("/api/teachers/"),
              getRes("/api/books/"),
              getRes("/api/payment/coupons/"),
              getRes("/api/complaints/"),
          ]);

          if (statsData) setStats(statsData);
          if (usersData) setUsers(Array.isArray(usersData) ? usersData : usersData.results || []);
          if (coursesData) setCourses(Array.isArray(coursesData) ? coursesData : coursesData.results || []);
          if (catsData) setCategories(Array.isArray(catsData) ? catsData : catsData.results || []);
          if (brandData) setBrandRequests(Array.isArray(brandData) ? brandData : brandData.results || []);
          if (paymentsData) setPayments(Array.isArray(paymentsData) ? paymentsData : paymentsData.results || []);
          if (teachersData) setTeachers(Array.isArray(teachersData) ? teachersData : teachersData.results || []);
          if (booksData) setBooks(Array.isArray(booksData) ? booksData : booksData.results || []);
          if (couponsData) setCoupons(Array.isArray(couponsData) ? couponsData : couponsData.results || []);
          if (complaintsData) setComplaints(Array.isArray(complaintsData) ? complaintsData : complaintsData.results || []);
          fetchComments();
      } catch (error) {
          console.error("Error fetching data", error);
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.loadErrorDesc") });
      } finally {
          setLoading(false);
      }
  };

  const approveUser = async (userId: number) => {
      try {
          const response = await fetch(`/api/users/${userId}/approve/`, {
              method: "PATCH",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setUsers(users.map(u => u.id === userId ? { ...u, is_approved: true } : u));
              if (stats) setStats({ ...stats, pending_users: stats.pending_users - 1 });
              toast({ title: t("adminDashboard.toasts.userApprovedTitle"), description: t("adminDashboard.toasts.userApprovedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.approveErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const deleteUser = async (userId: number) => {
      console.log("Attempting to delete user:", userId);
      try {
          console.log("Sending DELETE request to:", `/api/users/${userId}/delete/`);
          const response = await fetch(`/api/users/${userId}/delete/`, {
              method: "DELETE",
              headers: getHeaders()
          });
          console.log("Delete response status:", response.status, response.ok);
          if (handleAuthError(response)) return;
          if (response.ok) {
              setUsers(users.filter(u => u.id !== userId));
              if (stats) setStats({ ...stats, total_users: stats.total_users - 1 });
              toast({ title: t("adminDashboard.toasts.userDeletedTitle"), description: t("adminDashboard.toasts.userDeletedDesc") });
          } else {
              const errData = await response.text();
              console.error("Delete failed. Error data:", errData);
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.userDeleteErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const openUserDetail = async (userId: number) => {
      setSelectedUserId(userId);
      setUserDetail(null);
      setUserDetailLoading(true);
      try {
          const response = await fetch(`/api/users/${userId}/detail/`, { headers: getHeaders() });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setUserDetail(await response.json());
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.userDetailErrorDesc") });
          }
      } catch {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      } finally {
          setUserDetailLoading(false);
      }
  };

  const grantCourseAccess = async () => {
      if (!selectedUserId || !grantCourseId) return;
      setIsGranting(true);
      try {
          const response = await fetch("/api/enrollments/grant/", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ student_id: selectedUserId, course_id: Number(grantCourseId) }),
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              toast({ title: t("adminDashboard.userDetail.grantSuccessTitle"), description: t("adminDashboard.userDetail.grantSuccessDesc") });
              setGrantCourseId("");
              await openUserDetail(selectedUserId);
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.userDetail.grantErrorDesc") });
          }
      } catch {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      } finally {
          setIsGranting(false);
      }
  };

  const fetchComments = async () => {
      try {
          const response = await fetch("/api/comments/", { headers: getHeaders() });
          if (handleAuthError(response)) return;
          if (response.ok) setCourseComments(await response.json());
      } catch { /* silent */ }
  };

  const markCommentRead = async (commentId: number) => {
      try {
          const response = await fetch(`/api/comments/${commentId}/mark_read/`, { method: "POST", headers: getHeaders() });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setCourseComments(prev => prev.map(c => c.id === commentId ? { ...c, is_read: true } : c));
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };

  const markAllCommentsRead = async () => {
      try {
          const response = await fetch("/api/comments/mark_all_read/", { method: "POST", headers: getHeaders() });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setCourseComments(prev => prev.map(c => ({ ...c, is_read: true, replies: c.replies.map(r => ({ ...r, is_read: true })) })));
              toast({ title: t("adminDashboard.toasts.allCommentsReadDesc") });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };

  const sendCommentReply = async (comment: CourseComment) => {
      const content = (commentReplyDrafts[comment.id] || "").trim();
      if (!content) return;
      setSendingReplyId(comment.id);
      try {
          const response = await fetch("/api/comments/", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ course: comment.course, content, parent: comment.id })
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const reply = await response.json();
              setCourseComments(prev => prev.map(c => c.id === comment.id ? { ...c, replies: [...c.replies, reply] } : c));
              setCommentReplyDrafts(prev => ({ ...prev, [comment.id]: "" }));
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.replyErrorDesc") });
          }
      } catch {
          toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") });
      } finally {
          setSendingReplyId(null);
      }
  };

  const handleAddCategory = async () => {
      if (!newCategoryName) return;
      try {
          const bodyData: any = { name: newCategoryName };
          if (newCategoryParentId) {
              bodyData.parent = parseInt(newCategoryParentId, 10);
          }

          const response = await fetch("/api/categories/", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify(bodyData)
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const newCat = await response.json();
              if (newCat.parent) {
                  const addCatRecursive = (cats: Category[]): Category[] => {
                      return cats.map(c => {
                          if (c.id === newCat.parent) {
                              return { ...c, subcategories: [...(c.subcategories || []), newCat] };
                          }
                          return {
                              ...c,
                              subcategories: c.subcategories ? addCatRecursive(c.subcategories) : []
                          };
                      });
                  };
                  setCategories(addCatRecursive(categories));
              } else {
                  setCategories([...categories, newCat]);
              }
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.categoryAddedDesc") });
              setNewCategoryName("");
              setNewCategoryParentId("");
              setIsAddingCategory(false);
          } else {
              const err = await response.json();
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: err.name ? t("adminDashboard.toasts.categoryFieldError", { error: err.name[0] }) : t("adminDashboard.toasts.categoryAddErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const deleteCategory = async (id: number) => {
      try {
          const response = await fetch(`/api/categories/${id}/`, {
              method: "DELETE",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              // Remove from local state (recursive removal logic)
              const removeCat = (cats: Category[]): Category[] => {
                  return cats.filter(c => c.id !== id).map(c => ({
                      ...c,
                      subcategories: c.subcategories ? removeCat(c.subcategories) : []
                  }));
              };
              setCategories(removeCat(categories));
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.categoryDeletedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.categoryDeleteErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const handleAddCourse = async () => {
      if (!newCourse.title || !newCourse.price) return;

      const formData = new FormData();
      formData.append("title", newCourse.title);
      formData.append("price_dzd", newCourse.price);
      formData.append("description", t("adminDashboard.courses.defaultDescription"));
      formData.append("duration", "0h");
      if (newCourse.certificate_title) formData.append("certificate_title", newCourse.certificate_title);
      if (newCourse.teacher) formData.append("teacher", newCourse.teacher);
      if (newCourse.category) {
          formData.append("category", newCourse.category);
      }
      if (courseCoverFile) {
          formData.append("cover_image", courseCoverFile);
      }

      try {
          const response = await fetch("/api/courses/", {
              method: "POST",
              headers: {
                  "Authorization": `Bearer ${localStorage.getItem("access_token")}`
              },
              body: formData
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setCourses([...courses, await response.json()]);
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.courseAddedDesc") });
              setNewCourse({ title: "", price: "", category: "", teacher: "", discount: "0", certificate_title: "" });
              setCourseCoverFile(null);
              setIsAddingCourse(false);
          } else {
              const err = await response.json();
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.dataCheckError", { error: JSON.stringify(err) }) });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const deleteCourse = async (id: number) => {
      try {
          const response = await fetch(`/api/courses/${id}/`, {
              method: "DELETE",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setCourses(courses.filter(c => c.id !== id));
              if (expandedCourseId === id) setExpandedCourseId(null);
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.courseDeletedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.courseDeleteErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const handleEditClick = (e: React.MouseEvent, course: Course) => {
      e.stopPropagation();
      setEditingCourseId(course.id);
      setEditCourseData({
          title: course.title,
          price: course.price_dzd,
          category: course.category ? course.category.toString() : "",
          teacher: course.teacher ? course.teacher.toString() : "",
          discount: (course.discount_percent || 0).toString(),
          admin_discount: (course.admin_discount_percent || 0).toString(),
          certificate_title: course.certificate_title || ""
      });
      setEditCourseCoverFile(null);
  };

  const handleUpdateCourse = async () => {
      if (!editingCourseId || !editCourseData.title || !editCourseData.price) return;

      const formData = new FormData();
      formData.append("title", editCourseData.title);
      formData.append("price_dzd", editCourseData.price);
      formData.append("discount_percent", editCourseData.discount || "0");
      formData.append("admin_discount_percent", editCourseData.admin_discount || "0");
      formData.append("certificate_title", editCourseData.certificate_title || "");
      if (editCourseData.teacher) {
          formData.append("teacher", editCourseData.teacher);
      } else {
          formData.append("teacher", "");  // clear teacher
      }
      if (editCourseData.category) {
          formData.append("category", editCourseData.category);
      } else {
          formData.append("category", ""); // clear category
      }
      if (editCourseCoverFile) {
          formData.append("cover_image", editCourseCoverFile);
      }

      try {
          const response = await fetch(`/api/courses/${editingCourseId}/`, {
              method: "PATCH",
              headers: {
                  "Authorization": `Bearer ${localStorage.getItem("access_token")}`
              },
              body: formData
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updatedCourse = await response.json();
              setCourses(courses.map(c => c.id === editingCourseId ? { ...c, ...updatedCourse, videos: c.videos } : c));
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.courseUpdatedDesc") });
              setEditingCourseId(null);
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.courseUpdateErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const handleUploadVideo = async (courseId: number) => {
      if (!newVideo.title || !videoFile) return;
      setIsUploadingVideo(true);

      // 1. Extract video duration using hidden video element
      const videoElement = document.createElement('video');
      videoElement.preload = 'metadata';
      videoElement.src = URL.createObjectURL(videoFile);

      videoElement.onloadedmetadata = async () => {
          window.URL.revokeObjectURL(videoElement.src);
          const durationInSeconds = Math.round(videoElement.duration);

          const formData = new FormData();
          formData.append("course", courseId.toString());
          formData.append("title", newVideo.title);
          formData.append("description", newVideo.description);
          formData.append("video_file", videoFile);
          formData.append("duration_seconds", durationInSeconds.toString());
          formData.append("order", newVideo.order.toString());

          try {
              const response = await fetch("/api/video-lessons/", {
                  method: "POST",
                  headers: {
                      "Authorization": `Bearer ${localStorage.getItem("access_token")}`
                  },
                  body: formData
              });
              if (handleAuthError(response)) { setIsUploadingVideo(false); return; }
              if (response.ok) {
                  const addedVideo = await response.json();
                  setCourses(courses.map(c => c.id === courseId ? {
                      ...c,
                      videos: [...(c.videos || []), addedVideo]
                  } : c));
                  toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.videoAddedDesc") });
                  setNewVideo({ title: "", description: "", order: (c => (c.videos?.length || 0) + 2)(courses.find(c => c.id === courseId) as Course) });
                  setVideoFile(null);
              } else {
                  toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoUploadErrorDesc") });
              }
          } catch (error) {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoUploadNetworkErrorDesc") });
          } finally {
              setIsUploadingVideo(false);
          }
      };

      videoElement.onerror = () => {
          setIsUploadingVideo(false);
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoDurationErrorDesc") });
      };
  };

  const deleteVideo = async (videoId: number, courseId: number) => {
      try {
          const response = await fetch(`/api/video-lessons/${videoId}/`, {
              method: "DELETE",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setCourses(courses.map(c => c.id === courseId ? {
                  ...c,
                  videos: c.videos?.filter(v => v.id !== videoId) || []
              } : c));
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.videoDeletedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoDeleteErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const approveCourse = async (courseId: number) => {
      try {
          const response = await fetch(`/api/courses/${courseId}/approve/`, {
              method: "POST",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updated = await response.json();
              setCourses(courses.map(c => c.id === courseId ? updated : c));
              toast({ title: t("adminDashboard.toasts.courseApprovedTitle"), description: t("adminDashboard.toasts.courseApprovedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.courseApproveErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const rejectCourse = async (courseId: number) => {
      const reason = window.prompt(t("adminDashboard.prompts.rejectCourseReason"));
      if (reason === null) return; // User cancelled prompt
      try {
          const response = await fetch(`/api/courses/${courseId}/reject/`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ reason })
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updated = await response.json();
              setCourses(courses.map(c => c.id === courseId ? updated : c));
              toast({ title: t("adminDashboard.toasts.courseRejectedTitle"), description: t("adminDashboard.toasts.courseRejectedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.courseRejectErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const approveVideo = async (videoId: number, courseId: number) => {
      try {
          const response = await fetch(`/api/video-lessons/${videoId}/approve/`, {
              method: "POST",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updatedVideo = await response.json();
              setCourses(courses.map(c => c.id === courseId ? {
                  ...c, videos: c.videos?.map(v => v.id === videoId ? updatedVideo : v)
              } : c));
              toast({ title: t("adminDashboard.toasts.videoApprovedTitle"), description: t("adminDashboard.toasts.videoApprovedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoApproveErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const rejectVideo = async (videoId: number, courseId: number) => {
      try {
          const response = await fetch(`/api/video-lessons/${videoId}/reject/`, {
              method: "POST",
              headers: getHeaders(),
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updatedVideo = await response.json();
              setCourses(courses.map(c => c.id === courseId ? {
                  ...c, videos: c.videos?.map(v => v.id === videoId ? updatedVideo : v)
              } : c));
              toast({ title: t("adminDashboard.toasts.videoRejectedTitle"), description: t("adminDashboard.toasts.videoRejectedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.videoRejectErrorDesc") });
          }
      } catch (error) {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const setPreviewVideo = async (videoId: number, courseId: number, isPreview: boolean) => {
      try {
          const endpoint = isPreview ? 'set_preview' : 'unset_preview';
          const response = await fetch(`/api/video-lessons/${videoId}/${endpoint}/`, {
              method: "POST",
              headers: getHeaders(),
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updatedVideo = await response.json();
              setCourses(courses.map(c => c.id === courseId ? {
                  ...c, videos: c.videos?.map(v => {
                      if (isPreview) return v.id === videoId ? updatedVideo : { ...v, is_free_preview: false };
                      return v.id === videoId ? updatedVideo : v;
                  })
              } : c));
              toast({ title: isPreview ? t("adminDashboard.toasts.previewSetTitle") : t("adminDashboard.toasts.previewUnsetTitle"), description: isPreview ? t("adminDashboard.toasts.previewSetDesc") : t("adminDashboard.toasts.previewUnsetDesc") });
          }
      } catch {
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  const handleVideoDrop = async (e: React.DragEvent, targetVideoId: number, courseId: number) => {
      e.preventDefault();
      if (!draggedVideoId || draggedVideoId === targetVideoId) return;

      const course = courses.find(c => c.id === courseId);
      if (!course || !course.videos) return;

      // Clone and sort current videos by order
      const sortedVideos = [...course.videos].sort((a, b) => a.order - b.order);
      const draggedIndex = sortedVideos.findIndex(v => v.id === draggedVideoId);
      const targetIndex = sortedVideos.findIndex(v => v.id === targetVideoId);

      if (draggedIndex === -1 || targetIndex === -1) return;

      // Reorder array
      const [draggedVideo] = sortedVideos.splice(draggedIndex, 1);
      sortedVideos.splice(targetIndex, 0, draggedVideo);

      // Update orders to match new array positions
      const updatedVideos = sortedVideos.map((v, index) => ({
          ...v,
          order: index + 1
      }));

      // Optimistically update UI
      setCourses(courses.map(c => c.id === courseId ? { ...c, videos: updatedVideos } : c));
      setDraggedVideoId(null);

      // Send bulk update to backend
      try {
          const updates = updatedVideos.map(({ id, order }) => ({ id, order }));
          const response = await fetch("/api/video-lessons/reorder/", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ updates })
          });

          if (handleAuthError(response)) return;
          if (!response.ok) {
              // Revert if failed
              setCourses([...courses]);
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.reorderErrorDesc") });
          } else {
              toast({ title: t("adminDashboard.toasts.reorderSuccessTitle"), description: t("adminDashboard.toasts.reorderSuccessDesc") });
          }
      } catch (error) {
          setCourses([...courses]);
          toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") });
      }
  };

  // Helper function to format duration string
  const formatDuration = (totalSeconds: number) => {
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      if (hours > 0) return t("adminDashboard.courses.durationHoursMinutes", { hours, minutes });
      return t("adminDashboard.courses.durationMinutes", { minutes });
  };

  const handleAddBook = async () => {
      if (!newBook.title || !newBook.price) return;
      const formData = new FormData();
      formData.append("title", newBook.title);
      formData.append("price_dzd", newBook.price);
      formData.append("description", newBook.description);
      formData.append("author", newBook.author);
      if (newBook.category) formData.append("category", newBook.category);
      if (bookCoverFile) formData.append("cover_image", bookCoverFile);
      if (bookPdfFile) formData.append("book_file", bookPdfFile);
      try {
          const response = await fetch("/api/books/", {
              method: "POST",
              headers: { "Authorization": `Bearer ${localStorage.getItem("access_token")}` },
              body: formData
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setBooks([await response.json(), ...books]);
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.bookAddedDesc") });
              setNewBook({ title: "", price: "", category: "", author: "", description: "" });
              setBookCoverFile(null); setBookPdfFile(null); setIsAddingBook(false);
          } else {
              const err = await response.json();
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.dataCheckError", { error: JSON.stringify(err) }) });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") }); }
  };

  const handleUpdateBook = async () => {
      if (!editingBookId || !editBookData.title || !editBookData.price) return;
      const formData = new FormData();
      formData.append("title", editBookData.title);
      formData.append("price_dzd", editBookData.price);
      formData.append("discount_percent", editBookData.discount || "0");
      formData.append("admin_discount_percent", editBookData.admin_discount || "0");
      formData.append("description", editBookData.description);
      formData.append("author", editBookData.author);
      if (editBookData.category) formData.append("category", editBookData.category);
      else formData.append("category", "");
      if (editBookCoverFile) formData.append("cover_image", editBookCoverFile);
      if (editBookPdfFile) formData.append("book_file", editBookPdfFile);
      try {
          const response = await fetch(`/api/books/${editingBookId}/`, {
              method: "PATCH",
              headers: { "Authorization": `Bearer ${localStorage.getItem("access_token")}` },
              body: formData
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              const updated = await response.json();
              setBooks(books.map(b => b.id === editingBookId ? { ...b, ...updated } : b));
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.bookUpdatedDesc") });
              setEditingBookId(null);
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.bookUpdateErrorDesc") });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") }); }
  };

  const deleteBook = async (id: number) => {
      try {
          const response = await fetch(`/api/books/${id}/`, {
              method: "DELETE",
              headers: getHeaders()
          });
          if (handleAuthError(response)) return;
          if (response.ok) {
              setBooks(books.filter(b => b.id !== id));
              toast({ title: t("adminDashboard.common.success"), description: t("adminDashboard.toasts.bookDeletedDesc") });
          } else {
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.toasts.bookDeleteErrorDesc") });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.common.networkError") }); }
  };

  const pendingUsers = users.filter(u => !u.is_approved);
  const approvedUsers = users.filter(u => u.is_approved);
  const totalRevenue = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + parseFloat(p.amount || '0'), 0);

  const handleAddCoupon = async () => {
      if (!newCoupon.code || !newCoupon.discount_percent || !newCoupon.valid_from || !newCoupon.valid_until) return;
      try {
          const res = await fetch("/api/payment/coupons/", {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({
                  code: newCoupon.code.toUpperCase(),
                  description: newCoupon.description,
                  discount_percent: parseInt(newCoupon.discount_percent),
                  scope: newCoupon.scope,
                  valid_from: newCoupon.valid_from,
                  valid_until: newCoupon.valid_until,
                  max_uses: parseInt(newCoupon.max_uses),
                  is_active: newCoupon.is_active,
              })
          });
          if (handleAuthError(res)) return;
          if (res.ok) {
              const created = await res.json();
              setCoupons([created, ...coupons]);
              setNewCoupon({ code: "", description: "", discount_percent: "", scope: "all", valid_from: "", valid_until: "", max_uses: "0", is_active: true });
              setIsAddingCoupon(false);
              toast({ title: t("adminDashboard.toasts.couponCreatedTitle"), description: t("adminDashboard.toasts.couponCreatedDesc", { code: created.code }) });
          } else {
              const err = await res.json();
              toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: JSON.stringify(err) });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };

  const deleteCoupon = async (id: number) => {
      try {
          const res = await fetch(`/api/payment/coupons/${id}/`, { method: "DELETE", headers: getHeaders() });
          if (handleAuthError(res)) return;
          if (res.ok) {
              setCoupons(coupons.filter(c => c.id !== id));
              toast({ title: t("adminDashboard.toasts.couponDeletedTitle"), description: t("adminDashboard.toasts.couponDeletedDesc") });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };

  const toggleCoupon = async (coupon: Coupon) => {
      try {
          const res = await fetch(`/api/payment/coupons/${coupon.id}/`, {
              method: "PATCH",
              headers: getHeaders(),
              body: JSON.stringify({ is_active: !coupon.is_active })
          });
          if (handleAuthError(res)) return;
          if (res.ok) {
              const updated = await res.json();
              setCoupons(coupons.map(c => c.id === coupon.id ? { ...c, is_active: updated.is_active } : c));
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };

  const resolveComplaint = async (id: number) => {
      try {
          const res = await fetch(`/api/complaints/${id}/resolve/`, {
              method: "POST",
              headers: getHeaders()
          });
          if (handleAuthError(res)) return;
          if (res.ok) {
              const updated = await res.json();
              setComplaints(complaints.map(c => c.id === id ? updated : c));
              toast({ title: t("adminDashboard.toasts.complaintResolvedTitle"), description: t("adminDashboard.toasts.complaintResolvedDesc") });
          }
      } catch { toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle") }); }
  };


  return {
    activeTab,
    setActiveTab,
    stats,
    setStats,
    users,
    setUsers,
    courses,
    setCourses,
    categories,
    setCategories,
    teachers,
    setTeachers,
    brandRequests,
    setBrandRequests,
    payments,
    setPayments,
    books,
    setBooks,
    coupons,
    setCoupons,
    complaints,
    setComplaints,
    loading,
    setLoading,
    selectedUserId,
    setSelectedUserId,
    userDetail,
    setUserDetail,
    userDetailLoading,
    setUserDetailLoading,
    courseComments,
    setCourseComments,
    commentReplyDrafts,
    setCommentReplyDrafts,
    sendingReplyId,
    setSendingReplyId,
    isAddingCourse,
    setIsAddingCourse,
    newCourse,
    setNewCourse,
    courseCoverFile,
    setCourseCoverFile,
    isAddingCategory,
    setIsAddingCategory,
    newCategoryName,
    setNewCategoryName,
    newCategoryParentId,
    setNewCategoryParentId,
    isAddingBook,
    setIsAddingBook,
    newBook,
    setNewBook,
    bookCoverFile,
    setBookCoverFile,
    bookPdfFile,
    setBookPdfFile,
    editingBookId,
    setEditingBookId,
    editBookData,
    setEditBookData,
    editBookCoverFile,
    setEditBookCoverFile,
    editBookPdfFile,
    setEditBookPdfFile,
    editingCourseId,
    setEditingCourseId,
    editCourseData,
    setEditCourseData,
    editCourseCoverFile,
    setEditCourseCoverFile,
    expandedCourseId,
    setExpandedCourseId,
    isUploadingVideo,
    setIsUploadingVideo,
    newVideo,
    setNewVideo,
    videoFile,
    setVideoFile,
    draggedVideoId,
    setDraggedVideoId,
    isAddingCoupon,
    setIsAddingCoupon,
    newCoupon,
    setNewCoupon,
    sidebarCollapsed,
    setSidebarCollapsed,
    collapsedSections,
    setCollapsedSections,
    grantCourseId,
    setGrantCourseId,
    isGranting,
    setIsGranting,
    detailedStats,
    setDetailedStats,
    statsLoading,
    setStatsLoading,
    navigate,
    toast,
    t,
    getHeaders,
    handleAuthError,
    fetchAllData,
    approveUser,
    deleteUser,
    openUserDetail,
    grantCourseAccess,
    fetchComments,
    markCommentRead,
    markAllCommentsRead,
    sendCommentReply,
    handleAddCategory,
    deleteCategory,
    handleAddCourse,
    deleteCourse,
    handleEditClick,
    handleUpdateCourse,
    handleUploadVideo,
    deleteVideo,
    approveCourse,
    rejectCourse,
    approveVideo,
    rejectVideo,
    setPreviewVideo,
    handleVideoDrop,
    formatDuration,
    handleAddBook,
    handleUpdateBook,
    deleteBook,
    pendingUsers,
    approvedUsers,
    totalRevenue,
    handleAddCoupon,
    deleteCoupon,
    toggleCoupon,
    resolveComplaint,
  };
}

export type AdminDashboardState = ReturnType<typeof useAdminDashboard>;

export const AdminContext = createContext<AdminDashboardState | null>(null);

export function useAdminCtx(): AdminDashboardState {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdminCtx must be used inside <AdminContext.Provider>");
  return ctx;
}
