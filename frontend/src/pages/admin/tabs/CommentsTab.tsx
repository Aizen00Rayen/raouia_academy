// Admin dashboard section "comments" (extracted from AdminDashboard.tsx).
import { MessageSquare, CheckCheck, Reply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function CommentsTab() {
    const { courseComments, commentReplyDrafts, setCommentReplyDrafts, sendingReplyId, t, markCommentRead, markAllCommentsRead, sendCommentReply } = useAdminCtx();
    return (
        <TabsContent value="comments" className="mt-0 space-y-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" /> {t("adminDashboard.comments.heading")}
                </h2>
                <Button size="sm" variant="outline" onClick={markAllCommentsRead} className="gap-2">
                    <CheckCheck className="h-4 w-4" /> {t("adminDashboard.comments.markAllRead")}
                </Button>
            </div>
            {courseComments.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                    <MessageSquare className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-lg font-medium">{t("adminDashboard.comments.emptyTitle")}</p>
                    <p className="text-muted-foreground text-sm">{t("adminDashboard.comments.emptyDesc")}</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {courseComments.map((comment) => (
                        <div key={comment.id} className={`p-5 border rounded-xl space-y-3 transition-colors ${comment.is_read ? 'bg-muted/20 border-border' : 'bg-background/50 border-primary/30'}`}>
                            <div className="flex justify-between items-start gap-3">
                                <div>
                                    <div className="flex gap-2 items-center flex-wrap">
                                        <strong className="text-base font-semibold">{comment.user_name}</strong>
                                        {comment.user_role !== 'student' && (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 uppercase font-semibold">{comment.user_role}</span>
                                        )}
                                        {!comment.is_read && (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 uppercase font-semibold">{t("adminDashboard.comments.newBadge")}</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {t("adminDashboard.comments.onCourse")} <span className="font-medium text-foreground">{comment.course_title}</span> • {new Date(comment.created_at).toLocaleDateString()}
                                    </p>
                                </div>
                                {!comment.is_read && (
                                    <Button size="sm" variant="outline" onClick={() => markCommentRead(comment.id)} className="shrink-0 gap-1.5">
                                        <CheckCheck className="w-3.5 h-3.5" /> {t("adminDashboard.comments.markRead")}
                                    </Button>
                                )}
                            </div>
                            <div className="p-3 bg-card rounded-lg border border-border text-sm">
                                <p className="whitespace-pre-wrap">{comment.content}</p>
                            </div>

                            {comment.replies.length > 0 && (
                                <div className="pl-4 border-l-2 border-border space-y-2">
                                    {comment.replies.map(reply => (
                                        <div key={reply.id} className="p-3 bg-primary/5 rounded-lg border border-primary/10 text-sm">
                                            <div className="flex items-center gap-2 mb-1">
                                                <strong className="text-xs">{reply.user_name}</strong>
                                                {reply.user_role !== 'student' && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 uppercase font-semibold">{reply.user_role}</span>
                                                )}
                                                <span className="text-[10px] text-muted-foreground">{new Date(reply.created_at).toLocaleDateString()}</span>
                                            </div>
                                            <p className="whitespace-pre-wrap">{reply.content}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex gap-2 items-center pt-1">
                                <Input
                                    placeholder={t("adminDashboard.comments.replyPlaceholder")}
                                    value={commentReplyDrafts[comment.id] || ""}
                                    onChange={(e) => setCommentReplyDrafts(prev => ({ ...prev, [comment.id]: e.target.value }))}
                                    onKeyDown={(e) => { if (e.key === "Enter") sendCommentReply(comment); }}
                                    className="flex-1"
                                />
                                <Button
                                    size="sm"
                                    onClick={() => sendCommentReply(comment)}
                                    disabled={!commentReplyDrafts[comment.id]?.trim() || sendingReplyId === comment.id}
                                    className="gap-1.5 shrink-0"
                                >
                                    <Reply className="w-3.5 h-3.5" /> {t("adminDashboard.comments.reply")}
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </TabsContent>
    );
}
