// Admin dashboard section "books" (extracted from AdminDashboard.tsx).
import { BookOpen, Trash2, Plus, X, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";
import { renderCategoryOptions } from "../shared";
import { useAdminCtx } from "../useAdminDashboard";

export default function BooksTab() {
    const { categories, books, isAddingBook, setIsAddingBook, newBook, setNewBook, setBookCoverFile, setBookPdfFile, editingBookId, setEditingBookId, editBookData, setEditBookData, setEditBookCoverFile, setEditBookPdfFile, t, handleAddBook, handleUpdateBook, deleteBook } = useAdminCtx();
    return (
        <TabsContent value="books" className="mt-0">
            <section>
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-semibold flex items-center gap-2">
                        <BookOpen className="h-5 w-5 text-primary" /> {t("adminDashboard.books.heading")}
                    </h2>
                    <Button size="sm" onClick={() => setIsAddingBook(!isAddingBook)} className="gradient-primary text-white border-0 gap-2">
                        {isAddingBook ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        {isAddingBook ? t("adminDashboard.books.cancel") : t("adminDashboard.books.addBook")}
                    </Button>
                </div>

                {isAddingBook && (
                    <div className="grid gap-3 mb-6 p-4 border border-border rounded-lg bg-card max-w-lg">
                        <Input autoFocus placeholder={t("adminDashboard.books.titlePlaceholder")} value={newBook.title} onChange={e => setNewBook({ ...newBook, title: e.target.value })} />
                        <Input placeholder={t("adminDashboard.books.authorPlaceholder")} value={newBook.author} onChange={e => setNewBook({ ...newBook, author: e.target.value })} />
                        <Input placeholder={t("adminDashboard.books.pricePlaceholder")} type="number" value={newBook.price} onChange={e => setNewBook({ ...newBook, price: e.target.value })} />
                        <Input placeholder={t("adminDashboard.books.descriptionPlaceholder")} value={newBook.description} onChange={e => setNewBook({ ...newBook, description: e.target.value })} />
                        <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                            value={newBook.category}
                            onChange={e => setNewBook({ ...newBook, category: e.target.value })}
                        >
                            <option value="">{t("adminDashboard.books.categoryDefaultOption")}</option>
                            {renderCategoryOptions(categories)}
                        </select>
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.coverImageLabel")}</span>
                            <Input type="file" accept="image/*" onChange={e => setBookCoverFile(e.target.files?.[0] || null)} />
                        </div>
                        <div className="space-y-1">
                            <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.pdfFileLabel")}</span>
                            <Input type="file" accept="application/pdf" onChange={e => setBookPdfFile(e.target.files?.[0] || null)} />
                        </div>
                        <Button size="sm" onClick={handleAddBook} disabled={!newBook.title || !newBook.price} className="w-full">{t("adminDashboard.books.saveBook")}</Button>
                    </div>
                )}

                {books.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">{t("adminDashboard.books.empty")}</p>
                ) : (
                    <div className="grid gap-4">
                        {books.map(book => (
                            <div key={book.id} className="border border-border rounded-lg bg-background/50 overflow-hidden">
                                <div className="flex items-center justify-between p-4">
                                    <div className="flex items-center gap-4 flex-1">
                                        {book.cover_image && (
                                            <img
                                                src={book.cover_image.startsWith('http') ? book.cover_image : `${book.cover_image}`}
                                                alt={book.title}
                                                className="h-14 w-10 object-cover rounded border border-border shrink-0"
                                            />
                                        )}
                                        <div className="flex-1">
                                            <div className="font-medium text-lg">{book.title}</div>
                                            <div className="text-xs text-muted-foreground mt-0.5">
                                                {book.author && <span className="mr-3">{t("adminDashboard.books.byAuthor", { author: book.author })}</span>}
                                                {t("adminDashboard.books.categoryLabel")}{book.category_details?.name || t("adminDashboard.common.notDefined")}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="flex flex-col items-end">
                                            {(book.discount_percent > 0 || (book.admin_discount_percent && book.admin_discount_percent > 0)) ? (
                                                <>
                                                    <div className="text-accent font-semibold whitespace-nowrap">{book.discounted_price || book.price_dzd} DZD</div>
                                                    <div className="text-xs text-muted-foreground line-through">{book.price_dzd} DZD</div>
                                                    <div className="flex gap-1 mt-1">
                                                        {book.discount_percent > 0 && <span className="text-[10px] bg-blue-500/10 text-blue-600 px-1.5 py-0.5 rounded border border-blue-500/20">{t("adminDashboard.books.expertDiscountBadge", { percent: book.discount_percent })}</span>}
                                                        {book.admin_discount_percent && book.admin_discount_percent > 0 ? <span className="text-[10px] bg-red-500/10 text-red-600 px-1.5 py-0.5 rounded border border-red-500/20">{t("adminDashboard.books.adminDiscountBadge", { percent: book.admin_discount_percent })}</span> : null}
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="text-accent font-semibold whitespace-nowrap">{book.price_dzd} DZD</div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Button variant="ghost" size="sm" onClick={() => { setEditingBookId(book.id); setEditBookData({ title: book.title, price: book.price_dzd, category: book.category ? book.category.toString() : "", author: book.author, description: book.description, discount: (book.discount_percent || 0).toString(), admin_discount: (book.admin_discount_percent || 0).toString() }); setEditBookCoverFile(null); setEditBookPdfFile(null); }} className="text-muted-foreground hover:text-primary hover:bg-primary/10">
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => deleteBook(book.id)} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                {editingBookId === book.id && (
                                    <div className="p-4 border-t border-border bg-card/50">
                                        <h4 className="font-semibold text-sm mb-4">{t("adminDashboard.books.editHeading")}</h4>
                                        <div className="grid gap-3 max-w-lg">
                                            <Input autoFocus placeholder={t("adminDashboard.books.titleLabel")} value={editBookData.title} onChange={e => setEditBookData({ ...editBookData, title: e.target.value })} />
                                            <Input placeholder={t("adminDashboard.books.authorLabel")} value={editBookData.author} onChange={e => setEditBookData({ ...editBookData, author: e.target.value })} />
                                            <Input placeholder={t("adminDashboard.books.priceLabel")} type="number" value={editBookData.price} onChange={e => setEditBookData({ ...editBookData, price: e.target.value })} />
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="space-y-1">
                                                    <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.expertDiscountLabel")}</span>
                                                    <Input placeholder="0" type="number" min="0" max="100" value={editBookData.discount} onChange={e => setEditBookData({ ...editBookData, discount: e.target.value })} />
                                                </div>
                                                <div className="space-y-1">
                                                    <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.adminDiscountLabel")}</span>
                                                    <Input placeholder="0" type="number" min="0" max="100" value={editBookData.admin_discount} onChange={e => setEditBookData({ ...editBookData, admin_discount: e.target.value })} />
                                                </div>
                                            </div>
                                            <Input placeholder={t("adminDashboard.books.descriptionLabel")} value={editBookData.description} onChange={e => setEditBookData({ ...editBookData, description: e.target.value })} />
                                            <select
                                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                                                value={editBookData.category}
                                                onChange={e => setEditBookData({ ...editBookData, category: e.target.value })}
                                            >
                                                <option value="">{t("adminDashboard.books.categoryDefaultOption")}</option>
                                                {renderCategoryOptions(categories)}
                                            </select>
                                            <div className="space-y-1">
                                                <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.newCoverImageLabel")}</span>
                                                <Input type="file" accept="image/*" onChange={e => setEditBookCoverFile(e.target.files?.[0] || null)} />
                                            </div>
                                            <div className="space-y-1">
                                                <span className="text-xs text-muted-foreground ml-1">{t("adminDashboard.books.newPdfFileLabel")}</span>
                                                <Input type="file" accept="application/pdf" onChange={e => setEditBookPdfFile(e.target.files?.[0] || null)} />
                                            </div>
                                            <div className="flex gap-2 justify-end mt-2">
                                                <Button size="sm" variant="outline" onClick={() => setEditingBookId(null)}>{t("adminDashboard.books.cancel")}</Button>
                                                <Button size="sm" onClick={handleUpdateBook} disabled={!editBookData.title || !editBookData.price}>{t("adminDashboard.books.saveChanges")}</Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </TabsContent>
    );
}
